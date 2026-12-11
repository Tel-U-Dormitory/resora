import { randomUUID } from "node:crypto";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsActivityVideos,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
	cmsPhotoTourItems,
	cmsPhotoTours,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { and, count, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";

// Fresh rendition keys prevent replacement collisions. Bound caching for new
// public images; older immutable copies still need separate expiry/purge.
const publicCacheControl = "public, max-age=300, must-revalidate";

export type MediaSyncResult = {
	pendingPublish: number;
	pendingWithdrawal: number;
	failed?: boolean;
};

export type PublicMediaReferenceCollector = (
	tx: DatabaseTransaction | Database,
) => Promise<readonly string[]>;

export function planPublicMediaReconciliation(
	desiredMediaIds: Iterable<string>,
	active: readonly { id: string; mediaId: string }[],
) {
	const desired = new Set(desiredMediaIds);
	const activeIds = new Set(active.map((item) => item.mediaId));
	const retire = active.filter((item) => !desired.has(item.mediaId));
	const missing = [...desired].filter((id) => !activeIds.has(id));
	return { desired, retire, missing };
}

async function publishedCmsContentMediaIds(tx: DatabaseTransaction | Database) {
	const rows = await tx
		.selectDistinct({ mediaId: cmsContentMedia.mediaId })
		.from(cmsContentMedia)
		.innerJoin(cmsContents, eq(cmsContents.id, cmsContentMedia.contentId))
		.where(eq(cmsContents.status, "PUBLISHED"));
	return rows.map((row) => row.mediaId);
}

async function publishedPhotoTourMediaIds(tx: DatabaseTransaction | Database) {
	const rows = await tx
		.selectDistinct({ mediaId: cmsPhotoTourItems.mediaId })
		.from(cmsPhotoTourItems)
		.innerJoin(
			cmsPhotoTours,
			eq(cmsPhotoTours.slug, cmsPhotoTourItems.tourSlug),
		)
		.where(eq(cmsPhotoTours.status, "PUBLISHED"));
	return rows.map((row) => row.mediaId);
}

async function publishedActivityVideoMediaIds(
	tx: DatabaseTransaction | Database,
) {
	const rows = await tx
		.select({
			mediaId: cmsActivityVideos.mediaId,
			posterMediaId: cmsActivityVideos.posterMediaId,
		})
		.from(cmsActivityVideos)
		.innerJoin(cmsContents, eq(cmsContents.id, cmsActivityVideos.contentId))
		.where(eq(cmsContents.status, "PUBLISHED"));
	const ids: string[] = [];
	for (const row of rows) {
		if (row.mediaId) ids.push(row.mediaId);
		if (row.posterMediaId) ids.push(row.posterMediaId);
	}
	return ids;
}

// Consumer reference collectors. Editorial contents, photo tours, and uploaded
// activity videos/posters share one advisory-locked reconciliation.
const defaultReferenceCollectors: readonly PublicMediaReferenceCollector[] = [
	publishedCmsContentMediaIds,
	publishedPhotoTourMediaIds,
	publishedActivityVideoMediaIds,
];

export async function collectDesiredMediaIds(
	tx: DatabaseTransaction | Database,
	collectors: readonly PublicMediaReferenceCollector[] = defaultReferenceCollectors,
) {
	const merged = new Set<string>();
	for (const collect of collectors) {
		for (const mediaId of await collect(tx)) merged.add(mediaId);
	}
	return [...merged];
}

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
	const desired = await collectDesiredMediaIds(tx);
	const active = await activeRenditions(tx);
	const { missing } = planPublicMediaReconciliation(desired, active);
	return (row?.value ?? 0) + missing.length;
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
			const desiredIds = await collectDesiredMediaIds(tx);
			const active = await activeRenditions(tx);
			const { retire, missing } = planPublicMediaReconciliation(
				desiredIds,
				active,
			);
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
