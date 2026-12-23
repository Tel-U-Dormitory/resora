import { z } from "zod";
import { plainText } from "../../utils/plain-text";

// Aspirasi anonim. Pengirimnya tidak pernah tersimpan: tidak ada kolom, relasi, atau
// riwayat yang menunjuk ke akunnya, dan waktu kirim dibulatkan menjadi tanggal.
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

export type AspirationCategory = (typeof ASPIRATION_CATEGORIES)[number];
export type AspirationStatus = (typeof ASPIRATION_STATUSES)[number];

export const ASPIRATION_CATEGORY_LABELS: Record<AspirationCategory, string> = {
	SARAN: "Saran",
	KRITIK: "Kritik",
	APRESIASI: "Apresiasi",
	KELUHAN: "Keluhan",
};

/** Langkah berikutnya tiap status; selama masih punya langkah, aspirasi boleh ditolak. */
export const ASPIRATION_NEXT_STATUS: Partial<
	Record<AspirationStatus, AspirationStatus>
> = {
	MASUK: "DITINJAU",
	DITINJAU: "DITINDAKLANJUTI",
	DITINDAKLANJUTI: "SELESAI",
};

export function canChangeAspirationStatus(
	from: AspirationStatus,
	to: AspirationStatus,
) {
	const next = ASPIRATION_NEXT_STATUS[from];
	return to === "DITOLAK" ? next !== undefined : next === to;
}

// Batas kirim per akun dan hari kalender Asia/Jakarta.
export const ASPIRATION_DAILY_LIMIT = 3;
export const ASPIRATION_MIN_INTERVAL_SECONDS = 60;

const note = plainText(0, 1000, true);
const reason = plainText(1, 1000, true);
const id = z.uuid();

export const submitAspirationSchema = z
	.object({
		jenis: z.enum(ASPIRATION_CATEGORIES),
		/** Kode gedung; `null` berarti seluruh asrama. */
		tujuan: z.string().min(1).max(20).nullable(),
		isi: plainText(10, 2000, true),
	})
	.strict();

export const aspirationIdSchema = z.object({ id }).strict();
export const aspirationStatusSchema = z
	.object({
		id,
		status: z.enum(ASPIRATION_STATUSES),
		catatan: note.optional(),
	})
	.strict()
	.refine((value) => value.status !== "DITOLAK" || Boolean(value.catatan));
export const aspirationNoteSchema = z.object({ id, catatan: note }).strict();
export const aspirationDraftSchema = z
	.object({ id, teks: plainText(10, 2000, true) })
	.strict();
export const aspirationWithdrawSchema = z
	.object({ id, alasan: reason })
	.strict();

// Bacaan situs publik: hanya teks yang sudah dimoderasi.
export const aspirationPublicListSchema = z
	.object({
		category: z.enum(ASPIRATION_CATEGORIES).optional(),
		limit: z.coerce.number().int().min(1).max(50).default(12),
		offset: z.coerce.number().int().min(0).max(10_000).default(0),
	})
	.strict();
