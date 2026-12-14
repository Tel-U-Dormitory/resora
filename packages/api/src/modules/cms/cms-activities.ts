import { randomUUID } from "node:crypto";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cmsActivityVideos,
	cmsAudits,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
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
	isNull,
	or,
} from "drizzle-orm";
import type { z } from "zod";
import { databaseNow, escapeLike } from "../../utils/database";
import {
	privateDownloadUrl,
	requireStorage,
	reserveUploadTarget,
} from "../../utils/uploaded-image";
import {
	canManageCms,
	getLiveOperationalIdentity,
	getUserDisplayNames,
} from "../identity/identity.public";
import type {
	CmsStatus,
	cmsActivityListSchema,
	cmsActivityVideoInputSchema,
	cmsCompleteUploadSchema,
	cmsCreateActivitySchema,
	cmsPublicEventListSchema,
	cmsTransitionSchema,
	cmsUpdateActivitySchema,
	cmsVideoUploadIntentSchema,
} from "./cms.contracts";
import { createCmsSlug } from "./cms.service";
import {
	CMS_PREVIEW_URL,
	pendingMediaSyncCount,
	syncPublicMedia,
} from "./cms-media-sync";
import {
	CMS_VIDEO_HEADER_INSPECT_BYTES,
	inspectMp4HeaderBytes,
	parseYouTubeVideoId,
	UploadedVideoValidationError,
} from "./cms-video";

export const CMS_ACTIVITY_SECTION = "EVENT" as const;

export type PublicActivityImageDto = {
	url: string;
	alt: string;
	width: number;
	height: number;
};

export type PublicActivityImageAttachmentDto = {
	kind: "IMAGE";
	sortOrder: number;
	image: PublicActivityImageDto;
	caption: string | null;
};

export type PublicActivityYouTubeAttachmentDto = {
	kind: "YOUTUBE_VIDEO";
	sortOrder: number;
	youtubeId: string;
	title: string | null;
	caption: string | null;
	poster: PublicActivityImageDto | null;
};

export type PublicActivityUploadedVideoAttachmentDto = {
	kind: "UPLOADED_VIDEO";
	sortOrder: number;
	playback: {
		method: "HTTP_RANGE";
		url: string;
		contentType: string;
		width: number | null;
		height: number | null;
		durationSeconds: number | null;
	};
	title: string | null;
	caption: string | null;
	poster: PublicActivityImageDto | null;
};

export type PublicActivityMediaItemDto =
	| PublicActivityImageAttachmentDto
	| PublicActivityYouTubeAttachmentDto
	| PublicActivityUploadedVideoAttachmentDto;

export type PublicEventSummaryDto = {
	slug: string;
	title: string;
	summary: string | null;
	startsAt: string;
	coverImage: PublicActivityImageDto | null;
};

export type PublicEventDetailDto = PublicEventSummaryDto & {
	description: string | null;
	media: PublicActivityMediaItemDto[];
};

export function projectPublicEventSummary(
	row: {
		slug: string;
		title: string;
		summary: string | null;
		startsAt: Date;
	},
	images: readonly PublicActivityImageDto[],
): PublicEventSummaryDto {
	return {
		slug: row.slug,
		title: row.title,
		summary: row.summary,
		startsAt: row.startsAt.toISOString(),
		coverImage: images[0] ?? null,
	};
}

export function projectPublicEventDetail(
	row: {
		slug: string;
		title: string;
		summary: string | null;
		startsAt: Date;
		body: string;
	},
	images: readonly PublicActivityImageDto[],
	videos: ReadonlyArray<
		| Omit<PublicActivityYouTubeAttachmentDto, "sortOrder">
		| Omit<PublicActivityUploadedVideoAttachmentDto, "sortOrder">
	> = [],
): PublicEventDetailDto {
	const imageItems: PublicActivityImageAttachmentDto[] = images.map(
		(image, index) => ({
			kind: "IMAGE" as const,
			sortOrder: index,
			image,
			caption: null,
		}),
	);
	const videoItems: PublicActivityMediaItemDto[] = videos.map((video, idx) => ({
		...video,
		sortOrder: imageItems.length + idx,
	}));
	return {
		...projectPublicEventSummary(row, images),
		description: row.body.trim() ? row.body : null,
		media: [...imageItems, ...videoItems],
	};
}

function precheck(identity: ActiveIdentity) {
	if (!canManageCms(identity)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "CMS_ACCESS_DENIED" });
	}
}

async function requireLiveEditor(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live || !canManageCms(live)) {
		throw new TRPCError({ code: "FORBIDDEN", message: "CMS_ACCESS_DENIED" });
	}
	return live;
}

async function assertMediaExist(
	tx: DatabaseTransaction,
	media: readonly { mediaId: string }[],
) {
	if (!media.length) return;
	const ids = [...new Set(media.map((item) => item.mediaId))];
	const rows = await tx
		.select({ id: cmsMedia.id })
		.from(cmsMedia)
		.where(inArray(cmsMedia.id, ids));
	const found = new Set(rows.map((row) => row.id));
	for (const id of ids) {
		if (!found.has(id)) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_MEDIA_NOT_ATTACHABLE",
			});
		}
	}
}

type ActivityVideoInput = z.infer<typeof cmsActivityVideoInputSchema>;

async function assertVideosValid(
	tx: DatabaseTransaction,
	videos: readonly ActivityVideoInput[],
) {
	if (!videos.length) return;
	const videoMediaIds: string[] = [];
	const posterMediaIds: string[] = [];
	for (const video of videos) {
		if (video.sourceKind === "UPLOADED_VIDEO") {
			videoMediaIds.push(video.mediaId);
		}
		if (video.posterMediaId) {
			posterMediaIds.push(video.posterMediaId);
		}
	}
	if (videoMediaIds.length) {
		const unique = [...new Set(videoMediaIds)];
		const rows = await tx
			.select({ id: cmsMedia.id, mediaKind: cmsMedia.mediaKind })
			.from(cmsMedia)
			.where(inArray(cmsMedia.id, unique));
		const validVideoIds = new Set(
			rows.filter((r) => r.mediaKind === "VIDEO").map((r) => r.id),
		);
		for (const id of unique) {
			if (!validVideoIds.has(id)) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "CMS_VIDEO_INVALID",
				});
			}
		}
	}
	if (posterMediaIds.length) {
		await assertMediaExist(
			tx,
			posterMediaIds.map((mediaId) => ({ mediaId })),
		);
	}
}

async function replaceActivityVideos(
	tx: DatabaseTransaction,
	contentId: string,
	videos: readonly ActivityVideoInput[],
) {
	await tx
		.delete(cmsActivityVideos)
		.where(eq(cmsActivityVideos.contentId, contentId));
	if (!videos.length) return;
	await tx.insert(cmsActivityVideos).values(
		videos.map((video, position) => {
			if (video.sourceKind === "YOUTUBE_VIDEO") {
				const youtubeId = parseYouTubeVideoId(video.youtubeUrl);
				if (!youtubeId) {
					throw new TRPCError({
						code: "BAD_REQUEST",
						message: "CMS_YOUTUBE_URL_INVALID",
					});
				}
				return {
					contentId,
					sourceKind: "YOUTUBE_VIDEO" as const,
					position,
					youtubeId,
					mediaId: null,
					posterMediaId: video.posterMediaId ?? null,
					title: video.title ?? null,
					caption: video.caption ?? null,
				};
			}
			return {
				contentId,
				sourceKind: "UPLOADED_VIDEO" as const,
				position,
				youtubeId: null,
				mediaId: video.mediaId,
				posterMediaId: video.posterMediaId ?? null,
				title: video.title ?? null,
				caption: video.caption ?? null,
			};
		}),
	);
}

export async function createCmsVideoUploadIntent(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsVideoUploadIntentSchema>,
) {
	const objectStorage = requireStorage(storage, "CMS_STORAGE_UNAVAILABLE");
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const now = await databaseNow(tx);
		const { id, temporaryObjectKey, expiresAt, upload } =
			await reserveUploadTarget(objectStorage, {
				keyPrefix: "cms/video-tmp",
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

export async function completeCmsVideoUpload(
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
		const live = await requireLiveEditor(tx, identity);
		const [intent] = await tx
			.select()
			.from(cmsUploadIntents)
			.where(
				and(
					eq(cmsUploadIntents.id, input.uploadIntentId),
					eq(cmsUploadIntents.uploaderUserId, live.userId),
				),
			);
		if (!intent) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_UPLOAD_INTENT_INVALID",
			});
		}
		if (intent.consumedAt && intent.resultMediaId) {
			return { kind: "replay", mediaId: intent.resultMediaId };
		}
		if (intent.expiresAt <= (await databaseNow(tx))) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_UPLOAD_INTENT_INVALID",
			});
		}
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
		if (!media) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_UPLOAD_INTENT_INVALID",
			});
		}
		return {
			mediaId: media.id,
			sizeBytes: media.sizeBytes,
			durationSeconds: media.durationSeconds,
			previewUrl: await privateDownloadUrl(
				objectStorage,
				media.privateObjectKey,
				CMS_PREVIEW_URL,
			),
			replayed: true,
		};
	}

	const metadata = await objectStorage.getPrivateObjectMetadata(
		preflight.temporaryObjectKey,
	);
	if (!metadata) {
		throw new TRPCError({ code: "BAD_REQUEST", message: "CMS_VIDEO_INVALID" });
	}
	const head = objectStorage.getPrivateObjectHeadBytes
		? await objectStorage.getPrivateObjectHeadBytes(
				preflight.temporaryObjectKey,
				CMS_VIDEO_HEADER_INSPECT_BYTES,
			)
		: await objectStorage.getPrivateObjectBytes(
				preflight.temporaryObjectKey,
				Math.min(metadata.size, CMS_VIDEO_HEADER_INSPECT_BYTES),
			);

	let validated: ReturnType<typeof inspectMp4HeaderBytes>;
	try {
		validated = inspectMp4HeaderBytes(head.bytes, metadata.size);
	} catch (error) {
		await objectStorage
			.deletePrivateObject(preflight.temporaryObjectKey)
			.catch(() => undefined);
		if (error instanceof UploadedVideoValidationError) {
			throw new TRPCError({ code: "BAD_REQUEST", message: error.code });
		}
		throw error;
	}

	const finalKey = `cms/videos/${randomUUID()}.mp4`;
	await objectStorage.copyPrivateObject(
		preflight.temporaryObjectKey,
		finalKey,
		validated.contentType,
	);
	try {
		const mediaId = await db.transaction(async (tx) => {
			const live = await requireLiveEditor(tx, identity);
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
			if (!intent || intent.consumedAt || intent.expiresAt <= now) {
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "CMS_UPLOAD_INTENT_INVALID",
				});
			}
			const [inserted] = await tx
				.insert(cmsMedia)
				.values({
					uploaderUserId: live.userId,
					privateObjectKey: finalKey,
					contentType: validated.contentType,
					mediaKind: "VIDEO",
					sizeBytes: validated.sizeBytes,
					width: 0,
					height: 0,
					durationSeconds: validated.durationSeconds,
					createdAt: now,
				})
				.returning({ id: cmsMedia.id });
			if (!inserted) throw Error("CMS video media insert failed");
			await tx
				.update(cmsUploadIntents)
				.set({ consumedAt: now, resultMediaId: inserted.id })
				.where(eq(cmsUploadIntents.id, intent.id));
			return inserted.id;
		});
		await objectStorage
			.deletePrivateObject(preflight.temporaryObjectKey)
			.catch(() => undefined);
		return {
			mediaId,
			sizeBytes: validated.sizeBytes,
			durationSeconds: validated.durationSeconds,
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

async function replaceActivityMedia(
	tx: DatabaseTransaction,
	contentId: string,
	media: readonly { mediaId: string; altText: string }[],
) {
	await tx
		.delete(cmsContentMedia)
		.where(eq(cmsContentMedia.contentId, contentId));
	if (media.length) {
		await tx.insert(cmsContentMedia).values(
			media.map((item, position) => ({
				contentId,
				mediaId: item.mediaId,
				position,
				altText: item.altText,
			})),
		);
	}
}

async function lockActivity(
	tx: DatabaseTransaction,
	contentId: string,
	expectedVersion: number,
) {
	const [content] = await tx
		.select()
		.from(cmsContents)
		.where(
			and(
				eq(cmsContents.id, contentId),
				eq(cmsContents.section, CMS_ACTIVITY_SECTION),
			),
		)
		.for("update");
	if (!content) {
		throw new TRPCError({
			code: "NOT_FOUND",
			message: "CMS_CONTENT_NOT_FOUND",
		});
	}
	if (content.version !== expectedVersion) {
		throw new TRPCError({
			code: "CONFLICT",
			message: "CMS_VERSION_CONFLICT",
		});
	}
	return content;
}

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

export async function listCmsActivities(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsActivityListSchema>,
) {
	precheck(identity);
	// Same overlap as readAsEditor in cms.service: check and reads in parallel.
	const [, result] = await Promise.all([
		db.transaction((tx) => requireLiveEditor(tx, identity)),
		listActivityRows(db, input),
	]);
	return result;
}

async function listActivityRows(
	db: Database,
	input: z.infer<typeof cmsActivityListSchema>,
) {
	{
		const filter = and(
			eq(cmsContents.section, CMS_ACTIVITY_SECTION),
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
				.select({
					id: cmsContents.id,
					slug: cmsContents.slug,
					title: cmsContents.title,
					summary: cmsContents.summary,
					startsAt: cmsContents.startsAt,
					status: cmsContents.status,
					version: cmsContents.version,
					updatedByUserId: cmsContents.updatedByUserId,
					updatedAt: cmsContents.updatedAt,
					publishedAt: cmsContents.publishedAt,
				})
				.from(cmsContents)
				.where(filter)
				.orderBy(desc(cmsContents.startsAt), desc(cmsContents.updatedAt))
				.limit(input.limit)
				.offset(input.offset),
			db.select({ value: count() }).from(cmsContents).where(filter),
			pendingMediaSyncCount(db),
		]);
		const names = rows.length
			? await getUserDisplayNames(
					db,
					rows.map((row) => row.updatedByUserId),
				)
			: new Map<string, string>();
		return {
			items: rows.map((row) => ({
				id: row.id,
				slug: row.slug,
				title: row.title,
				summary: row.summary,
				startsAt: row.startsAt,
				status: row.status as CmsStatus,
				version: row.version,
				updatedAt: row.updatedAt,
				publishedAt: row.publishedAt,
				updatedByName: names.get(row.updatedByUserId) ?? null,
			})),
			total: total?.value ?? 0,
			pendingMediaSync,
		};
	}
}

export async function cmsActivityDetail(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	contentId: string,
) {
	precheck(identity);
	const detail = await db.transaction(async (tx) => {
		await requireLiveEditor(tx, identity);
		const [content] = await tx
			.select()
			.from(cmsContents)
			.where(
				and(
					eq(cmsContents.id, contentId),
					eq(cmsContents.section, CMS_ACTIVITY_SECTION),
				),
			);
		if (!content || !content.startsAt) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "CMS_CONTENT_NOT_FOUND",
			});
		}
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
		const videos = await tx
			.select({
				id: cmsActivityVideos.id,
				sourceKind: cmsActivityVideos.sourceKind,
				position: cmsActivityVideos.position,
				youtubeId: cmsActivityVideos.youtubeId,
				mediaId: cmsActivityVideos.mediaId,
				posterMediaId: cmsActivityVideos.posterMediaId,
				title: cmsActivityVideos.title,
				caption: cmsActivityVideos.caption,
			})
			.from(cmsActivityVideos)
			.where(eq(cmsActivityVideos.contentId, contentId))
			.orderBy(asc(cmsActivityVideos.position));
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
			...audits.map((a) => a.actorUserId),
		]);
		return {
			content,
			startsAt: content.startsAt,
			media,
			videos,
			audits,
			names,
		};
	});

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
		id: detail.content.id,
		slug: detail.content.slug,
		title: detail.content.title,
		summary: detail.content.summary,
		startsAt: detail.startsAt.toISOString(),
		description: detail.content.body,
		status: detail.content.status as CmsStatus,
		version: detail.content.version,
		updatedAt: detail.content.updatedAt,
		publishedAt: detail.content.publishedAt,
		unpublishedAt: detail.content.unpublishedAt,
		updatedByName: detail.names.get(detail.content.updatedByUserId) ?? null,
		media,
		videos: detail.videos.map((v) => ({
			id: v.id,
			sourceKind: v.sourceKind as "YOUTUBE_VIDEO" | "UPLOADED_VIDEO",
			position: v.position,
			youtubeId: v.youtubeId,
			mediaId: v.mediaId,
			posterMediaId: v.posterMediaId,
			title: v.title,
			caption: v.caption,
		})),
		audits: detail.audits.map((audit) => ({
			id: audit.id,
			action: audit.action,
			actorName: detail.names.get(audit.actorUserId) ?? null,
			createdAt: audit.createdAt,
		})),
		storageAvailable: Boolean(storage),
	};
}

export async function createCmsActivity(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsCreateActivitySchema>,
) {
	precheck(identity);
	return db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		await assertMediaExist(tx, input.media);
		await assertVideosValid(tx, input.videos);
		const now = await databaseNow(tx);
		const startsAt = new Date(input.startsAt);
		const [content] = await tx
			.insert(cmsContents)
			.values({
				section: CMS_ACTIVITY_SECTION,
				category: null,
				slug: createCmsSlug(input.title),
				title: input.title,
				summary: input.summary,
				body: input.description,
				startsAt,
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
		if (!content) throw Error("CMS activity insert failed");
		await replaceActivityMedia(tx, content.id, input.media);
		await replaceActivityVideos(tx, content.id, input.videos);
		await tx.insert(cmsAudits).values({
			contentId: content.id,
			actorUserId: live.userId,
			action: "CREATED",
			afterState: {
				section: CMS_ACTIVITY_SECTION,
				title: input.title,
				startsAt: startsAt.toISOString(),
				mediaCount: input.media.length,
				status: "DRAFT",
			},
			createdAt: now,
		});
		return {
			contentId: content.id,
			slug: content.slug,
			version: content.version,
		};
	});
}

export async function updateCmsActivity(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsUpdateActivitySchema>,
) {
	precheck(identity);
	const result = await db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const content = await lockActivity(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		await assertMediaExist(tx, input.media);
		await assertVideosValid(tx, input.videos);
		const hasUploadedAsset =
			input.media.length > 0 ||
			input.videos.some(
				(v) => v.sourceKind === "UPLOADED_VIDEO" || Boolean(v.posterMediaId),
			);
		if (content.status === "PUBLISHED" && hasUploadedAsset && !storage) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "CMS_STORAGE_UNAVAILABLE",
			});
		}
		const now = await databaseNow(tx);
		const startsAt = new Date(input.startsAt);
		const nextVersion = content.version + 1;
		await tx
			.update(cmsContents)
			.set({
				title: input.title,
				summary: input.summary,
				body: input.description,
				startsAt,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
			})
			.where(eq(cmsContents.id, content.id));
		await replaceActivityMedia(tx, content.id, input.media);
		await replaceActivityVideos(tx, content.id, input.videos);
		await tx.insert(cmsAudits).values({
			contentId: content.id,
			actorUserId: live.userId,
			action: "UPDATED",
			beforeState: {
				title: content.title,
				startsAt: content.startsAt?.toISOString() ?? null,
			},
			afterState: {
				title: input.title,
				startsAt: startsAt.toISOString(),
				mediaCount: input.media.length,
			},
			createdAt: now,
		});
		return { version: nextVersion, status: content.status };
	});
	const mediaSync =
		result.status === "PUBLISHED" ? await syncAfterCommit(db, storage) : null;
	return { contentId: input.contentId, version: result.version, mediaSync };
}

export async function publishCmsActivity(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsTransitionSchema>,
) {
	precheck(identity);
	const version = await db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const content = await lockActivity(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		if (content.status === "PUBLISHED") {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_TRANSITION_INVALID",
			});
		}
		const media = await tx
			.select({ mediaId: cmsContentMedia.mediaId })
			.from(cmsContentMedia)
			.where(eq(cmsContentMedia.contentId, content.id));
		const uploadedVideos = await tx
			.select({
				mediaId: cmsActivityVideos.mediaId,
				posterMediaId: cmsActivityVideos.posterMediaId,
			})
			.from(cmsActivityVideos)
			.where(eq(cmsActivityVideos.contentId, content.id));
		const needsStorage =
			media.length > 0 ||
			uploadedVideos.some((v) => Boolean(v.mediaId || v.posterMediaId));
		if (needsStorage && !storage) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "CMS_STORAGE_UNAVAILABLE",
			});
		}
		const now = await databaseNow(tx);
		const nextVersion = content.version + 1;
		await tx
			.update(cmsContents)
			.set({
				status: "PUBLISHED",
				publishedAt: now,
				publishedByUserId: live.userId,
				firstPublishedAt: content.firstPublishedAt ?? now,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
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
		return nextVersion;
	});
	return {
		contentId: input.contentId,
		version,
		mediaSync: await syncAfterCommit(db, storage),
	};
}

export async function unpublishCmsActivity(
	db: Database,
	storage: ObjectStorage | undefined,
	identity: ActiveIdentity,
	input: z.infer<typeof cmsTransitionSchema>,
) {
	precheck(identity);
	const version = await db.transaction(async (tx) => {
		const live = await requireLiveEditor(tx, identity);
		const content = await lockActivity(
			tx,
			input.contentId,
			input.expectedVersion,
		);
		if (content.status !== "PUBLISHED") {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CMS_TRANSITION_INVALID",
			});
		}
		const now = await databaseNow(tx);
		const nextVersion = content.version + 1;
		await tx
			.update(cmsContents)
			.set({
				status: "UNPUBLISHED",
				unpublishedAt: now,
				updatedByUserId: live.userId,
				updatedAt: now,
				version: nextVersion,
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
		return nextVersion;
	});
	return {
		contentId: input.contentId,
		version,
		mediaSync: await syncAfterCommit(db, storage),
	};
}

async function readPublishedActivityImages(
	db: Database,
	storage: ObjectStorage | undefined,
	contentTitlesById: ReadonlyMap<string, string>,
) {
	const result = new Map<string, PublicActivityImageDto[]>();
	const contentIds = [...contentTitlesById.keys()];
	if (!storage || !contentIds.length) return result;
	const rows = await db
		.select({
			contentId: cmsContentMedia.contentId,
			altText: cmsContentMedia.altText,
			publicObjectKey: cmsPublicRenditions.publicObjectKey,
			width: cmsMedia.width,
			height: cmsMedia.height,
		})
		.from(cmsContentMedia)
		.innerJoin(cmsMedia, eq(cmsMedia.id, cmsContentMedia.mediaId))
		.innerJoin(
			cmsPublicRenditions,
			and(
				eq(cmsPublicRenditions.mediaId, cmsContentMedia.mediaId),
				isNull(cmsPublicRenditions.retiredAt),
			),
		)
		.where(inArray(cmsContentMedia.contentId, contentIds))
		.orderBy(asc(cmsContentMedia.contentId), asc(cmsContentMedia.position));
	for (const row of rows) {
		const list = result.get(row.contentId) ?? [];
		const fallbackAlt = contentTitlesById.get(row.contentId) ?? "Foto kegiatan";
		list.push({
			url: storage.getPublicObjectUrl(row.publicObjectKey),
			alt: row.altText.trim() || fallbackAlt,
			width: row.width,
			height: row.height,
		});
		result.set(row.contentId, list);
	}
	return result;
}

export async function listPublishedEvents(
	db: Database,
	storage: ObjectStorage | undefined,
	input: z.infer<typeof cmsPublicEventListSchema>,
) {
	const filter = and(
		eq(cmsContents.section, CMS_ACTIVITY_SECTION),
		eq(cmsContents.status, "PUBLISHED"),
	);
	const rows = await db
		.select({
			id: cmsContents.id,
			slug: cmsContents.slug,
			title: cmsContents.title,
			summary: cmsContents.summary,
			startsAt: cmsContents.startsAt,
		})
		.from(cmsContents)
		.where(filter)
		.orderBy(desc(cmsContents.startsAt), asc(cmsContents.slug))
		.limit(input.pageSize)
		.offset((input.page - 1) * input.pageSize);
	const [total] = await db
		.select({ value: count() })
		.from(cmsContents)
		.where(filter);
	const validRows = rows.filter(
		(row): row is typeof row & { startsAt: Date } => row.startsAt !== null,
	);
	const titles = new Map(validRows.map((row) => [row.id, row.title]));
	const images = await readPublishedActivityImages(db, storage, titles);
	return {
		items: validRows.map((row) =>
			projectPublicEventSummary(row, images.get(row.id) ?? []),
		),
		page: input.page,
		pageSize: input.pageSize,
		total: total?.value ?? 0,
	};
}

export async function getPublishedEvent(
	db: Database,
	storage: ObjectStorage | undefined,
	slug: string,
): Promise<PublicEventDetailDto | null> {
	const [row] = await db
		.select({
			id: cmsContents.id,
			slug: cmsContents.slug,
			title: cmsContents.title,
			summary: cmsContents.summary,
			startsAt: cmsContents.startsAt,
			body: cmsContents.body,
		})
		.from(cmsContents)
		.where(
			and(
				eq(cmsContents.slug, slug),
				eq(cmsContents.section, CMS_ACTIVITY_SECTION),
				eq(cmsContents.status, "PUBLISHED"),
			),
		);
	if (!row || !row.startsAt) return null;
	const images = await readPublishedActivityImages(
		db,
		storage,
		new Map([[row.id, row.title]]),
	);
	const videoRows = await db
		.select({
			sourceKind: cmsActivityVideos.sourceKind,
			youtubeId: cmsActivityVideos.youtubeId,
			mediaId: cmsActivityVideos.mediaId,
			title: cmsActivityVideos.title,
			caption: cmsActivityVideos.caption,
		})
		.from(cmsActivityVideos)
		.where(eq(cmsActivityVideos.contentId, row.id))
		.orderBy(asc(cmsActivityVideos.position));

	const uploadedMediaIds = videoRows
		.map((v) => v.mediaId)
		.filter((id): id is string => Boolean(id));
	const uploadedById = new Map<
		string,
		{
			url: string;
			contentType: string;
			width: number | null;
			height: number | null;
			durationSeconds: number | null;
		}
	>();
	if (storage && uploadedMediaIds.length) {
		const renditions = await db
			.select({
				mediaId: cmsMedia.id,
				publicObjectKey: cmsPublicRenditions.publicObjectKey,
				contentType: cmsMedia.contentType,
				width: cmsMedia.width,
				height: cmsMedia.height,
				durationSeconds: cmsMedia.durationSeconds,
			})
			.from(cmsMedia)
			.innerJoin(
				cmsPublicRenditions,
				and(
					eq(cmsPublicRenditions.mediaId, cmsMedia.id),
					isNull(cmsPublicRenditions.retiredAt),
				),
			)
			.where(inArray(cmsMedia.id, uploadedMediaIds));
		for (const item of renditions) {
			uploadedById.set(item.mediaId, {
				url: storage.getPublicObjectUrl(item.publicObjectKey),
				contentType: item.contentType,
				width: item.width > 0 ? item.width : null,
				height: item.height > 0 ? item.height : null,
				durationSeconds: item.durationSeconds,
			});
		}
	}

	const publicVideos: Array<
		| Omit<PublicActivityYouTubeAttachmentDto, "sortOrder">
		| Omit<PublicActivityUploadedVideoAttachmentDto, "sortOrder">
	> = [];
	for (const v of videoRows) {
		if (v.sourceKind === "YOUTUBE_VIDEO" && v.youtubeId) {
			publicVideos.push({
				kind: "YOUTUBE_VIDEO",
				youtubeId: v.youtubeId,
				title: v.title,
				caption: v.caption,
				poster: null,
			});
		} else if (v.sourceKind === "UPLOADED_VIDEO" && v.mediaId) {
			const playback = uploadedById.get(v.mediaId);
			if (!playback) continue;
			publicVideos.push({
				kind: "UPLOADED_VIDEO",
				playback: { method: "HTTP_RANGE", ...playback },
				title: v.title,
				caption: v.caption,
				poster: null,
			});
		}
	}

	return projectPublicEventDetail(
		{ ...row, startsAt: row.startsAt },
		images.get(row.id) ?? [],
		publicVideos,
	);
}
