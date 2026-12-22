import { officialDepartments } from "@resora/db/organization";
import { z } from "zod";

// Validated inputs owned by Events. Transport composes them (for example with an
// Attendance session configuration) in `contracts/attendance.ts`.

const ids = z.array(z.string().min(1).max(128)).max(5000).default([]);
export const rosterSchema = z
	.object({
		allSr: z.boolean().default(false),
		departments: z
			.array(z.enum(officialDepartments.map((row) => row.code)))
			.max(8)
			.default([]),
		inti: z.boolean().default(false),
		kadep: z.boolean().default(false),
		individuals: ids,
		include: ids,
		exclude: ids,
		allDt: z.boolean().optional(),
	})
	.strict();

export const reasonSchema = z.string().trim().min(1).max(2000);
export const eventIdSchema = z.object({ eventId: z.uuid() }).strict();

/** Pedoman §10.3.6; NONE marks a meeting or briefing that is never scored. */
export const evaluationCategorySchema = z.enum([
	"ANNUAL",
	"MONTHLY",
	"WEEKLY",
	"NONE",
]);
export const eventDetailsShape = {
	title: z.string().trim().min(1).max(200),
	description: z.string().max(5000).default(""),
	startsAt: z.iso.datetime({ offset: true }),
	endsAt: z.iso.datetime({ offset: true }),
	rosterCriteria: rosterSchema,
	organizationContext: z.enum(["SR", "COMMITTEE"]).optional(),
	committeeId: z.uuid().nullable().optional(),
	/** Omitted = keep what is stored; null = not chosen yet. */
	evaluationCategory: evaluationCategorySchema.nullable().optional(),
};
const eventDetailsSchema = z.object(eventDetailsShape).strict();
export type EventDetails = z.output<typeof eventDetailsSchema>;

export const EVENT_ORGANIZATION_RULE_MESSAGE =
	"EVENT_ORGANIZATION_CRITERIA_INVALID";
/** Committee events invite by committee roster, never by SR-wide criteria. */
export function eventOrganizationRule(input: EventDetails) {
	return (input.organizationContext ?? "SR") === "SR"
		? input.committeeId == null
		: Boolean(input.committeeId) &&
				!input.rosterCriteria.allSr &&
				!input.rosterCriteria.inti &&
				!input.rosterCriteria.kadep &&
				input.rosterCriteria.departments.length === 0;
}
export const EVENT_SCHEDULE_RULE_MESSAGE = "Event end must follow start";
export function eventScheduleRule(
	input: Pick<EventDetails, "startsAt" | "endsAt">,
) {
	return new Date(input.endsAt) > new Date(input.startsAt);
}

export const eventMetadataSchema = eventIdSchema.extend({
	title: z.string().trim().min(1).max(200),
	description: z.string().max(5000),
});
export const attendanceScoringModeSchema = z.enum(["INCLUDED", "EXCLUDED"]);
export const activityClassificationSchema = z.enum([
	"REGULAR_EVENT",
	"RAPAT_ALL_PANITIA",
	"RAPAT_DEPARTEMEN",
	"SIDAK",
]);
export const setScoringModeSchema = eventIdSchema
	.extend({
		scoringMode: attendanceScoringModeSchema,
		activityClassification: activityClassificationSchema.optional(),
	})
	// Pedoman §7.1: rapat divisi/departemen is never counted.
	.refine(
		(value) =>
			value.activityClassification !== "RAPAT_DEPARTEMEN" ||
			value.scoringMode === "EXCLUDED",
		{ message: "RAPAT_DIVISI_NOT_SCORED" },
	);
export type SetScoringModeInput = z.infer<typeof setScoringModeSchema>;

export const visibilitySchema = z.enum(["VISIBLE", "HIDDEN", "ARCHIVED"]);
export const eventListSchema = z
	.object({
		visibility: z
			.union([visibilitySchema, z.literal("NON_ARCHIVED")])
			.default("NON_ARCHIVED"),
	})
	.strict()
	.default({ visibility: "NON_ARCHIVED" });
export type EventListInput = z.infer<typeof eventListSchema>;
export const eventVisibilitySchema = eventIdSchema.extend({
	action: z.enum(["HIDE", "UNHIDE", "ARCHIVE", "RESTORE"]),
	reason: reasonSchema,
});
export type VisibilityAction = z.infer<typeof eventVisibilitySchema>["action"];
export type EventVisibilityInput = z.infer<typeof eventVisibilitySchema>;
export const deleteDraftSchema = eventIdSchema.extend({ reason: reasonSchema });
export type DeleteDraftInput = z.infer<typeof deleteDraftSchema>;

export const administrativeHistorySchema = z
	.object({
		limit: z.number().int().min(1).max(50).default(20),
		offset: z.number().int().min(0).max(1_000_000).default(0),
	})
	.strict();
export const eventAuditHistorySchema = administrativeHistorySchema.extend({
	eventId: z.uuid(),
});
