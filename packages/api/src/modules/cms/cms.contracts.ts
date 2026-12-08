import { z } from "zod";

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
	PUBLISHED: "Published",
	UNPUBLISHED: "Unpublished",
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
