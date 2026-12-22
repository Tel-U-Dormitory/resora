// Server-only domain operations; writes share the caller transaction and resource authorization.

export {
	administrativeHistorySchema,
	attendanceScoringModeSchema,
	type DeleteDraftInput,
	deleteDraftSchema,
	EVENT_ORGANIZATION_RULE_MESSAGE,
	EVENT_SCHEDULE_RULE_MESSAGE,
	type EventDetails,
	type EventListInput,
	type EventVisibilityInput,
	eventAuditHistorySchema,
	eventDetailsShape,
	eventIdSchema,
	eventListSchema,
	eventMetadataSchema,
	eventOrganizationRule,
	eventScheduleRule,
	eventVisibilitySchema,
	reasonSchema,
	rosterSchema,
	type SetScoringModeInput,
	setScoringModeSchema,
	type VisibilityAction,
	visibilitySchema,
} from "./event.inputs";

export {
	isCancelledEvent,
	isDtScopedCriteria,
	sameRoster,
	visibilityActions,
} from "./event.policy";
export type {
	EventEditAuditState,
	EventFact,
	InvitationFact,
	RosterCriteria,
} from "./event.types";
export { deletedDraftHistory, eventAuditHistory } from "./event-audit";
export {
	amendPublishedConfiguration,
	amendPublishedDetails,
	appendEventAudit,
	assignCommitteeMainEvent,
	changeAttendanceScoringMode,
	changeVisibility,
	closePublishedEvent,
	createInternalDraft,
	deleteUnusedDraft,
	editPublishedMetadata,
	publishInternalDraft,
	recordDraftDeletion,
	replaceDraftDetails,
	setEventEvaluationCategory,
} from "./event-commands";
export {
	type OversightEventInput,
	readEventOversight,
} from "./event-oversight";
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
	lockEventForCheckIn,
	lockEventForManagement,
	readEvent,
	readEventSummaries,
	readEvents,
} from "./event-queries";
export {
	addInvitationSnapshots,
	invitationForUser,
	invitationIds,
	invitationSnapshots,
	invitationSnapshotsForEvents,
	ownInvitedEventHistory,
	removeInvitationsBeforeAttendance,
	reportInvitationSnapshots,
	scoringInvitationSnapshots,
} from "./invitation-operations";
export {
	dtCandidateToRosterCandidate,
	resolveCommitteeRoster,
	resolveRoster,
} from "./roster";
