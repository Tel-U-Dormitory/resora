import { z } from "zod";
import { sessionConfigSchema } from "../modules/attendance/attendance.public";
import {
	EVENT_ORGANIZATION_RULE_MESSAGE,
	EVENT_SCHEDULE_RULE_MESSAGE,
	eventDetailsShape,
	eventOrganizationRule,
	eventScheduleRule,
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
	attendanceScoringModeSchema,
	type DeleteDraftInput,
	deleteDraftSchema,
	type EventListInput,
	eventIdSchema,
	eventListSchema,
	eventMetadataSchema,
	rosterSchema,
	type SetScoringModeInput,
	setScoringModeSchema,
	visibilitySchema,
} from "../modules/events/events.public";

/** An internal event draft always carries exactly one Attendance session configuration. */
export const eventDraftSchema = z
	.object({ ...eventDetailsShape, session: sessionConfigSchema })
	.strict()
	.refine(eventOrganizationRule, { message: EVENT_ORGANIZATION_RULE_MESSAGE })
	.refine(eventScheduleRule, { message: EVENT_SCHEDULE_RULE_MESSAGE });
export type EventDraft = z.infer<typeof eventDraftSchema>;
