import { z } from "zod";

const name = z.string().trim().min(1).max(150);
export const committeePositionCodeSchema = z
	.string()
	.trim()
	.regex(/^[A-Z0-9_]{2,32}$/, "COMMITTEE_POSITION_CODE_INVALID")
	.refine(
		(code) => code !== "SUPERADMIN" && code !== "KETUM",
		"COMMITTEE_POSITION_CODE_RESERVED",
	);

export const committeeEvaluationScopeSchema = z.enum([
	"ALL_COMMITTEE",
	"OWN_DIVISION",
	"PEER_DIVISION",
	"NONE",
]);

export const upsertPositionCatalogSchema = z
	.object({
		code: committeePositionCodeSchema,
		label: z.string().trim().min(1).max(80),
		evaluationScope: committeeEvaluationScopeSchema.default("PEER_DIVISION"),
		sortOrder: z.number().int().min(0).max(1000).default(100),
		isActive: z.boolean().default(true),
	})
	.strict();

export const togglePositionCatalogSchema = z
	.object({
		code: committeePositionCodeSchema,
		isActive: z.boolean(),
	})
	.strict();

export const committeeIdSchema = z.object({ committeeId: z.uuid() }).strict();
export const committeeEventCategorySchema = z.enum([
	"ANNUAL",
	"MONTHLY",
	"WEEKLY",
]);
/** Pedoman §8: null = follow the category default. */
const bonusSchema = z.number().finite().min(0).max(100).nullable();
export const committeeFieldsSchema = z
	.object({
		name,
		description: z.string().trim().max(2000).default(""),
	})
	.strict();
export const createCommitteeSchema = committeeFieldsSchema.extend({
	eventCategory: committeeEventCategorySchema.nullable().optional(),
	picBonus: bonusSchema.optional(),
});
export const updateCommitteeSchema = committeeFieldsSchema.extend({
	committeeId: z.uuid(),
});
export const listCommitteesSchema = z
	.object({
		search: z.string().trim().max(150).default(""),
		limit: z.number().int().min(1).max(50).default(20),
		offset: z.number().int().min(0).max(100000).default(0),
	})
	.strict();
export const divisionSchema = committeeIdSchema.extend({
	name,
	kadivBonus: bonusSchema.optional(),
});
export const divisionIdSchema = committeeIdSchema.extend({
	divisionId: z.uuid(),
});
export const updateDivisionSchema = divisionIdSchema.extend({ name });
export const updateCommitteeBonusSchema = committeeIdSchema.extend({
	eventCategory: committeeEventCategorySchema.nullable().optional(),
	mainEventId: z.uuid().nullable().optional(),
	picBonus: bonusSchema.optional(),
	divisions: z
		.array(z.object({ divisionId: z.uuid(), kadivBonus: bonusSchema }).strict())
		.max(100)
		.refine(
			(rows) => new Set(rows.map((row) => row.divisionId)).size === rows.length,
			"Duplicate division IDs",
		)
		.default([]),
});
export const memberIdSchema = committeeIdSchema.extend({
	userId: z.string().min(1).max(128),
});
export const memberSchema = memberIdSchema.extend({
	divisionId: z.uuid(),
	positionCode: committeePositionCodeSchema,
});
export const addMembersSchema = divisionIdSchema.extend({
	positionCode: committeePositionCodeSchema,
	userIds: z
		.array(memberIdSchema.shape.userId.refine((id) => id.trim().length > 0))
		.min(1)
		.max(30)
		.refine((ids) => new Set(ids).size === ids.length, "Duplicate user IDs"),
});
export const candidateSchema = committeeIdSchema.extend({
	search: z.string().trim().min(2).max(100),
});
