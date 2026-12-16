import { z } from "zod";
import {
	CMS_MAX_ACTIVITY_VIDEOS,
	CMS_VIDEO_TYPES,
	parseYouTubeVideoId,
} from "./cms-video";

// P1-02 FR baseline. ARTIKEL carries one editorial category (FR-CMS-002, FR-WEB-002/
// 003/004/007/008); PRESTASI is the dedicated achievement section (FR-CMS-011/FR-WEB-016).
// Values are code-level so the list can follow later landing-page decisions.
export const CMS_SECTIONS = ["ARTIKEL", "PRESTASI"] as const;
export const CMS_CATEGORIES = [
	"BERITA",
	"PENGUMUMAN",
	"DOKUMENTASI",
	"KEHIDUPAN_ASRAMA",
	"ORGANISASI_SR",
] as const;
export const CMS_STATUSES = ["DRAFT", "PUBLISHED", "UNPUBLISHED"] as const;

export const CMS_CATEGORY_LABELS: Record<CmsCategory, string> = {
	BERITA: "Berita",
	PENGUMUMAN: "Pengumuman & informasi resmi",
	DOKUMENTASI: "Dokumentasi kegiatan",
	KEHIDUPAN_ASRAMA: "Kehidupan asrama",
	ORGANISASI_SR: "Organisasi & peran SR",
};
export const CMS_SECTION_LABELS: Record<CmsSection, string> = {
	ARTIKEL: "Artikel",
	PRESTASI: "Prestasi",
};
export const CMS_STATUS_LABELS: Record<CmsStatus, string> = {
	DRAFT: "Draft",
	PUBLISHED: "Terbit",
	UNPUBLISHED: "Ditarik",
};

export type CmsSection = (typeof CMS_SECTIONS)[number];
export type CmsCategory = (typeof CMS_CATEGORIES)[number];
export type CmsStatus = (typeof CMS_STATUSES)[number];

export const CMS_IMAGE_TYPES = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;
export const CMS_MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const CMS_MAX_IMAGES = 10;

function containsForbiddenControls(value: string) {
	return [...value].some((character) => {
		const codePoint = character.codePointAt(0) ?? 0;
		return (
			(codePoint < 32 && ![9, 10, 13].includes(codePoint)) || codePoint === 127
		);
	});
}

function plainText(minimum: number, maximum: number, multiline = false) {
	return z
		.string()
		.trim()
		.min(minimum)
		.max(maximum)
		.refine(
			(value) =>
				!containsForbiddenControls(value) &&
				(multiline || !/[\r\n\t]/.test(value)),
			{ message: "CMS_TEXT_INVALID" },
		);
}

const sectionSchema = z.enum(CMS_SECTIONS);
const categorySchema = z.enum(CMS_CATEGORIES);

const mediaItemSchema = z
	.object({
		mediaId: z.uuid(),
		altText: z
			.string()
			.trim()
			.max(200)
			.refine((value) => !/[\r\n\t]/.test(value), {
				message: "CMS_TEXT_INVALID",
			})
			.default(""),
	})
	.strict();

const contentFields = {
	section: sectionSchema,
	category: categorySchema.nullable(),
	title: plainText(3, 200),
	summary: plainText(1, 400, true).nullable(),
	body: plainText(1, 50_000, true),
	// Ordered; the first image is the cover.
	media: z.array(mediaItemSchema).max(CMS_MAX_IMAGES).default([]),
};

function sectionCategoryValid(value: {
	section: CmsSection;
	category: CmsCategory | null;
}) {
	return value.section === "PRESTASI"
		? value.category === null
		: value.category !== null;
}

function uniqueMedia(value: { media: { mediaId: string }[] }) {
	return (
		new Set(value.media.map((item) => item.mediaId)).size === value.media.length
	);
}

export const cmsCreateContentSchema = z
	.object(contentFields)
	.strict()
	.refine(sectionCategoryValid, { message: "CMS_CATEGORY_INVALID" })
	.refine(uniqueMedia, { message: "CMS_MEDIA_DUPLICATE" });

export const cmsUpdateContentSchema = z
	.object({
		contentId: z.uuid(),
		expectedVersion: z.number().int().positive(),
		...contentFields,
	})
	.strict()
	.refine(sectionCategoryValid, { message: "CMS_CATEGORY_INVALID" })
	.refine(uniqueMedia, { message: "CMS_MEDIA_DUPLICATE" });

export const cmsTransitionSchema = z
	.object({
		contentId: z.uuid(),
		expectedVersion: z.number().int().positive(),
	})
	.strict();

export const cmsContentIdSchema = z.object({ contentId: z.uuid() }).strict();

export const cmsListSchema = z
	.object({
		query: plainText(1, 160).optional(),
		section: sectionSchema.optional(),
		category: categorySchema.optional(),
		status: z.enum(CMS_STATUSES).optional(),
		limit: z.number().int().min(1).max(50).default(20),
		offset: z.number().int().min(0).max(1_000_000).default(0),
	})
	.strict();

export const cmsUploadIntentSchema = z
	.object({ contentType: z.enum(CMS_IMAGE_TYPES) })
	.strict();

export const cmsCompleteUploadSchema = z
	.object({ uploadIntentId: z.uuid() })
	.strict();

// Public delivery API (consumed by the separately hosted landing page).
export const cmsPublicListSchema = z
	.object({
		section: sectionSchema.optional(),
		category: categorySchema.optional(),
		categories: z
			.string()
			.transform((value) => value.split(","))
			.pipe(z.array(categorySchema).min(1))
			.transform((values) => [...new Set(values)])
			.optional(),
		page: z.coerce.number().int().min(1).max(10_000).default(1),
		pageSize: z.coerce.number().int().min(1).max(50).default(12),
	})
	.strict()
	.refine((input) => !(input.category && input.categories), {
		message: "CMS_CATEGORY_FILTER_CONFLICT",
	});

export const cmsPublicSlugSchema = z
	.string()
	.min(1)
	.max(240)
	.regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const cmsPublicSeniorResidentQuerySchema = z
	.object({
		building: cmsPublicSlugSchema.optional(),
	})
	.strict();

export const cmsUpsertBuildingMetadataSchema = z
	.object({
		buildingId: z.uuid(),
		expectedVersion: z.number().int().min(0),
		campusCode: plainText(1, 32).nullable(),
		officialName: plainText(1, 120).nullable(),
		sortOrder: z.number().int().min(0).max(100_000),
	})
	.strict();

export const CMS_PHOTO_TOUR_MIN_AERIAL = 3;
export const CMS_PHOTO_TOUR_MIN_CLOSE_UPS = 2;
export const CMS_PHOTO_TOUR_MAX_PER_GROUP = 20;

export const CMS_PHOTO_FOCUS_REGEX =
	/^(?:100(?:\.0+)?|[0-9]{1,2}(?:\.[0-9]+)?)% (?:100(?:\.0+)?|[0-9]{1,2}(?:\.[0-9]+)?)%$/;

// Typed by the editor before a published or withdrawn item is deleted for good.
export const CMS_DELETE_CONFIRMATION = "hapus konten";

export function isCmsDeleteConfirmation(value: string | undefined) {
	return value?.trim().toLowerCase() === CMS_DELETE_CONFIRMATION;
}

export const cmsDeleteContentSchema = z
	.object({
		contentId: z.uuid(),
		expectedVersion: z.number().int().positive(),
		confirmation: z.string().max(40).optional(),
	})
	.strict();

export const cmsDeleteMediaSchema = z.object({ mediaId: z.uuid() }).strict();

/** Bulk delete from the gallery; one page (max 40) plus headroom. */
export const CMS_DELETE_MEDIA_MAX = 50;
export const cmsDeleteMediaManySchema = z
	.object({
		mediaIds: z
			.array(z.uuid())
			.min(1)
			.max(CMS_DELETE_MEDIA_MAX)
			.transform((ids) => [...new Set(ids)]),
	})
	.strict();

export const cmsListMediaSchema = z
	.object({
		kind: z.enum(["IMAGE", "VIDEO"]).default("IMAGE"),
		limit: z.number().int().min(1).max(40).default(24),
		offset: z.number().int().min(0).max(100_000).default(0),
	})
	.strict();

export const cmsPhotoTourItemInputSchema = z
	.object({
		mediaId: z.uuid(),
		title: plainText(1, 120),
		narrative: z
			.string()
			.trim()
			.max(600)
			.refine((value) => !containsForbiddenControls(value), {
				message: "CMS_TEXT_INVALID",
			})
			.default(""),
		focus: z.string().trim().regex(CMS_PHOTO_FOCUS_REGEX, {
			message: "CMS_PHOTO_FOCUS_INVALID",
		}),
		altText: plainText(1, 200),
	})
	.strict();

export const cmsSavePhotoTourSchema = z
	.object({
		expectedVersion: z.number().int().min(0),
		aerial: z
			.array(cmsPhotoTourItemInputSchema)
			.max(CMS_PHOTO_TOUR_MAX_PER_GROUP),
		closeUps: z
			.array(cmsPhotoTourItemInputSchema)
			.max(CMS_PHOTO_TOUR_MAX_PER_GROUP),
	})
	.strict();

export const cmsPhotoTourTransitionSchema = z
	.object({
		expectedVersion: z.number().int().positive(),
	})
	.strict();

export const CMS_STRUCTURED_SECTION_KEYS = [
	"dorm-life",
	"sr-organization",
	"sr-roles",
] as const;
export type CmsStructuredSectionKey =
	(typeof CMS_STRUCTURED_SECTION_KEYS)[number];

export const CMS_STRUCTURED_PAGE_SLUGS = ["asrama", "senior-resident"] as const;
export type CmsStructuredPageSlug = (typeof CMS_STRUCTURED_PAGE_SLUGS)[number];

export const CMS_STRUCTURED_MAX_ITEMS = 20;

export const cmsStructuredPageSlugSchema = z.enum(CMS_STRUCTURED_PAGE_SLUGS);

export const cmsStructuredInfoItemSchema = z
	.object({
		title: plainText(1, 140),
		text: plainText(1, 2000, true).nullable(),
	})
	.strict();

export const cmsSaveStructuredPageSchema = z
	.object({
		sectionKey: z.enum(CMS_STRUCTURED_SECTION_KEYS),
		expectedVersion: z.number().int().min(0),
		intro: z
			.string()
			.trim()
			.max(600)
			.refine((value) => !containsForbiddenControls(value), {
				message: "CMS_TEXT_INVALID",
			}),
		items: z.array(cmsStructuredInfoItemSchema).max(CMS_STRUCTURED_MAX_ITEMS),
	})
	.strict();

export const cmsStructuredPageTransitionSchema = z
	.object({
		sectionKey: z.enum(CMS_STRUCTURED_SECTION_KEYS),
		expectedVersion: z.number().int().positive(),
	})
	.strict();

// CMS-owned editorial activities (P06). No operational Events dependency.
const isoDateTimeWithOffsetSchema = z
	.string()
	.trim()
	.regex(
		/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?(?:Z|[+-][0-9]{2}:[0-9]{2})$/,
		{ message: "CMS_DATE_INVALID" },
	)
	.refine((value) => !Number.isNaN(Date.parse(value)), {
		message: "CMS_DATE_INVALID",
	});

export const cmsVideoUploadIntentSchema = z
	.object({
		contentType: z.enum(CMS_VIDEO_TYPES),
	})
	.strict();

export const cmsActivityVideoInputSchema = z.discriminatedUnion("sourceKind", [
	z
		.object({
			sourceKind: z.literal("YOUTUBE_VIDEO"),
			youtubeUrl: z
				.string()
				.trim()
				.min(1)
				.max(500)
				.refine((value) => parseYouTubeVideoId(value) !== null, {
					message: "CMS_YOUTUBE_URL_INVALID",
				}),
			title: plainText(1, 140).nullable().default(null),
			caption: plainText(1, 300).nullable().default(null),
			posterMediaId: z.uuid().nullable().default(null),
		})
		.strict(),
	z
		.object({
			sourceKind: z.literal("UPLOADED_VIDEO"),
			mediaId: z.uuid(),
			title: plainText(1, 140).nullable().default(null),
			caption: plainText(1, 300).nullable().default(null),
			posterMediaId: z.uuid().nullable().default(null),
		})
		.strict(),
]);

const activityFields = {
	title: plainText(3, 200),
	summary: plainText(1, 400, true).nullable(),
	startsAt: isoDateTimeWithOffsetSchema,
	description: plainText(1, 50_000, true),
	media: z.array(mediaItemSchema).max(CMS_MAX_IMAGES).default([]),
	videos: z
		.array(cmsActivityVideoInputSchema)
		.max(CMS_MAX_ACTIVITY_VIDEOS)
		.default([]),
};

export const cmsCreateActivitySchema = z
	.object(activityFields)
	.strict()
	.refine(uniqueMedia, { message: "CMS_MEDIA_DUPLICATE" });

export const cmsUpdateActivitySchema = z
	.object({
		contentId: z.uuid(),
		expectedVersion: z.number().int().positive(),
		...activityFields,
	})
	.strict()
	.refine(uniqueMedia, { message: "CMS_MEDIA_DUPLICATE" });

export const cmsActivityListSchema = z
	.object({
		query: plainText(1, 160).optional(),
		status: z.enum(CMS_STATUSES).optional(),
		limit: z.number().int().min(1).max(50).default(20),
		offset: z.number().int().min(0).max(1_000_000).default(0),
	})
	.strict();

export const cmsPublicEventListSchema = z
	.object({
		page: z.coerce.number().int().min(1).max(10_000).default(1),
		pageSize: z.coerce.number().int().min(1).max(50).default(12),
	})
	.strict();
