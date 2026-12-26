// Server-only domain operations; writes share the caller transaction and resource authorization.

export {
	attendanceScoringModeSchema,
	type DeleteDraftInput,
	deleteDraftSchema,
	EVENT_ORGANIZATION_RULE_MESSAGE,
	EVENT_SCHEDULE_RULE_MESSAGE,
	type EventDetails,
	type EventListInput,
	eventDetailsShape,
	eventIdSchema,
	eventListSchema,
	eventMetadataSchema,
	eventOrganizationRule,
	eventScheduleRule,
	reasonSchema,
	rosterSchema,
	type SetScoringModeInput,
	setScoringModeSchema,
	visibilitySchema,
} from "./event.inputs";

export { isCancelledEvent, isDtScopedCriteria } from "./event.policy";
export type {
	EventEditAuditState,
	EventFact,
	InvitationFact,
	RosterCriteria,
} from "./event.types";
export {
	appendEventAudit,
	assignCommitteeMainEvent,
	changeAttendanceScoringMode,
	closePublishedEvent,
	createInternalDraft,
	deleteUnusedDraft,
	editPublishedMetadata,
	publishInternalDraft,
	recordDraftDeletion,
	replaceDraftDetails,
	setEventDtScore,
	setEventEvaluationCategory,
} from "./event-commands";
export { readEventOversight } from "./event-oversight";
export {
	closedEventsForScoring,
	countEventsByCommittee,
	eventHasDeletionReferences,
	eventHasDtParticipants,
	eventOrganizationHint,
	finishedCommitteeEvents,
	listCommitteeEvents,
	listDuePublishedEvents,
	listEvaluatableEvents,
	listEventIdsWithDtParticipants,
	listInvitedEvents,
	listInvitedEventsForUsers,
	listManagedEvents,
	listReminderInvitations,
	lockEventForCheckIn,
	lockEventForManagement,
	readEvent,
	readEventSummaries,
	readEvents,
} from "./event-queries";
export {
	addInvitationSnapshots,
	invitationForUser,
	invitationSnapshots,
	invitationSnapshotsForEvents,
	ownInvitedEventHistory,
	reportInvitationSnapshots,
	scoringInvitationSnapshots,
} from "./invitation-operations";
export {
	dtCandidateToRosterCandidate,
	resolveCommitteeRoster,
	resolveRoster,
} from "./roster";
