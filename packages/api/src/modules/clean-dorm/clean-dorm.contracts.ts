import { z } from "zod";
import { inlinePhotoSchema } from "../../utils/inline-photo.schema";
import { plainText } from "../../utils/plain-text";

/** Alamat kamar di layar: kode gedung lalu ID kamarnya. */
export const roomAddress = (buildingCode: string, roomId: string) =>
	`${buildingCode}-${roomId}`;

const roomAddressSchema = z
	.string()
	.max(60)
	.transform((value) => value.slice(value.indexOf("-") + 1))
	.pipe(z.uuid());

const buildingCode = z.string().min(1).max(20);
/** Nol berarti belum dinilai. */
const rating = z.number().int().min(0).max(5);
const photos = z.array(inlinePhotoSchema).max(2);

export const viewRoomsSchema = z
	.object({
		gedung: buildingCode.nullish(),
		periodeId: z.uuid().nullish(),
	})
	.strict();

export const draftReportSchema = z
	.object({
		periodeId: z.uuid(),
		kamarId: roomAddressSchema,
		toilet: rating,
		tidur: rating,
		aroma: rating,
		catatan: plainText(0, 500, true),
		konflik: z.boolean(),
		penjelasan: plainText(0, 500, true),
		fotoToilet: photos,
		fotoTidur: photos,
	})
	.strict();

export const finalReportSchema = draftReportSchema.refine(
	(report) =>
		report.toilet > 0 &&
		report.tidur > 0 &&
		report.aroma > 0 &&
		report.fotoToilet.length > 0 &&
		report.fotoTidur.length > 0 &&
		(!report.konflik || report.penjelasan.length > 0),
	"KAMAR_BELUM_LENGKAP",
);
export type RoomReport = z.infer<typeof draftReportSchema>;

export const saveRoomSchema = z
	.object({
		id: roomAddressSchema.optional(),
		nomor: plainText(1, 20),
		lantai: z.number().int().min(1).max(99),
	})
	.strict();

export const setRoomActiveSchema = z
	.object({
		id: roomAddressSchema,
		aktif: z.boolean(),
		alasan: plainText(0, 500, true).nullish(),
	})
	.strict()
	.refine((input) => input.aktif || Boolean(input.alasan), "ALASAN_WAJIB");

export const savePeriodSchema = z
	.object({
		id: z.uuid().optional(),
		nama: plainText(1, 100),
		mulai: z.iso.date(),
		selesai: z.iso.date(),
		gedung: z.array(buildingCode).min(1).max(50),
	})
	.strict()
	.refine((input) => input.mulai <= input.selesai, "INVALID_PERIOD_DATES");
