import { z } from "zod";
import { inlinePhotoSchema } from "../../utils/inline-photo.schema";
import { plainText } from "../../utils/plain-text";
import { CMS_MAX_ACTIVITY_VIDEOS } from "./cms-video";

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

const id = z.uuid();
const publishStatus = z.enum(["TERBIT", "DITARIK"]);

/** Tiga kelompok yang diatur dari CMS: artikel, prestasi, dan kegiatan. */
export const CONTENT_TYPES = [
	...CMS_CATEGORIES,
	"PRESTASI",
	"KEGIATAN",
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

const videoSchema = z
	.object({
		kode: z
			.string()
			.regex(/^[\w-]{11}$/)
			.nullable(),
		media: id.nullable(),
		judul: plainText(0, 120),
		ket: plainText(0, 200),
	})
	.strict()
	.refine((video) => Boolean(video.kode) !== Boolean(video.media), {
		message: "VIDEO_TIDAK_VALID",
	});

export const saveContentSchema = z
	.object({
		id: id.optional(),
		terbit: z.boolean(),
		jenis: z.enum(CONTENT_TYPES),
		judul: plainText(3, 200),
		ringkasan: plainText(0, 400, true),
		isi: plainText(1, 50_000, true),
		foto: z
			.array(z.object({ media: id, alt: plainText(0, 200) }).strict())
			.max(CMS_MAX_IMAGES),
		video: z.array(videoSchema).max(CMS_MAX_ACTIVITY_VIDEOS),
		mulai: z.iso.datetime().nullable(),
	})
	.strict()
	.refine((input) => input.jenis !== "KEGIATAN" || input.mulai, {
		message: "TANGGAL_WAJIB",
	})
	.refine(
		(input) =>
			new Set(input.foto.map((item) => item.media)).size === input.foto.length,
		{ message: "FOTO_GANDA" },
	);
export type SaveContent = z.infer<typeof saveContentSchema>;

export const contentIdSchema = z.object({ id }).strict();
export const setContentStatusSchema = z
	.object({ id, status: publishStatus })
	.strict();

export const createUploadSchema = z
	.object({ tipe: z.enum([...CMS_IMAGE_TYPES, "video/mp4"]) })
	.strict();
export const completeUploadSchema = z
	.object({
		id,
		/** Khusus video: nama berkas dan satu gambar cuplikan dari perangkat. */
		nama: plainText(1, 200).optional(),
		cuplikan: inlinePhotoSchema.shape.url.optional(),
	})
	.strict();
export const deleteMediaSchema = z
	.object({ ids: z.array(id).min(1).max(50) })
	.strict();

export const CMS_PHOTO_TOUR_MIN_AERIAL = 3;
export const CMS_PHOTO_TOUR_MIN_CLOSE_UPS = 2;
const percent = z.number().min(0).max(100);
// Draf boleh belum lengkap; judul dan deskripsi diwajibkan saat terbit.
const tourPhotos = z
	.array(
		z
			.object({
				media: id,
				alt: plainText(0, 200),
				fokus: z.tuple([percent, percent]),
				judul: plainText(0, 120),
				narasi: plainText(0, 600, true),
			})
			.strict(),
	)
	.max(20);
const photoTourSchema = z
	.object({
		nama: z.literal("tur"),
		isi: z.object({ udara: tourPhotos, dekat: tourPhotos }).strict(),
		status: publishStatus.optional(),
	})
	.strict();
export type SavePhotoTour = z.infer<typeof photoTourSchema>;

export const CMS_STRUCTURED_PAGE_SLUGS = ["asrama", "senior-resident"] as const;
export type CmsStructuredPageSlug = (typeof CMS_STRUCTURED_PAGE_SLUGS)[number];
export type CmsStructuredSectionKey =
	| "dorm-life"
	| "sr-organization"
	| "sr-roles";
export const cmsStructuredPageSlugSchema = z.enum(CMS_STRUCTURED_PAGE_SLUGS);
const informationSchema = z
	.object({
		nama: z.enum(["kehidupan", "organisasi", "peran"]),
		isi: z
			.object({
				intro: plainText(0, 1000, true),
				kartu: z
					.array(
						z
							.object({
								judul: plainText(0, 140),
								teks: plainText(0, 2000, true),
							})
							.strict(),
					)
					.max(20),
			})
			.strict(),
		status: publishStatus.optional(),
	})
	.strict();
export type SaveInformation = z.infer<typeof informationSchema>;

/** Tur foto atau salah satu bagian informasi; masing-masing punya status sendiri. */
export const savePageSchema = z.discriminatedUnion("nama", [
	photoTourSchema,
	informationSchema,
]);

export const saveBuildingsSchema = z
	.object({
		gedung: z
			.array(
				z
					.object({
						kode: z.string().min(1).max(16),
						kampus: plainText(0, 32),
						resmi: plainText(0, 120),
						kelompok: z.enum(["Putra", "Putri"]).nullable(),
					})
					.strict(),
			)
			.min(1)
			.max(100),
	})
	.strict()
	.refine(
		({ gedung }) => {
			const codes = gedung.flatMap((item) => item.kampus || []);
			return new Set(codes).size === codes.length;
		},
		{ message: "KODE_KAMPUS_DIPAKAI" },
	);

// Public delivery API (consumed by the separately hosted landing page).
export const cmsPublicListSchema = z
	.object({
		section: z.enum(CMS_SECTIONS).optional(),
		category: z.enum(CMS_CATEGORIES).optional(),
		categories: z
			.string()
			.transform((value) => value.split(","))
			.pipe(z.array(z.enum(CMS_CATEGORIES)).min(1))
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

export const cmsPublicEventListSchema = z
	.object({
		page: z.coerce.number().int().min(1).max(10_000).default(1),
		pageSize: z.coerce.number().int().min(1).max(50).default(12),
	})
	.strict();
