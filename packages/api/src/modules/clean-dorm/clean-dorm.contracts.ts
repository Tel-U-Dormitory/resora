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
	bathroom: "Kebersihan kamar mandi",
	room: "Kebersihan ruangan",
	mattress: "Kebersihan kasur",
	odor: "Aroma ruangan",
} as const;

export const inspectionDescriptionLimit = 2000;
const rating = z.number().int().min(1).max(5).nullable();
const inspectionRatings = z
	.object({
		bathroom: rating,
		room: rating,
		mattress: rating,
		odor: rating,
	})
	.strict();

export type InspectionRatings = z.infer<typeof inspectionRatings>;

export const inspectionTargetInput = z
	.object({ periodId: id, roomId: id })
	.strict();
export const saveInspectionDraftInput = inspectionTargetInput
	.extend({
		version: z.number().int().positive().nullable(),
		ratings: inspectionRatings,
		description: z
			.string()
			.trim()
			.max(inspectionDescriptionLimit)
			.nullable()
			.optional(),
	})
	.strict();

export const finalizeInspectionInput = inspectionTargetInput
	.extend({
		version: z.number().int().positive(),
	})
	.strict();
