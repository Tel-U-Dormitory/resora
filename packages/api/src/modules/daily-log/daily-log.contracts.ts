import { z } from "zod";

// PX-03 Berita Acara Harian SR — FR-LOG-001..024 (tab gid 403 FR Modul Sistem,
// 30 Nov 2026). Decisions D1..D10 are recorded in docs/modules/berita-acara/prd.md.
export const DAILY_LOG_CONTEXT_TYPES = [
	"GEDUNG",
	"DEPARTEMEN",
	"KEGIATAN",
] as const;
export const DAILY_LOG_ACTIVITY_TYPES = [
	"PENDAMPINGAN",
	"KEGIATAN_GEDUNG",
	"KOORDINASI",
	"KEJADIAN",
	"LAINNYA",
] as const;
export const DAILY_LOG_REVIEW_STATUSES = [
	"MENUNGGU",
	"DITINJAU",
	"PERLU_TINDAK_LANJUT",
	"SELESAI",
] as const;

export type DailyLogContextType = (typeof DAILY_LOG_CONTEXT_TYPES)[number];
export type DailyLogActivityType = (typeof DAILY_LOG_ACTIVITY_TYPES)[number];
export type DailyLogReviewStatus = (typeof DAILY_LOG_REVIEW_STATUSES)[number];

export const DAILY_LOG_CONTEXT_LABELS: Record<DailyLogContextType, string> = {
	GEDUNG: "Gedung",
	DEPARTEMEN: "Departemen",
	KEGIATAN: "Kegiatan",
};
export const DAILY_LOG_ACTIVITY_LABELS: Record<DailyLogActivityType, string> = {
	PENDAMPINGAN: "Pendampingan mahasiswa",
	KEGIATAN_GEDUNG: "Kegiatan gedung",
	KOORDINASI: "Rapat / koordinasi",
	KEJADIAN: "Masalah / kejadian penting",
	LAINNYA: "Lainnya",
};
export const DAILY_LOG_REVIEW_LABELS: Record<DailyLogReviewStatus, string> = {
	MENUNGGU: "Menunggu review",
	DITINJAU: "Sudah ditinjau",
	PERLU_TINDAK_LANJUT: "Perlu tindak lanjut",
	SELESAI: "Selesai",
};

// D6: reviewers move between the reviewed states; a report never goes back to
// "Menunggu" once someone has looked at it.
export const DAILY_LOG_REVIEW_TARGETS = [
	"DITINJAU",
	"PERLU_TINDAK_LANJUT",
	"SELESAI",
] as const;

export const DAILY_LOG_SUMMARY_MAX = 140;
export const DAILY_LOG_BODY_MAX = 4000;
export const DAILY_LOG_MAX_IMAGES = 4;
export const DAILY_LOG_IMAGE_TYPES = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;
export const DAILY_LOG_EXPORT_LIMIT = 2000;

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
			{ message: "DAILY_LOG_TEXT_INVALID" },
		);
}

const dateSchema = z.iso.date();

const contextSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("GEDUNG"), buildingId: z.uuid() }).strict(),
	z
		.object({
			type: z.literal("DEPARTEMEN"),
			departmentCode: z.string().min(2),
		})
		.strict(),
	z.object({ type: z.literal("KEGIATAN"), eventId: z.uuid() }).strict(),
]);

const contentSchema = {
	context: contextSchema,
	activityDate: dateSchema,
	activityType: z.enum(DAILY_LOG_ACTIVITY_TYPES),
	location: plainText(2, 120),
	summary: plainText(3, DAILY_LOG_SUMMARY_MAX),
	body: z.union([plainText(1, DAILY_LOG_BODY_MAX, true), z.literal("")]),
	isRestricted: z.boolean(),
	mediaIds: z
		.array(z.uuid())
		.max(DAILY_LOG_MAX_IMAGES)
		.refine((ids) => new Set(ids).size === ids.length, {
			message: "DAILY_LOG_MEDIA_DUPLICATE",
		}),
};

// FR-LOG-007: `submit: false` keeps the report as a private draft.
export const dailyLogCreateSchema = z
	.object({ ...contentSchema, submit: z.boolean() })
	.strict();

// FR-LOG-013/014: edit a draft (optionally submitting it) or correct a
// submitted report; corrections are recorded in the history.
export const dailyLogUpdateSchema = z
	.object({
		...contentSchema,
		logId: z.uuid(),
		expectedVersion: z.number().int().positive(),
		submit: z.boolean(),
	})
	.strict();

export const dailyLogIdSchema = z.object({ logId: z.uuid() }).strict();

export const dailyLogVersionedSchema = z
	.object({ logId: z.uuid(), expectedVersion: z.number().int().positive() })
	.strict();

export const DAILY_LOG_FEED_SCOPES = ["ALL", "MINE", "REVIEW"] as const;
export type DailyLogFeedScope = (typeof DAILY_LOG_FEED_SCOPES)[number];

export const dailyLogFilterSchema = {
	query: plainText(1, 120).optional(),
	contextType: z.enum(DAILY_LOG_CONTEXT_TYPES).optional(),
	buildingId: z.uuid().optional(),
	departmentCode: z.string().min(2).max(20).optional(),
	eventId: z.uuid().optional(),
	authorUserId: z.string().min(1).max(64).optional(),
	activityType: z.enum(DAILY_LOG_ACTIVITY_TYPES).optional(),
	reviewStatus: z.enum(DAILY_LOG_REVIEW_STATUSES).optional(),
	periodId: z.uuid().optional(),
	from: dateSchema.optional(),
	to: dateSchema.optional(),
};

export const dailyLogFeedSchema = z
	.object({
		scope: z.enum(DAILY_LOG_FEED_SCOPES).default("ALL"),
		...dailyLogFilterSchema,
		limit: z.number().int().min(1).max(30).default(10),
		offset: z.number().int().min(0).max(10_000).default(0),
	})
	.strict()
	.refine((value) => !value.from || !value.to || value.from <= value.to, {
		message: "DAILY_LOG_DATE_RANGE_INVALID",
	});

export const dailyLogSummarySchema = z
	.object({
		periodId: z.uuid().optional(),
		from: dateSchema.optional(),
		to: dateSchema.optional(),
	})
	.strict()
	.refine((value) => !value.from || !value.to || value.from <= value.to, {
		message: "DAILY_LOG_DATE_RANGE_INVALID",
	});

export const dailyLogExportSchema = z
	.object(dailyLogFilterSchema)
	.strict()
	.refine((value) => !value.from || !value.to || value.from <= value.to, {
		message: "DAILY_LOG_DATE_RANGE_INVALID",
	});

export const dailyLogReviewSchema = z
	.object({
		logId: z.uuid(),
		expectedVersion: z.number().int().positive(),
		reviewStatus: z.enum(DAILY_LOG_REVIEW_TARGETS),
	})
	.strict();

export const dailyLogNoteSchema = z
	.object({ logId: z.uuid(), body: plainText(1, 1000, true) })
	.strict();

export const dailyLogCandidateSchema = z
	.object({
		logId: z.uuid(),
		expectedVersion: z.number().int().positive(),
		candidate: z.boolean(),
	})
	.strict();

export const dailyLogUploadIntentSchema = z
	.object({ contentType: z.enum(DAILY_LOG_IMAGE_TYPES) })
	.strict();

export const dailyLogCompleteUploadSchema = z
	.object({ uploadIntentId: z.uuid() })
	.strict();
