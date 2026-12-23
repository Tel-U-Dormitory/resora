import { z } from "zod";
import { inlinePhotoSchema } from "../../utils/inline-photo.schema";
import { plainText } from "../../utils/plain-text";

export const SCAN_METHODS = ["QR", "KODE", "EMAIL"] as const;
export type AttendanceMethod = (typeof SCAN_METHODS)[number] | "MANUAL";
export type RegistrationStatus = "BUKA" | "PENUH" | "NANTI" | "TUTUP" | "BATAL";

const id = z.uuid();
const alasan = plainText(1, 500, true);
const token = z.string().regex(/^[\w-]{8,64}$/);
/** Tanda acak buatan browser peserta. */
const perangkat = z.string().min(8).max(100);

const participantFields = {
	nama: plainText(3, 100),
	nim: plainText(4, 30),
	email: z.string().trim().pipe(z.email().max(255)),
	wa: plainText(0, 20),
};

export const guestIdSchema = z.object({ id }).strict();
export const guestReasonSchema = z.object({ id, alasan }).strict();
export const publicEventSchema = z
	.object({ token, perangkat: perangkat.nullish() })
	.strict();
export const registerGuestSchema = z
	.object({ token, perangkat, ...participantFields })
	.strict();
export const addGuestSchema = z
	.object({ id, hadir: z.boolean(), ...participantFields })
	.strict();
export type GuestInput = Pick<
	z.infer<typeof registerGuestSchema>,
	keyof typeof participantFields
>;

export const saveGuestEventSchema = z
	.object({
		id: id.optional(),
		judul: plainText(5, 100),
		keterangan: plainText(0, 1000, true),
		lokasi: plainText(1, 100),
		poster: z.array(inlinePhotoSchema).max(1),
		mulai: z.iso.datetime(),
		selesai: z.iso.datetime(),
		buka: z.iso.datetime(),
		tutup: z.iso.datetime(),
		kuota: z.number().int().min(1).max(9999).nullable(),
	})
	.strict()
	.refine((input) => input.mulai < input.selesai, "ACARA_WAKTU")
	.refine((input) => input.buka < input.tutup, "PENDAFTARAN_WAKTU");

export const setRegistrationSchema = z
	.object({ id, aktif: z.boolean() })
	.strict();
export const scanGuestSchema = z
	.object({
		acaraId: id,
		isi: z.string().trim().min(1).max(500),
		cara: z.enum(SCAN_METHODS),
	})
	.strict();
export const correctAttendanceSchema = z
	.object({ id, hadir: z.boolean(), alasan })
	.strict();
