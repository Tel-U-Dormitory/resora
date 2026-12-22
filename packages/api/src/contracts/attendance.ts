import { z } from "zod";
import { sessionConfigSchema } from "../modules/attendance/attendance.public";
import {
	EVENT_ORGANIZATION_RULE_MESSAGE,
	EVENT_SCHEDULE_RULE_MESSAGE,
	eventDetailsShape,
	eventIdSchema,
	eventMetadataSchema,
	eventOrganizationRule,
	eventScheduleRule,
	reasonSchema,
} from "../modules/events/events.public";

// Transport composition for the legacy `attendance.*` routes (ADR 0006). Each
// owner keeps its own inputs (`events/event.inputs.ts`, `attendance/attendance.inputs.ts`);
// this file only composes the cross-owner shapes and re-exports for the router.

export {
	adjustmentHistorySchema,
	attendanceExcuseKindSchema,
	auditHistorySchema,
	type CheckInInput,
	checkInSchema,
	correctPointsSchema,
	excuseCompleteUploadSchema,
	excuseDetailSchema,
	excuseUploadIntentSchema,
	exportCsvSchema,
	listEventExcusesSchema,
	manualCorrectSchema,
	manualInsertSchema,
	ownHistorySchema,
	pointsRecapSchema,
	reviewExcuseRequestSchema,
	sessionConfigSchema,
	submitExcuseRequestSchema,
} from "../modules/attendance/attendance.public";
export {
	administrativeHistorySchema,
	attendanceScoringModeSchema,
	type DeleteDraftInput,
	deleteDraftSchema,
	type EventListInput,
	type EventVisibilityInput,
	eventAuditHistorySchema,
	eventIdSchema,
	eventListSchema,
	eventMetadataSchema,
	eventVisibilitySchema,
	rosterSchema,
	type SetScoringModeInput,
	setScoringModeSchema,
	type VisibilityAction,
	visibilitySchema,
} from "../modules/events/events.public";

/** An internal event draft always carries exactly one Attendance session configuration. */
export const eventDraftSchema = z
	.object({ ...eventDetailsShape, session: sessionConfigSchema })
	.strict()
	.refine(eventOrganizationRule, { message: EVENT_ORGANIZATION_RULE_MESSAGE })
	.refine(eventScheduleRule, { message: EVENT_SCHEDULE_RULE_MESSAGE });
export type EventDraft = z.infer<typeof eventDraftSchema>;

export const advancedEventEditSchema = z.discriminatedUnion("mode", [
	eventIdSchema.extend({
		mode: z.literal("FULL"),
		reason: reasonSchema,
		draft: eventDraftSchema,
	}),
	eventMetadataSchema.extend({
		mode: z.literal("LIMITED"),
		reason: reasonSchema,
		endsAt: z.iso.datetime({ offset: true }).optional(),
	}),
]);
export type AdvancedEventEdit = z.infer<typeof advancedEventEditSchema>;
