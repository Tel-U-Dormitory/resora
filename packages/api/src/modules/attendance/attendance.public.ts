// Trusted server lifecycle operations. Caller holds Event locks before Session
// locks and revalidates live Identity before writes; reuse the SAME transaction.

export {
	auditHistorySchema,
	type CheckInInput,
	checkInSchema,
	exportCsvSchema,
	manualCorrectSchema,
	manualInsertSchema,
	ownHistorySchema,
	pointsRecapSchema,
	type SessionConfig,
	sessionConfigSchema,
} from "./attendance.inputs";
export { readAttendanceAggregate } from "./attendance-oversight";
export { checkIn } from "./check-in/check-in";
export {
	extractSessionIdFromToken,
	type QrChannel,
	signChallenge,
	verifySessionChallenge,
} from "./check-in/qr";
export { manualCorrect, manualInsert } from "./manual-attendance";
export {
	exportPointsCsv,
	ownAttendanceDashboardSummary,
	pointsPeriods,
	pointsRecap,
	readPeriodAttendancePoints,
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
	lockInternalSession,
	readInternalSession,
	recordExistsForSession,
	sessionHasDeletionReferences,
} from "./sessions/session-queries";
