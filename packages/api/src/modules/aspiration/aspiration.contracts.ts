import { z } from "zod";

// PX-02 Aspirasi Anonim — FR-ASP-001..021 (tab PX-02 FR Modul Sistem, 30 Nov 2026).
// Categories (FR-ASP-002) and the follow-up status list (FR-ASP-010) follow the
// FR proposal; DITOLAK covers spam/privacy rejection (FR-ASP-009).
export const ASPIRATION_CATEGORIES = [
	"SARAN",
	"KRITIK",
	"APRESIASI",
	"KELUHAN",
] as const;
export const ASPIRATION_STATUSES = [
	"MASUK",
	"DITINJAU",
	"DITINDAKLANJUTI",
	"SELESAI",
	"DITOLAK",
] as const;
export const ASPIRATION_PUBLICATION_STATUSES = [
	"NONE",
	"CANDIDATE",
	"PUBLISHED",
	"WITHDRAWN",
] as const;
export const ASPIRATION_REJECTION_REASONS = [
	"SPAM",
	"MENYERANG_PRIVASI",
	"TIDAK_RELEVAN",
] as const;

export type AspirationCategory = (typeof ASPIRATION_CATEGORIES)[number];
export type AspirationStatus = (typeof ASPIRATION_STATUSES)[number];
export type AspirationPublicationStatus =
	(typeof ASPIRATION_PUBLICATION_STATUSES)[number];
export type AspirationRejectionReason =
	(typeof ASPIRATION_REJECTION_REASONS)[number];

export const ASPIRATION_CATEGORY_LABELS: Record<AspirationCategory, string> = {
	SARAN: "Saran",
	KRITIK: "Kritik",
	APRESIASI: "Apresiasi",
	KELUHAN: "Keluhan",
};
export const ASPIRATION_STATUS_LABELS: Record<AspirationStatus, string> = {
	MASUK: "Masuk",
	DITINJAU: "Ditinjau",
	DITINDAKLANJUTI: "Ditindaklanjuti",
	SELESAI: "Selesai",
	DITOLAK: "Ditolak",
};
export const ASPIRATION_PUBLICATION_LABELS: Record<
	AspirationPublicationStatus,
	string
> = {
	NONE: "Tidak diajukan",
	CANDIDATE: "Calon publikasi",
	PUBLISHED: "Terbit di website",
	WITHDRAWN: "Ditarik dari website",
};
export const ASPIRATION_REJECTION_LABELS: Record<
	AspirationRejectionReason,
	string
> = {
	SPAM: "Spam atau berulang",
	MENYERANG_PRIVASI: "Menyerang pribadi / melanggar privasi",
	TIDAK_RELEVAN: "Tidak relevan dengan asrama",
};

// Allowed follow-up transitions. Rejection is reversible (back to review) so a
// moderator can correct a mistaken spam decision.
export const ASPIRATION_TRANSITIONS: Record<
	AspirationStatus,
	readonly AspirationStatus[]
> = {
	MASUK: ["DITINJAU", "DITOLAK"],
	DITINJAU: ["DITINDAKLANJUTI", "SELESAI", "DITOLAK"],
	DITINDAKLANJUTI: ["SELESAI", "DITINJAU"],
	SELESAI: ["DITINDAKLANJUTI"],
	DITOLAK: ["DITINJAU"],
};

// Anti-spam limits (FR-ASP-019), per account and Asia/Jakarta calendar day.
export const ASPIRATION_DAILY_LIMIT = 3;
export const ASPIRATION_MIN_INTERVAL_SECONDS = 60;
export const ASPIRATION_BODY_MIN = 10;
export const ASPIRATION_BODY_MAX = 2000;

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
			{ message: "ASPIRATION_TEXT_INVALID" },
		);
}

const categorySchema = z.enum(ASPIRATION_CATEGORIES);
const statusSchema = z.enum(ASPIRATION_STATUSES);
const dateSchema = z.iso.date();

export const aspirationSubmitSchema = z
	.object({
		category: categorySchema,
		body: plainText(ASPIRATION_BODY_MIN, ASPIRATION_BODY_MAX, true),
		targetBuildingId: z.uuid().nullable(),
		// FR-ASP-021: the policy must be shown and acknowledged before sending.
		acknowledgedPolicy: z.literal(true),
	})
	.strict();

export const aspirationIdSchema = z.object({ aspirationId: z.uuid() }).strict();

export const aspirationListSchema = z
	.object({
		query: plainText(1, 160).optional(),
		category: categorySchema.optional(),
		status: statusSchema.optional(),
		targetBuildingId: z.union([z.uuid(), z.literal("GENERAL")]).optional(),
		publicationStatus: z.enum(ASPIRATION_PUBLICATION_STATUSES).optional(),
		sensitive: z.boolean().optional(),
		from: dateSchema.optional(),
		to: dateSchema.optional(),
		limit: z.number().int().min(1).max(50).default(20),
		offset: z.number().int().min(0).max(10_000).default(0),
	})
	.strict()
	.refine((value) => !value.from || !value.to || value.from <= value.to, {
		message: "ASPIRATION_DATE_RANGE_INVALID",
	});

const versioned = {
	aspirationId: z.uuid(),
	expectedVersion: z.number().int().positive(),
};

export const aspirationStatusSchema = z
	.object({
		...versioned,
		status: statusSchema,
		rejectionReason: z.enum(ASPIRATION_REJECTION_REASONS).optional(),
	})
	.strict()
	.refine(
		(value) => (value.status === "DITOLAK") === Boolean(value.rejectionReason),
		{ message: "ASPIRATION_REJECTION_REASON_REQUIRED" },
	);

export const aspirationSensitivitySchema = z
	.object({
		...versioned,
		isSensitive: z.boolean(),
		note: plainText(1, 300).nullable(),
	})
	.strict();

export const aspirationNoteSchema = z
	.object({
		aspirationId: z.uuid(),
		body: plainText(1, 1000, true),
	})
	.strict();

export const aspirationPublicDraftSchema = z
	.object({
		...versioned,
		publicTitle: plainText(3, 120).nullable(),
		publicBody: plainText(ASPIRATION_BODY_MIN, ASPIRATION_BODY_MAX, true),
	})
	.strict();

export const aspirationTransitionSchema = z.object(versioned).strict();

export const aspirationWithdrawSchema = z
	.object({ ...versioned, reason: plainText(3, 300) })
	.strict();

// Public website read (FR-ASP-016): only moderated public text is exposed.
export const aspirationPublicListSchema = z
	.object({
		category: categorySchema.optional(),
		limit: z.coerce.number().int().min(1).max(50).default(12),
		offset: z.coerce.number().int().min(0).max(10_000).default(0),
	})
	.strict();
