import { z } from "zod";

export const listAccountsSchema = z
	.object({
		actor: z.enum(["SR", "DT", "DITMAWA"]).default("SR"),
		search: z.string().trim().max(100).default(""),
		departmentCode: z.string().trim().min(1).max(30).optional(),
		isActive: z.boolean().optional(),
		page: z.number().int().min(1).max(1000000).default(1),
		pageSize: z.number().int().min(1).max(50).default(20),
	})
	.strict();

export const createAccountSchema = z
	.object({
		name: z.string().trim().min(1).max(200),
		periodId: z.uuid().optional(),
		nim: z
			.string()
			.trim()
			.min(3)
			.max(30)
			.regex(/^[a-zA-Z0-9_.]+$/),
		email: z
			.string()
			.trim()
			.pipe(z.email())
			.transform((value) => value.toLowerCase()),
		departmentCode: z.string().trim().min(1).max(30),
		positionCode: z.string().trim().min(1).max(30),
		buildingCode: z.string().trim().min(1).max(30),
	})
	.strict();

/** Ditmawa adalah pemantau eksternal: tanpa departemen, jabatan, maupun periode. */
export const createDitmawaAccountSchema = createAccountSchema
	.pick({ name: true, email: true })
	.extend({ username: createAccountSchema.shape.nim })
	.strict();

export const accountIdSchema = z
	.object({ userId: z.string().min(1).max(200) })
	.strict();

export const updateAccountSchema = createAccountSchema
	.omit({ periodId: true })
	.extend({
		...accountIdSchema.shape,
		nim: createAccountSchema.shape.nim.optional(),
		// Departemen, jabatan, dan gedung hanya diperiksa pada akun yang memilikinya.
		departmentCode: z.string().max(30).nullish(),
		positionCode: z.string().max(30).nullish(),
		buildingCode: z.string().max(30).nullish(),
		// Data URL berarti foto baru, null menghapus, alamat lama berarti tidak berubah.
		foto: z.string().max(200_000).nullish(),
		isActive: z.boolean(),
		expectedUpdatedAt: z.iso.datetime(),
	})
	.strict();
export const archiveAccountSchema = z
	.object({
		...accountIdSchema.shape,
		expectedUpdatedAt: z.iso.datetime(),
	})
	.strict();
