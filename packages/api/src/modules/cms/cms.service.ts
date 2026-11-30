import { randomBytes, randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsAudits,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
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
	cmsListSchema,
	cmsTransitionSchema,
	cmsUpdateContentSchema,
	cmsUploadIntentSchema,
} from "./cms.contracts";
import { CMS_MAX_IMAGE_BYTES } from "./cms.contracts";
import { validateCmsImage } from "./cms-image";
import { pendingMediaSyncCount, syncPublicMedia } from "./cms-media-sync";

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

function requireStorage(storage: ObjectStorage | undefined): ObjectStorage {
	if (!storage) fail("CMS_STORAGE_UNAVAILABLE", "PRECONDITION_FAILED");
	return storage;
}

async function dbNow(tx: Tx) {
	const result = await tx.execute<{ now: Date }>(
		sql`SELECT clock_timestamp() AS now`,
	);
	const now = new Date(result.rows[0]?.now ?? Number.NaN);
	if (!Number.isFinite(now.getTime())) throw Error("Database time unavailable");
	return now;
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

// A media ID grants nothing by itself: an editor may attach only an image they
// uploaded, or one already attached to the same content item.
async function assertMediaAttachable(
	tx: Tx,
	userId: string,
	media: MediaInput,
	contentId?: string,
) {
	if (!media.length) return;
	const ids = media.map((item) => item.mediaId);
	const rows = await tx
		.select({ id: cmsMedia.id, uploaderUserId: cmsMedia.uploaderUserId })
		.from(cmsMedia)
		.where(inArray(cmsMedia.id, ids));
	const attached = contentId
		? new Set(
				(
					await tx
						.select({ mediaId: cmsContentMedia.mediaId })
						.from(cmsContentMedia)
						.where(eq(cmsContentMedia.contentId, contentId))
				).map((row) => row.mediaId),
			)
		: new Set<string>();
	const byId = new Map(rows.map((row) => [row.id, row]));
	for (const id of ids) {
		const row = byId.get(id);
		if (!row || (row.uploaderUserId !== userId && !attached.has(id)))
			fail("CMS_MEDIA_NOT_ATTACHABLE", "BAD_REQUEST");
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
	const objectStorage = requireStorage(storage);
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireEditor(tx, identity);
		const now = await dbNow(tx);
		const id = randomUUID();
		const temporaryObjectKey = `cms/tmp/${randomUUID()}`;
		const expiresAt = new Date(now.getTime() + 5 * 60 * 1000);
		const upload = await objectStorage.createPrivateUploadUrl(
			temporaryObjectKey,
			input.contentType,
		);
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

async function previewUrl(storage: ObjectStorage | undefined, key: string) {
	if (!storage) return null;
	return (
		(await storage.createPrivateDownloadUrl(key).catch(() => null))?.url ?? null
	);
}

export async function completeCmsUpload(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsCompleteUploadSchema>,
) {
	const objectStorage = requireStorage(storage);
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
		if (intent.expiresAt <= (await dbNow(tx)))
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
			previewUrl: await previewUrl(objectStorage, media.privateObjectKey),
			replayed: true,
		};
	}

	const source = await objectStorage.getPrivateObjectMetadata(
		preflight.temporaryObjectKey,
	);
	if (
		!source?.size ||
		source.size > CMS_MAX_IMAGE_BYTES ||
		source.contentType !== preflight.contentType
	)
		fail("CMS_IMAGE_INVALID", "BAD_REQUEST");
	const original = await objectStorage.getPrivateObjectBytes(
		preflight.temporaryObjectKey,
		CMS_MAX_IMAGE_BYTES,
	);
	if (
		original.contentType !== preflight.contentType ||
		original.bytes.byteLength !== source.size
	)
		fail("CMS_IMAGE_INVALID", "BAD_REQUEST");
	const validated = await validateCmsImage(
		original.bytes,
		preflight.contentType,
	).catch(() => fail("CMS_IMAGE_INVALID", "BAD_REQUEST"));
	// Canonical key was never signed for a browser write.
	const finalKey = `cms/media/${randomUUID()}`;
	await objectStorage.copyPrivateObject(
		preflight.temporaryObjectKey,
		finalKey,
		validated.contentType,
	);
	try {
		const stored = await objectStorage.getPrivateObjectMetadata(finalKey);
		if (
			!stored ||
			stored.size !== validated.sizeBytes ||
			stored.contentType !== validated.contentType
		)
			fail("CMS_IMAGE_INVALID", "BAD_REQUEST");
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
			const now = await dbNow(tx);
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
			previewUrl: await previewUrl(objectStorage, finalKey),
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
		const now = await dbNow(tx);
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
		const now = await dbNow(tx);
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
		const now = await dbNow(tx);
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
		const now = await dbNow(tx);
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
	precheck(identity);
	return db.transaction(async (tx) => {
		await requireEditor(tx, identity);
		const filter = and(
			input.section ? eq(cmsContents.section, input.section) : undefined,
			input.category ? eq(cmsContents.category, input.category) : undefined,
			input.status ? eq(cmsContents.status, input.status) : undefined,
			input.query
				? or(
						ilike(cmsContents.title, `%${input.query}%`),
						ilike(cmsContents.summary, `%${input.query}%`),
					)
				: undefined,
		);
		const rows = await tx
			.select(listFields)
			.from(cmsContents)
			.where(filter)
			.orderBy(desc(cmsContents.updatedAt), desc(cmsContents.id))
			.limit(input.limit)
			.offset(input.offset);
		const [total] = await tx
			.select({ value: count() })
			.from(cmsContents)
			.where(filter);
		const names = await getUserDisplayNames(
			tx,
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
			pendingMediaSync: await pendingMediaSyncCount(tx),
		};
	});
}

export async function cmsContentDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	contentId: string,
) {
	precheck(identity);
	const detail = await db.transaction(async (tx) => {
		await requireEditor(tx, identity);
		const [content] = await tx
			.select({ ...listFields, body: cmsContents.body })
			.from(cmsContents)
			.where(eq(cmsContents.id, contentId));
		if (!content) fail("CMS_CONTENT_NOT_FOUND", "NOT_FOUND");
		const media = await tx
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
			.orderBy(asc(cmsContentMedia.position));
		const audits = await tx
			.select({
				id: cmsAudits.id,
				action: cmsAudits.action,
				actorUserId: cmsAudits.actorUserId,
				createdAt: cmsAudits.createdAt,
			})
			.from(cmsAudits)
			.where(eq(cmsAudits.contentId, contentId))
			.orderBy(desc(cmsAudits.createdAt))
			.limit(30);
		const names = await getUserDisplayNames(tx, [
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
			previewUrl: await previewUrl(storage, privateObjectKey),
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
