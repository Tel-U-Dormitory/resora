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
