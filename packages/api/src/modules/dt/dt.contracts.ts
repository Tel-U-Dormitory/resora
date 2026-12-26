import { z } from "zod";
import { jakartaDate } from "../../utils/date";
import { plainText } from "../../utils/plain-text";

/** HABIS tidak disimpan; selalu dihitung dari tanggal akhirnya. */
export type DtState = "CALON" | "AKTIF" | "HABIS" | "BERAKHIR" | "DITOLAK";

export function dtState(
	row: { status: string; endsOn: string | null; endedAt: Date | null },
	today = jakartaDate(),
): DtState {
	switch (row.status) {
		case "CANDIDATE":
			return "CALON";
		case "ACTIVE":
			return row.endsOn && row.endsOn < today ? "HABIS" : "AKTIF";
		case "REJECTED":
			return "DITOLAK";
		// Arsip tetap menampilkan keadaan terakhirnya.
		case "ARCHIVED":
			return row.endedAt ? "BERAKHIR" : "DITOLAK";
		default:
			return "BERAKHIR";
	}
}

const id = z.uuid();
const alasan = plainText(1, 500, true);
const gedung = z.string().min(1).max(20);
const program = plainText(0, 200);

export const dtAsasSchema = z.enum([
	"ADAPTIF",
	"SOSIAL",
	"AKADEMIK",
	"SPIRITUAL",
]);
export type DtAsas = z.output<typeof dtAsasSchema>;

/** Asas dan poin diisi berdua, atau dikosongkan berdua supaya tidak dihitung. */
export const setEventScoreSchema = z.union([
	z
		.object({
			eventId: id,
			asas: dtAsasSchema,
			poin: z.int().min(1).max(100),
		})
		.strict(),
	z.object({ eventId: id, asas: z.null(), poin: z.null() }).strict(),
]);
/** Tanpa triwulan berarti triwulan yang sedang berjalan. */
export const scoreQuarterSchema = z
	.object({ triwulan: z.int().min(1).max(4).optional() })
	.strict();
/** "SEMUA" menggabungkan keempat triwulan dalam satu masa jabatan SR. */
export const leaderboardSchema = z
	.object({
		triwulan: z
			.union([scoreQuarterSchema.shape.triwulan, z.literal("SEMUA")])
			.optional(),
		gedung: gedung.optional(),
	})
	.strict();

export const memberIdSchema = z.object({ id }).strict();
export const memberReasonSchema = z.object({ id, alasan }).strict();
export const saveCandidateSchema = z
	.object({
		id: id.optional(),
		nama: plainText(3, 120),
		nim: z.string().regex(/^\d{8,15}$/),
		email: z
			.string()
			.trim()
			.pipe(z.email().max(255))
			.transform((value) => value.toLowerCase()),
		gedung,
		program,
		periode: plainText(1, 100),
		mulai: z.iso.date(),
		akhir: z.iso.date(),
		catatan: plainText(0, 500, true),
	})
	.strict();
export const assignMemberSchema = z
	.object({ id, gedung, program, alasan })
	.strict();
export const extendMemberSchema = z
	.object({ id, akhir: z.iso.date(), alasan })
	.strict();
