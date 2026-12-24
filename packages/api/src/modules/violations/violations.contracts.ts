import { z } from "zod";
import { jakartaDate } from "../../utils/date";
import { inlinePhotoSchema } from "../../utils/inline-photo.schema";
import { plainText } from "../../utils/plain-text";

// Kategori resmi untuk rekap dan pengawasan (keputusan PM 2026-12-02).
export const VIOLATION_TYPES = [
	"MEROKOK",
	"MABUK",
	"MENCURI",
	"PULANG_MALAM",
	"GADUH",
	"LAINNYA",
] as const;
export type ViolationType = (typeof VIOLATION_TYPES)[number];

/**
 * Identity key of a reported student: the same person typed with stray spaces or
 * full-width digits maps to one offender. Must stay equal to the migration backfill
 * (NFKC, whitespace removed, upper case).
 */
export function normalizeStudentNim(value: string) {
	return value.normalize("NFKC").replace(/\s+/gu, "").toUpperCase();
}

const reportFields = {
	jenis: z.enum(VIOLATION_TYPES),
	nim: z.string().regex(/^\d{8,15}$/),
	nama: plainText(3, 100),
	gedung: z.string().trim().min(1).max(20),
	tanggal: z.iso
		.date()
		.refine((value) => value <= jakartaDate(), "LAPORAN_TANGGAL"),
	kronologi: plainText(10, 2000, true),
};

export const createViolationSchema = z
	.object({ ...reportFields, ktm: inlinePhotoSchema.shape.url })
	.strict();

export const updateViolationSchema = z
	.object({
		...reportFields,
		id: z.uuid(),
		/** Kosong berarti foto lama tetap dipakai. */
		ktm: inlinePhotoSchema.shape.url.optional(),
		alasan: plainText(1, 300, true),
	})
	.strict();

export const violationIdSchema = z.object({ id: z.uuid() }).strict();
export const removeViolationSchema = z
	.object({ id: z.uuid(), alasan: plainText(1, 500, true) })
	.strict();
