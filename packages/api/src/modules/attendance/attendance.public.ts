// Trusted server lifecycle operations. Caller holds Event locks before Session
// locks and revalidates live Identity before writes; reuse the SAME transaction.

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
	type SessionConfig,
	sessionConfigSchema,
	submitExcuseRequestSchema,
} from "./attendance.inputs";
export type { AssertDateUnlocked } from "./attendance-adjustments";
export {
	completeExcuseUpload,
	createExcuseUploadIntent,
	type EventExcuseSummary,
	excuseDetail,
	listEventExcuseRequests,
	listMyExcuseRequests,
	readEventExcuseSummaries,
	reviewExcuseRequest,
	submitExcuseRequest,
} from "./attendance-excuse.service";
export {
	countAttendanceByEvent,
	readAttendanceAggregate,
	readLatestExcuseDecision,
} from "./attendance-oversight";
export { checkIn } from "./check-in/check-in";
export {
	codeWindow,
	codeWindowEndsAt,
	extractSessionIdFromToken,
	type QrChannel,
	resolveSessionCode,
	sessionCode,
	signChallenge,
	verifySessionChallenge,
} from "./check-in/qr";
export {
	manualCorrect,
	manualExcuse,
	manualInsert,
} from "./manual-attendance";
export { adjustmentHistory, correctPoints } from "./points-correction";
export { DEFAULT_SIDAK_MAXIMUM } from "./points-policy";
export {
	exportPointsCsv,
	ownAttendanceDashboardSummary,
	pointsPeriods,
	pointsRecap,
	readPeriodAttendancePoints,
	type SidakMaximum,
} from "./points-recap";
export {
	auditHistory,
	exportCsv,
	ownHistory,
	readAttendanceRecordsForUsers,
	recap,
} from "./reporting";
export type { SessionFact } from "./session.types";
export {
	activateInternalSession,
	closeInternalSession,
	configureInternalSession,
	configureSession,
	createInternalSession,
	deleteUnusedSession,
	invalidateSessionChallenges,
	issueSessionChallenge,
	retireSessionChallenge,
	revokeSessionChallenge,
} from "./sessions/session-commands";
export {
	currentChallenge,
	filterOpenSessionEventIds,
	lockInternalSession,
	readInternalSession,
	recordExistsForSession,
	sessionHasDeletionReferences,
} from "./sessions/session-queries";
