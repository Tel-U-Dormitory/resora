import { z } from "zod";

export const registrationConfigSchema = z.strictObject({
	enabled: z.boolean(),
	window: z
		.strictObject({
			opensAt: z.iso.datetime({ offset: true }),
			closesAt: z.iso.datetime({ offset: true }),
		})
		.refine((window) => new Date(window.opensAt) < new Date(window.closesAt), {
			message: "Registration closing time must follow opening time",
		})
		.nullable(),
	capacity: z.number().int().positive().max(2_147_483_647).nullable(),
});

export type RegistrationConfig = z.infer<typeof registrationConfigSchema>;
