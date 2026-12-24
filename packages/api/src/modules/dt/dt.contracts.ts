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
