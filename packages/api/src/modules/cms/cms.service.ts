import { randomBytes, randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsActivityVideos,
	cmsAudits,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
	cmsPhotoTourItems,
	cmsPublicRenditions,
	cmsUploadIntents,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { TRPCError } from "@trpc/server";
import {
	and,
	asc,
	count,
	desc,
	eq,
	ilike,
	inArray,
	or,
	sql,
} from "drizzle-orm";
import type { z } from "zod";
import { databaseNow, escapeLike } from "../../utils/database";
import {
	privateDownloadUrl,
	promoteUploadedImage,
	requireStorage,
	reserveUploadTarget,
	UploadedImageInvalidError,
} from "../../utils/uploaded-image";
import {
	canManageCms,
	getLiveOperationalIdentity,
	getUserDisplayNames,
} from "../identity/identity.public";
import type {
	CmsCategory,
	CmsSection,
	CmsStatus,
	cmsCompleteUploadSchema,
	cmsCreateContentSchema,
	cmsDeleteContentSchema,
	cmsDeleteMediaManySchema,
	cmsDeleteMediaSchema,
	cmsListMediaSchema,
	cmsListSchema,
	cmsTransitionSchema,
	cmsUpdateContentSchema,
	cmsUploadIntentSchema,
} from "./cms.contracts";
import { CMS_MAX_IMAGE_BYTES, isCmsDeleteConfirmation } from "./cms.contracts";
import {
	CMS_PREVIEW_URL,
	pendingMediaSyncCount,
	syncPublicMedia,
} from "./cms-media-sync";

type Tx = DatabaseTransaction;

function fail(
	message: string,
	code:
		| "FORBIDDEN"
		| "NOT_FOUND"
		| "BAD_REQUEST"
		| "CONFLICT"
		| "PRECONDITION_FAILED",
): never {
	throw new TRPCError({ code, message });
}

// Session identity is a hint only; every operation rechecks live access in its tx.
async function requireEditor(tx: Tx, identity: ActiveIdentity) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canManageCms(live)) fail("CMS_ACCESS_DENIED", "FORBIDDEN");
	return live;
}

function precheck(identity: ActiveIdentity) {
	if (!canManageCms(identity)) fail("CMS_ACCESS_DENIED", "FORBIDDEN");
}

/**
 * Read-only endpoints. The database is ~100 ms away per round-trip, so instead
 * of one transaction running every query in turn, the live editor check runs in
 * its own short transaction while the reads go out on other pool connections:
 * the waits overlap instead of adding up. Nothing is returned unless the check
 * passes (Promise.all rejects with it). Writes keep their locking transaction.
 */
export async function readAsEditor<T>(
	db: Database,
	identity: ActiveIdentity,
	read: () => Promise<T>,
): Promise<T> {
	precheck(identity);
	const [, result] = await Promise.all([
		db.transaction((tx) => requireEditor(tx, identity)),
		read(),
	]);
	return result;
}

export function createCmsSlug(title: string, suffix = randomSuffix()) {
	const base = title
		.normalize("NFKD")
		.replace(/[̀-ͯ]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80)
		.replace(/-+$/g, "");
	return `${base || "konten"}-${suffix}`;
}

function randomSuffix() {
	const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
	return Array.from(randomBytes(6), (byte) => alphabet[byte & 31]).join("");
}

type MediaInput = { mediaId: string; altText: string }[];

// Authorized CMS editors (active Media SR or SUPERADMIN, verified by requireEditor)
// may reuse any verified cms_media asset across editorial items and photo tours.
async function assertMediaAttachable(
	tx: Tx,
	_userId: string,
	media: MediaInput,
	_contentId?: string,
) {
	if (!media.length) return;
	const ids = [...new Set(media.map((item) => item.mediaId))];
	const rows = await tx
		.select({ id: cmsMedia.id })
		.from(cmsMedia)
		.where(inArray(cmsMedia.id, ids));
	const byId = new Set(rows.map((row) => row.id));
	for (const id of ids) {
		if (!byId.has(id)) fail("CMS_MEDIA_NOT_ATTACHABLE", "BAD_REQUEST");
	}
}

async function replaceContentMedia(
	tx: Tx,
	contentId: string,
	media: MediaInput,
) {
	await tx
		.delete(cmsContentMedia)
		.where(eq(cmsContentMedia.contentId, contentId));
	if (media.length)
		await tx.insert(cmsContentMedia).values(
			media.map((item, position) => ({
				contentId,
				mediaId: item.mediaId,
				position,
				altText: item.altText,
			})),
		);
}

function auditState(input: {
	section: CmsSection;
	category: CmsCategory | null;
	title: string;
	summary: string | null;
	body: string;
	media: MediaInput;
	status?: string;
}) {
	return {
		section: input.section,
		category: input.category,
		title: input.title,
		summary: input.summary,
		bodyLength: input.body.length,
		mediaIds: input.media.map((item) => item.mediaId),
		...(input.status ? { status: input.status } : {}),
	};
}

async function lockContent(tx: Tx, contentId: string, expectedVersion: number) {
	const [content] = await tx
		.select()
		.from(cmsContents)
		.where(eq(cmsContents.id, contentId))
		.for("update");
	if (!content) fail("CMS_CONTENT_NOT_FOUND", "NOT_FOUND");
	if (content.version !== expectedVersion)
		fail("CMS_VERSION_CONFLICT", "CONFLICT");
	return content;
}

async function contentMedia(tx: Tx | Database, contentId: string) {
	return tx
		.select({
			mediaId: cmsContentMedia.mediaId,
			altText: cmsContentMedia.altText,
			position: cmsContentMedia.position,
		})
		.from(cmsContentMedia)
		.where(eq(cmsContentMedia.contentId, contentId))
		.orderBy(asc(cmsContentMedia.position));
}

// Media sync runs after the state change commits; R2 failures leave retryable work
// instead of rolling back an editor's publication decision.
async function syncAfterCommit(
	db: Database,
	storage: ObjectStorage | undefined,
) {
	try {
		return await syncPublicMedia(db, storage);
	} catch {
		return { pendingPublish: -1, pendingWithdrawal: -1, failed: true };
	}
}

export async function createCmsUploadIntent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsUploadIntentSchema>,
) {
	const objectStorage = requireStorage(storage, "CMS_STORAGE_UNAVAILABLE");
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireEditor(tx, identity);
		const now = await databaseNow(tx);
		const { id, temporaryObjectKey, expiresAt, upload } =
			await reserveUploadTarget(objectStorage, {
				keyPrefix: "cms",
				contentType: input.contentType,
				now,
			});
		await tx.insert(cmsUploadIntents).values({
			id,
			uploaderUserId: live.userId,
			temporaryObjectKey,
			contentType: input.contentType,
			expiresAt,
		});
		return { uploadIntentId: id, upload, expiresAt };
	});
}

export async function completeCmsUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsCompleteUploadSchema>,
) {
	const objectStorage = requireStorage(storage, "CMS_STORAGE_UNAVAILABLE");
	precheck(identity);
	type Preflight =
		| { kind: "replay"; mediaId: string }
		| { kind: "upload"; temporaryObjectKey: string; contentType: string };
	const preflight = await db.transaction(async (tx): Promise<Preflight> => {
		const live = await requireEditor(tx, identity);
		const [intent] = await tx
			.select()
			.from(cmsUploadIntents)
			.where(
				and(
					eq(cmsUploadIntents.id, input.uploadIntentId),
					eq(cmsUploadIntents.uploaderUserId, live.userId),
				),
			);
		if (!intent) fail("CMS_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
		if (intent.consumedAt && intent.resultMediaId)
			return { kind: "replay", mediaId: intent.resultMediaId };
		if (intent.expiresAt <= (await databaseNow(tx)))
			fail("CMS_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
		return {
			kind: "upload",
			temporaryObjectKey: intent.temporaryObjectKey,
			contentType: intent.contentType,
		};
	});
	if (preflight.kind === "replay") {
		const [media] = await db
			.select()
			.from(cmsMedia)
			.where(eq(cmsMedia.id, preflight.mediaId));
		if (!media) fail("CMS_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
		return {
			mediaId: media.id,
			width: media.width,
			height: media.height,
			previewUrl: await privateDownloadUrl(
				objectStorage,
				media.privateObjectKey,
				CMS_PREVIEW_URL,
			),
			replayed: true,
		};
	}

	const finalKey = `cms/media/${randomUUID()}`;
	const validated = await promoteUploadedImage(objectStorage, {
		sourceKey: preflight.temporaryObjectKey,
		targetKey: finalKey,
		contentType: preflight.contentType,
		maxBytes: CMS_MAX_IMAGE_BYTES,
	}).catch((error) => {
		if (error instanceof UploadedImageInvalidError)
			fail("CMS_IMAGE_INVALID", "BAD_REQUEST");
		throw error;
	});
	try {
		const result = await db.transaction(async (tx) => {
			const live = await requireEditor(tx, identity);
			const [intent] = await tx
				.select()
				.from(cmsUploadIntents)
				.where(
					and(
						eq(cmsUploadIntents.id, input.uploadIntentId),
						eq(cmsUploadIntents.uploaderUserId, live.userId),
					),
				)
				.for("update");
			const now = await databaseNow(tx);
			if (!intent || intent.consumedAt || intent.expiresAt <= now)
				fail("CMS_UPLOAD_INTENT_INVALID", "BAD_REQUEST");
			const [media] = await tx
				.insert(cmsMedia)
				.values({
					uploaderUserId: live.userId,
					privateObjectKey: finalKey,
					contentType: validated.contentType,
					sizeBytes: validated.sizeBytes,
					width: validated.width,
					height: validated.height,
					createdAt: now,
				})
				.returning({ id: cmsMedia.id });
			if (!media) throw Error("CMS media insert failed");
			await tx
				.update(cmsUploadIntents)
				.set({ consumedAt: now, resultMediaId: media.id })
				.where(eq(cmsUploadIntents.id, intent.id));
			return media.id;
		});
		await objectStorage
			.deletePrivateObject(preflight.temporaryObjectKey)
			.catch(() => undefined);
		return {
			mediaId: result,
			width: validated.width,
			height: validated.height,
			previewUrl: await privateDownloadUrl(
				objectStorage,
				finalKey,
				CMS_PREVIEW_URL,
			),
			replayed: false,
		};
	} catch (error) {
		await objectStorage.deletePrivateObject(finalKey).catch(() => undefined);
		throw error;
	}
}

export async function createCmsContent(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsCreateContentSchema>,
) {
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireEditor(tx, identity);
		await assertMediaAttachable(tx, live.userId, input.media);
		const now = await databaseNow(tx);
		const [content] = await tx
			.insert(cmsContents)
			.values({
				section: input.section,
				category: input.category,
				slug: createCmsSlug(input.title),
				title: input.title,
				summary: input.summary,
				body: input.body,
				status: "DRAFT",
				createdByUserId: live.userId,
				updatedByUserId: live.userId,
				createdAt: now,
				updatedAt: now,
			})
			.returning({
				id: cmsContents.id,
				slug: cmsContents.slug,
				version: cmsContents.version,
			});
		if (!content) throw Error("CMS content insert failed");
		await replaceContentMedia(tx, content.id, input.media);
		await tx.insert(cmsAudits).values({
			contentId: content.id,
			actorUserId: live.userId,
			action: "CREATED",
			afterState: auditState({ ...input, status: "DRAFT" }),
			createdAt: now,
		});
		return {
			contentId: content.id,
			slug: content.slug,
			version: content.version,
		};
	});
}

export async function updateCmsContent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsUpdateContentSchema>,
) {
	precheck(identity);
	const result = await db.transaction(async (tx) => {
		const live = await requireEditor(tx, identity);
		const content = await lockContent(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		await assertMediaAttachable(tx, live.userId, input.media, content.id);
		if (content.status === "PUBLISHED" && input.media.length && !storage)
			fail("CMS_STORAGE_UNAVAILABLE", "PRECONDITION_FAILED");
		const before = await contentMedia(tx, content.id);
		const now = await databaseNow(tx);
		await tx
			.update(cmsContents)
			.set({
				section: input.section,
				category: input.category,
				title: input.title,
				summary: input.summary,
				body: input.body,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: content.version + 1,
			})
			.where(eq(cmsContents.id, content.id));
		await replaceContentMedia(tx, content.id, input.media);
		await tx.insert(cmsAudits).values({
			contentId: content.id,
			actorUserId: live.userId,
			action: "UPDATED",
			beforeState: auditState({
				section: content.section as CmsSection,
				category: content.category as CmsCategory | null,
				title: content.title,
				summary: content.summary,
				body: content.body,
				media: before,
			}),
			afterState: auditState(input),
			createdAt: now,
		});
		return { version: content.version + 1, status: content.status };
	});
	const mediaSync =
		result.status === "PUBLISHED" ? await syncAfterCommit(db, storage) : null;
	return { contentId: input.contentId, version: result.version, mediaSync };
}

export async function publishCmsContent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsTransitionSchema>,
) {
	precheck(identity);
	const version = await db.transaction(async (tx) => {
		const live = await requireEditor(tx, identity);
		const content = await lockContent(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		if (content.status === "PUBLISHED")
			fail("CMS_TRANSITION_INVALID", "BAD_REQUEST");
		const media = await contentMedia(tx, content.id);
		if (media.length && !storage)
			fail("CMS_STORAGE_UNAVAILABLE", "PRECONDITION_FAILED");
		const now = await databaseNow(tx);
		await tx
			.update(cmsContents)
			.set({
				status: "PUBLISHED",
				publishedAt: now,
				publishedByUserId: live.userId,
				firstPublishedAt: content.firstPublishedAt ?? now,
				version: content.version + 1,
			})
			.where(eq(cmsContents.id, content.id));
		await tx.insert(cmsAudits).values({
			contentId: content.id,
			actorUserId: live.userId,
			action: "PUBLISHED",
			beforeState: { status: content.status },
			afterState: { status: "PUBLISHED" },
			createdAt: now,
		});
		return content.version + 1;
	});
	return {
		contentId: input.contentId,
		version,
		mediaSync: await syncAfterCommit(db, storage),
	};
}

export async function unpublishCmsContent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsTransitionSchema>,
) {
	precheck(identity);
	const version = await db.transaction(async (tx) => {
		const live = await requireEditor(tx, identity);
		const content = await lockContent(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		if (content.status !== "PUBLISHED")
			fail("CMS_TRANSITION_INVALID", "BAD_REQUEST");
		const now = await databaseNow(tx);
		await tx
			.update(cmsContents)
			.set({
				status: "UNPUBLISHED",
				unpublishedAt: now,
				version: content.version + 1,
			})
			.where(eq(cmsContents.id, content.id));
		await tx.insert(cmsAudits).values({
			contentId: content.id,
			actorUserId: live.userId,
			action: "UNPUBLISHED",
			beforeState: { status: "PUBLISHED" },
			afterState: { status: "UNPUBLISHED" },
			createdAt: now,
		});
		return content.version + 1;
	});
	return {
		contentId: input.contentId,
		version,
		mediaSync: await syncAfterCommit(db, storage),
	};
}

/**
 * Deletes an editorial item (article, prestasi or kegiatan) for good, with its
 * media links, video links and audit trail. A DRAFT was never public and needs no
 * confirmation phrase. A PUBLISHED or withdrawn item also needs the typed phrase
 * (checked here, not only in the UI); deleting a PUBLISHED one withdraws it from
 * the website, which the media sync after commit finishes. Gallery media files are
 * kept, so they can be reused. The audit rows go too: they reference the content.
 */
export async function deleteCmsContent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsDeleteContentSchema>,
) {
	precheck(identity);
	await db.transaction(async (tx) => {
		await requireEditor(tx, identity);
		const content = await lockContent(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		if (
			content.status !== "DRAFT" &&
			!isCmsDeleteConfirmation(input.confirmation)
		)
			fail("CMS_DELETE_CONFIRMATION_REQUIRED", "BAD_REQUEST");
		await tx
			.delete(cmsContentMedia)
			.where(eq(cmsContentMedia.contentId, content.id));
		await tx
			.delete(cmsActivityVideos)
			.where(eq(cmsActivityVideos.contentId, content.id));
		await tx.delete(cmsAudits).where(eq(cmsAudits.contentId, content.id));
		await tx.delete(cmsContents).where(eq(cmsContents.id, content.id));
	});
	return {
		contentId: input.contentId,
		mediaSync: await syncAfterCommit(db, storage),
	};
}

export async function retryCmsMediaSync(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
) {
	precheck(identity);
	await db.transaction((tx) => requireEditor(tx, identity));
	return syncAfterCommit(db, storage);
}

const listFields = {
	id: cmsContents.id,
	section: cmsContents.section,
	category: cmsContents.category,
	slug: cmsContents.slug,
	title: cmsContents.title,
	summary: cmsContents.summary,
	status: cmsContents.status,
	version: cmsContents.version,
	createdByUserId: cmsContents.createdByUserId,
	updatedByUserId: cmsContents.updatedByUserId,
	publishedByUserId: cmsContents.publishedByUserId,
	createdAt: cmsContents.createdAt,
	updatedAt: cmsContents.updatedAt,
	publishedAt: cmsContents.publishedAt,
	unpublishedAt: cmsContents.unpublishedAt,
};

type ListRow = {
	section: string;
	category: string | null;
	status: string;
	createdByUserId: string;
	updatedByUserId: string;
	publishedByUserId: string | null;
};

// DB CHECK constraints and contracts guarantee these values; narrow for clients.
function withNames<T extends ListRow>(row: T, names: Map<string, string>) {
	return {
		...row,
		section: row.section as CmsSection,
		category: row.category as CmsCategory | null,
		status: row.status as CmsStatus,
		createdByName: names.get(row.createdByUserId) ?? null,
		updatedByName: names.get(row.updatedByUserId) ?? null,
		publishedByName: row.publishedByUserId
			? (names.get(row.publishedByUserId) ?? null)
			: null,
	};
}

export async function listCmsContents(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsListSchema>,
) {
	return readAsEditor(db, identity, async () => {
		const filter = and(
			input.section
				? eq(cmsContents.section, input.section)
				: inArray(cmsContents.section, ["ARTIKEL", "PRESTASI"]),
			input.category ? eq(cmsContents.category, input.category) : undefined,
			input.status ? eq(cmsContents.status, input.status) : undefined,
			input.query
				? or(
						ilike(cmsContents.title, `%${escapeLike(input.query)}%`),
						ilike(cmsContents.summary, `%${escapeLike(input.query)}%`),
					)
				: undefined,
		);
		const [rows, [total], pendingMediaSync] = await Promise.all([
			db
				.select(listFields)
				.from(cmsContents)
				.where(filter)
				.orderBy(desc(cmsContents.updatedAt), desc(cmsContents.id))
				.limit(input.limit)
				.offset(input.offset),
			db.select({ value: count() }).from(cmsContents).where(filter),
			pendingMediaSyncCount(db),
		]);
		const names = await getUserDisplayNames(
			db,
			rows.flatMap((row) =>
				[
					row.createdByUserId,
					row.updatedByUserId,
					row.publishedByUserId,
				].filter((id): id is string => Boolean(id)),
			),
		);
		return {
			items: rows.map((row) => withNames(row, names)),
			total: total?.value ?? 0,
			pendingMediaSync,
		};
	});
}

export async function cmsContentDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	contentId: string,
) {
	const detail = await readAsEditor(db, identity, async () => {
		const [[content], media, audits] = await Promise.all([
			db
				.select({ ...listFields, body: cmsContents.body })
				.from(cmsContents)
				.where(eq(cmsContents.id, contentId)),
			db
				.select({
					mediaId: cmsContentMedia.mediaId,
					altText: cmsContentMedia.altText,
					position: cmsContentMedia.position,
					privateObjectKey: cmsMedia.privateObjectKey,
					width: cmsMedia.width,
					height: cmsMedia.height,
				})
				.from(cmsContentMedia)
				.innerJoin(cmsMedia, eq(cmsMedia.id, cmsContentMedia.mediaId))
				.where(eq(cmsContentMedia.contentId, contentId))
				.orderBy(asc(cmsContentMedia.position)),
			db
				.select({
					id: cmsAudits.id,
					action: cmsAudits.action,
					actorUserId: cmsAudits.actorUserId,
					createdAt: cmsAudits.createdAt,
				})
				.from(cmsAudits)
				.where(eq(cmsAudits.contentId, contentId))
				.orderBy(desc(cmsAudits.createdAt))
				.limit(30),
		]);
		if (!content) fail("CMS_CONTENT_NOT_FOUND", "NOT_FOUND");
		const names = await getUserDisplayNames(db, [
			content.createdByUserId,
			content.updatedByUserId,
			...(content.publishedByUserId ? [content.publishedByUserId] : []),
			...audits.map((audit) => audit.actorUserId),
		]);
		return { content, media, audits, names };
	});
	// Draft/preview images are private: short-lived signed URLs after authorization.
	const media = await Promise.all(
		detail.media.map(async ({ privateObjectKey, ...item }) => ({
			...item,
			previewUrl: await privateDownloadUrl(
				storage,
				privateObjectKey,
				CMS_PREVIEW_URL,
			),
		})),
	);
	return {
		...withNames(detail.content, detail.names),
		body: detail.content.body,
		media,
		audits: detail.audits.map((audit) => ({
			id: audit.id,
			action: audit.action,
			actorName: detail.names.get(audit.actorUserId) ?? null,
			createdAt: audit.createdAt,
		})),
		storageAvailable: Boolean(storage),
	};
}

// Reusable verified CMS image picker for authorized editors (P05).
// Returns short-lived signed preview URLs only; never exposes privateObjectKey.
export async function listCmsMedia(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsListMediaSchema>,
) {
	const { rows, total } = await readAsEditor(db, identity, async () => {
		const [mediaRows, [totalRow]] = await Promise.all([
			db
				.select({
					mediaId: cmsMedia.id,
					privateObjectKey: cmsMedia.privateObjectKey,
					contentType: cmsMedia.contentType,
					width: cmsMedia.width,
					height: cmsMedia.height,
					sizeBytes: cmsMedia.sizeBytes,
					durationSeconds: cmsMedia.durationSeconds,
					createdAt: cmsMedia.createdAt,
				})
				.from(cmsMedia)
				.where(eq(cmsMedia.mediaKind, input.kind))
				.orderBy(desc(cmsMedia.createdAt), desc(cmsMedia.id))
				.limit(input.limit)
				.offset(input.offset),
			db
				.select({ value: count() })
				.from(cmsMedia)
				.where(eq(cmsMedia.mediaKind, input.kind)),
		]);
		return { rows: mediaRows, total: totalRow?.value ?? 0 };
	});
	const items = await Promise.all(
		rows.map(async ({ privateObjectKey, ...item }) => ({
			...item,
			previewUrl: await privateDownloadUrl(
				storage,
				privateObjectKey,
				CMS_PREVIEW_URL,
			),
		})),
	);
	return { items, total, storageAvailable: Boolean(storage) };
}

/**
 * Deletes gallery media that no content uses. The rows go in one transaction
 * and the files only AFTER it commits: R2 calls are slow, so inside the
 * transaction they would hold the row and advisory locks the whole time, and a
 * failure halfway would roll the rows back after some files were already gone
 * (rows pointing at nothing: the broken thumbnails). Now the worst case is a
 * leftover file with no row (invisible, harmless), reported as `storageFailed`.
 * Deleting an already-missing object is a no-op, so an orphaned row can still
 * be removed. Media still used by content (draft or live) is skipped.
 */
async function removeCmsMedia(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	mediaIds: string[],
) {
	precheck(identity);
	const objects = requireStorage(storage, "CMS_STORAGE_UNAVAILABLE");
	const result = await db.transaction(async (tx) => {
		await requireEditor(tx, identity);
		// Same lock as public rendition sync, so no rendition appears mid-delete.
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended('cms_public_renditions', 0))`,
		);
		const found = await tx
			.select({
				id: cmsMedia.id,
				privateObjectKey: cmsMedia.privateObjectKey,
			})
			.from(cmsMedia)
			.where(inArray(cmsMedia.id, mediaIds))
			.for("update");
		const foundIds = found.map((media) => media.id);
		if (!foundIds.length)
			return {
				deleted: [] as string[],
				inUse: [] as string[],
				notFound: mediaIds,
				keys: [] as { bucket: "public" | "private"; key: string }[],
			};
		// One round-trip for every "still used?" check (DB is ~100 ms away).
		const usage = await tx.execute<{ id: string }>(sql`
			SELECT ${cmsContentMedia.mediaId} AS id FROM ${cmsContentMedia}
				WHERE ${cmsContentMedia.mediaId} IN ${foundIds}
			UNION SELECT ${cmsPhotoTourItems.mediaId} FROM ${cmsPhotoTourItems}
				WHERE ${cmsPhotoTourItems.mediaId} IN ${foundIds}
			UNION SELECT ${cmsActivityVideos.mediaId} FROM ${cmsActivityVideos}
				WHERE ${cmsActivityVideos.mediaId} IN ${foundIds}
			UNION SELECT ${cmsActivityVideos.posterMediaId} FROM ${cmsActivityVideos}
				WHERE ${cmsActivityVideos.posterMediaId} IN ${foundIds}`);
		const used = new Set(usage.rows.map((row) => row.id));
		const removable = found.filter((media) => !used.has(media.id));
		const removableIds = removable.map((media) => media.id);
		const result = {
			deleted: removableIds,
			inUse: foundIds.filter((id) => used.has(id)),
			notFound: mediaIds.filter((id) => !foundIds.includes(id)),
			keys: [] as { bucket: "public" | "private"; key: string }[],
		};
		if (!removableIds.length) return result;

		const renditions = await tx
			.delete(cmsPublicRenditions)
			.where(inArray(cmsPublicRenditions.mediaId, removableIds))
			.returning({
				publicObjectKey: cmsPublicRenditions.publicObjectKey,
				deletedAt: cmsPublicRenditions.deletedAt,
			});
		// A consumed intent must keep its result media (CHECK), so it goes with it.
		await tx
			.delete(cmsUploadIntents)
			.where(inArray(cmsUploadIntents.resultMediaId, removableIds));
		await tx.delete(cmsMedia).where(inArray(cmsMedia.id, removableIds));
		result.keys = [
			...renditions
				.filter((rendition) => !rendition.deletedAt)
				.map((rendition) => ({
					bucket: "public" as const,
					key: rendition.publicObjectKey,
				})),
			...removable.map((media) => ({
				bucket: "private" as const,
				key: media.privateObjectKey,
			})),
		];
		return result;
	});
	// Committed. Now the files, all at once (independent calls, ~0.2-0.5 s each).
	const outcomes = await Promise.allSettled(
		result.keys.map(({ bucket, key }) =>
			bucket === "public"
				? objects.deletePublicObject(key)
				: objects.deletePrivateObject(key),
		),
	);
	const storageFailed = outcomes.filter(
		(outcome) => outcome.status === "rejected",
	).length;
	if (storageFailed)
		console.error(
			`[cms] ${storageFailed} object(s) left in storage after media delete`,
		);
	const { keys: _keys, ...summary } = result;
	return { ...summary, storageFailed };
}

export async function deleteCmsMedia(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsDeleteMediaSchema>,
) {
	const result = await removeCmsMedia(db, storage, identity, [input.mediaId]);
	if (result.notFound.length) fail("CMS_MEDIA_NOT_FOUND", "NOT_FOUND");
	if (result.inUse.length) fail("CMS_MEDIA_IN_USE", "CONFLICT");
	return { mediaId: input.mediaId, storageFailed: result.storageFailed };
}

/** Bulk gallery delete: removes what is unused, reports what was skipped. */
export async function deleteCmsMediaMany(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsDeleteMediaManySchema>,
) {
	return removeCmsMedia(db, storage, identity, input.mediaIds);
}
