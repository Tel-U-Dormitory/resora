import { randomUUID } from "node:crypto";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsContentMedia,
	cmsContents,
	cmsMedia,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { and, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";

// Keys are fresh per rendition, so a long immutable cache is safe for the object
// itself; withdrawal deletes the object. Edge-cache purge targets remain TBD (PRD §6.4).
const publicCacheControl = "public, max-age=31536000, immutable";

export type MediaSyncResult = {
	pendingPublish: number;
	pendingWithdrawal: number;
	failed?: boolean;
};

export async function pendingMediaSyncCount(
	tx: DatabaseTransaction | Database,
) {
	const [row] = await tx
		.select({ value: count() })
		.from(cmsPublicRenditions)
		.where(
			and(
				isNotNull(cmsPublicRenditions.retiredAt),
				isNull(cmsPublicRenditions.deletedAt),
			),
		);
	const desired = await desiredMediaIds(tx);
	const active = await activeRenditions(tx);
	const activeIds = new Set(active.map((item) => item.mediaId));
	const missing = desired.filter((id) => !activeIds.has(id)).length;
	return (row?.value ?? 0) + missing;
}

async function desiredMediaIds(tx: DatabaseTransaction | Database) {
	const rows = await tx
		.selectDistinct({ mediaId: cmsContentMedia.mediaId })
		.from(cmsContentMedia)
		.innerJoin(cmsContents, eq(cmsContents.id, cmsContentMedia.contentId))
		.where(eq(cmsContents.status, "PUBLISHED"));
	return rows.map((row) => row.mediaId);
}

async function activeRenditions(tx: DatabaseTransaction | Database) {
	return tx
		.select({
			id: cmsPublicRenditions.id,
			mediaId: cmsPublicRenditions.mediaId,
		})
		.from(cmsPublicRenditions)
		.where(isNull(cmsPublicRenditions.retiredAt));
}

/**
 * Reconciles public renditions with the media referenced by PUBLISHED content:
 * publishes missing renditions, retires unreferenced ones and deletes retired
 * public objects. A transaction-scoped advisory lock serialises reuse and
 * withdrawal so a newly published reference is never deleted. Failures remain as
 * retryable rows (retired but not deleted, or desired without a rendition).
 */
export async function syncPublicMedia(
	db: Database,
	storage: ObjectStorage | undefined,
): Promise<MediaSyncResult> {
	const created: string[] = [];
	try {
		return await db.transaction(async (tx) => {
			await tx.execute(
				sql`SELECT pg_advisory_xact_lock(hashtextextended('cms_public_renditions', 0))`,
			);
			const desired = new Set(await desiredMediaIds(tx));
			const active = await activeRenditions(tx);
			const activeIds = new Set(active.map((item) => item.mediaId));
			const retire = active.filter((item) => !desired.has(item.mediaId));
			if (retire.length)
				await tx
					.update(cmsPublicRenditions)
					.set({ retiredAt: sql`clock_timestamp()` })
					.where(
						inArray(
							cmsPublicRenditions.id,
							retire.map((item) => item.id),
						),
					);
			const missing = [...desired].filter((id) => !activeIds.has(id));
			let pendingPublish = missing.length;
			if (storage && missing.length) {
				const originals = await tx
					.select({
						id: cmsMedia.id,
						privateObjectKey: cmsMedia.privateObjectKey,
						contentType: cmsMedia.contentType,
					})
					.from(cmsMedia)
					.where(inArray(cmsMedia.id, missing));
				for (const original of originals) {
					const publicObjectKey = `cms/${randomUUID()}`;
					try {
						await storage.copyPrivateObjectToPublic({
							sourceKey: original.privateObjectKey,
							targetKey: publicObjectKey,
							contentType: original.contentType,
							cacheControl: publicCacheControl,
						});
					} catch {
						continue;
					}
					created.push(publicObjectKey);
					await tx.insert(cmsPublicRenditions).values({
						mediaId: original.id,
						publicObjectKey,
						contentType: original.contentType,
					});
					pendingPublish -= 1;
				}
			}
			const withdrawals = await tx
				.select({
					id: cmsPublicRenditions.id,
					publicObjectKey: cmsPublicRenditions.publicObjectKey,
				})
				.from(cmsPublicRenditions)
				.where(
					and(
						isNotNull(cmsPublicRenditions.retiredAt),
						isNull(cmsPublicRenditions.deletedAt),
					),
				);
			let pendingWithdrawal = withdrawals.length;
			if (storage)
				for (const item of withdrawals) {
					try {
						await storage.deletePublicObject(item.publicObjectKey);
						await tx
							.update(cmsPublicRenditions)
							.set({ deletedAt: sql`clock_timestamp()`, lastError: null })
							.where(eq(cmsPublicRenditions.id, item.id));
						pendingWithdrawal -= 1;
					} catch {
						await tx
							.update(cmsPublicRenditions)
							.set({ lastError: "PUBLIC_DELETE_FAILED" })
							.where(eq(cmsPublicRenditions.id, item.id));
					}
				}
			return { pendingPublish, pendingWithdrawal };
		});
	} catch (error) {
		// The DB never recorded these copies; remove them so no untracked public object remains.
		if (storage)
			await Promise.all(
				created.map((key) =>
					storage.deletePublicObject(key).catch(() => undefined),
				),
			);
		throw error;
	}
}
