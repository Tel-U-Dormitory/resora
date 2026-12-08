import { z } from "zod";

const id = z.uuid().transform((value) => value.toLowerCase());

const windowFields = z.object({
	name: z.string().trim().min(1).max(120),
	startsAt: z.iso.datetime({ offset: true }),
	endsAt: z.iso.datetime({ offset: true }),
});

function validWindow(window: z.infer<typeof windowFields>) {
	return Date.parse(window.startsAt) < Date.parse(window.endsAt);
}

const windowError = {
	path: ["endsAt"],
	message: "Waktu selesai harus setelah waktu mulai.",
};

export const createPeriodInput = windowFields
	.extend({
		buildingIds: z
			.array(id)
			.nonempty()
			.refine(
				(ids) => new Set(ids).size === ids.length,
				"Gedung yang sama hanya dapat dipilih satu kali.",
			),
	})
	.strict()
	.refine(validWindow, windowError);

export const updatePeriodInput = windowFields
	.extend({ periodId: id, version: z.number().int().positive() })
	.strict()
	.refine(validWindow, windowError);

export const periodTargetsInput = z
	.object({ periodId: id, buildingId: id })
	.strict();

export const inspectionCriteria = {
	bathroom: "Kondisi kebersihan toilet",
	room: "Kondisi kebersihan kamar tidur",
	odor: "Aroma ruangan",
} as const;

export const cleanDormMediaSections = ["BATHROOM", "BEDROOM", "ODOR"] as const;
export type CleanDormMediaSection = (typeof cleanDormMediaSections)[number];

export const cleanDormImageTypes = [
	"image/jpeg",
	"image/png",
	"image/webp",
] as const;
export const cleanDormVideoTypes = [
	"video/mp4",
	"video/webm",
	"video/quicktime",
] as const;
export const cleanDormMediaTypes = [
	...cleanDormImageTypes,
	...cleanDormVideoTypes,
] as const;
export type CleanDormMediaContentType = (typeof cleanDormMediaTypes)[number];

export const cleanDormMaxMediaBytes = 10 * 1024 * 1024;
export const cleanDormMaxMediaPerSection = 2;
export const inspectionDescriptionLimit = 2000;

const rating = z.number().int().min(1).max(5).nullable();
const inspectionRatings = z
	.object({
		bathroom: rating,
		room: rating,
		odor: rating,
	})
	.strict();

export type InspectionRatings = z.infer<typeof inspectionRatings>;

const optionalDescription = z
	.string()
	.trim()
	.max(inspectionDescriptionLimit)
	.nullable()
	.optional();

const inspectionDescriptions = z
	.object({
		bathroom: optionalDescription,
		room: optionalDescription,
		odor: optionalDescription,
	})
	.strict();

export type InspectionDescriptions = {
	bathroom: string | null;
	room: string | null;
	odor: string | null;
};

const sectionMediaIds = z
	.array(id)
	.max(cleanDormMaxMediaPerSection)
	.refine(
		(ids) => new Set(ids).size === ids.length,
		"Media duplikat pada kategori yang sama.",
	);

const inspectionMedia = z
	.object({
		bathroom: sectionMediaIds,
		bedroom: sectionMediaIds,
		odor: sectionMediaIds,
	})
	.strict();

export const inspectionTargetInput = z
	.object({ periodId: id, roomId: id })
	.strict();

export const cleanDormUploadIntentInput = z
	.object({
		contentType: z.enum(cleanDormMediaTypes),
	})
	.strict();

export const cleanDormCompleteUploadInput = z
	.object({
		uploadIntentId: id,
	})
	.strict();

export const saveInspectionDraftInput = inspectionTargetInput
	.extend({
		version: z.number().int().positive().nullable(),
		ratings: inspectionRatings,
		descriptions: inspectionDescriptions,
		hasResidentConflict: z.boolean().nullable(),
		conflictDescription: optionalDescription,
		media: inspectionMedia,
	})
	.strict()
	.refine((value) => {
		const allIds = [
			...value.media.bathroom,
			...value.media.bedroom,
			...value.media.odor,
		];
		return new Set(allIds).size === allIds.length;
	}, "Media yang sama tidak dapat dipakai di lebih dari satu kategori.");

export const finalizeInspectionInput = inspectionTargetInput
	.extend({
		version: z.number().int().positive(),
	})
	.strict();

export const createRoomInput = z
	.object({
		floorId: id,
		label: z.string().trim().min(1).max(40),
	})
	.strict();

export const updateRoomInput = z
	.object({
		roomId: id,
		label: z.string().trim().min(1).max(40).optional(),
		isActive: z.boolean().optional(),
		inactiveReason: z.string().trim().min(1).max(120).nullable().optional(),
	})
	.strict()
	.refine((v) => v.label !== undefined || v.isActive !== undefined, {
		message: "Perubahan kamar diperlukan.",
	});
