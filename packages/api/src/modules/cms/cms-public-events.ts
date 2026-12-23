import type { Database } from "@resora/db";
import {
	cmsActivityVideos,
	cmsContentMedia,
	cmsContents,
	cmsMedia,
	cmsPublicRenditions,
} from "@resora/db/schema/cms";
import type { ObjectStorage } from "@resora/storage";
import { and, asc, count, desc, eq, inArray, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { cmsPublicEventListSchema } from "./cms.contracts";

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
		eq(cmsContents.section, "EVENT"),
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
				eq(cmsContents.section, "EVENT"),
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
