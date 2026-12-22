import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	attendanceExcuseRequests,
	attendanceRecords,
	attendanceSessions,
} from "@resora/db/schema/attendance";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import {
	closedEventsForScoring,
	scoringInvitationSnapshots,
} from "../events/events.public";
import {
	canAccessPersonalSr,
	canReadAttendancePoints,
	readOperationalIdentity,
	readScoringPeriods,
	readSrPeriod,
	readSrPeriodRoster,
} from "../identity/identity.public";
import { pointsRecapSchema } from "./attendance.inputs";
import { readPointCorrections } from "./attendance-adjustments";
import type { ApprovedExcuseRow } from "./attendance-excuse.service";
import { pointsCsv } from "./points-csv";
import {
	attendancePoints,
	DEFAULT_SIDAK_MAXIMUM,
	eventMaximumPoints,
	isAttendanceScoredActivity,
	type PointsRecord,
	type PointsSession,
} from "./points-policy";

type ScoringEvent = Awaited<ReturnType<typeof closedEventsForScoring>>[number];
type Snapshot = Awaited<ReturnType<typeof scoringInvitationSnapshots>>[number];
type SessionAttendance = {
	eventId: string;
	session: PointsSession;
	record: (PointsRecord & { userId: string }) | null;
};
type Cell = {
	eventId: string;
	snapshot: Omit<Snapshot, "eventId" | "userId"> | null;
	attendanceStatus:
		| "EARLY"
		| "ON_TIME"
		| "LATE"
		| "ABSENT"
		| "EXCUSED_5K"
		| "EXCUSED_NON_5K"
		| "NOT_INVITED"
		| "UNKNOWN";
	scoringStatus: "SCORED" | "UNCLASSIFIED" | "UNSCORABLE" | "NOT_INVITED";
	points: number | null;
	maximumPoints: number | null;
	/** Points set by HCO instead of the rule (Pedoman §7.5). */
	isCorrected: boolean;
};

/** Sidak maximum for an event, resolved by its start time. */
export type SidakMaximum = (startsAt: Date) => number;
/**
 * Loads the configured Sidak maximum. Evaluation owns that setting, so callers
 * inject the reader instead of Attendance reading `evaluation_*` tables.
 */
export type LoadSidakMaximum = (
	tx: Database | DatabaseTransaction,
	srPeriodId: string,
) => Promise<SidakMaximum>;

// Pure matrix construction; indexes avoid per-cell searches or database queries.
export function aggregateAttendancePoints(
	sourceEvents: ScoringEvent[],
	roster: Awaited<ReturnType<typeof readSrPeriodRoster>>,
	invitations: Snapshot[],
	attendance: SessionAttendance[],
	approvedExcuses: readonly ApprovedExcuseRow[] = [],
	sidakMaximum: SidakMaximum = () => DEFAULT_SIDAK_MAXIMUM,
	/** Corrected points keyed by `eventId:userId`. */
	corrections: ReadonlyMap<string, number> = new Map(),
) {
	const maximumFor = (event: ScoringEvent) =>
		eventMaximumPoints(event, sidakMaximum(event.startsAt));
	const events = sourceEvents.filter(
		(event) =>
			isAttendanceScoredActivity(event) &&
			(event.scoringMode === "INCLUDED" || event.scoringMode === null),
	);
	const sessions = new Map(attendance.map((row) => [row.eventId, row.session]));
	const records = new Map<string, Map<string, PointsRecord>>();
	for (const row of attendance) {
		if (!row.record) continue;
		if (!records.has(row.eventId)) records.set(row.eventId, new Map());
		records.get(row.eventId)?.set(row.record.userId, row.record);
	}
	const excuseByEventUser = new Map<string, ApprovedExcuseRow["excuseKind"]>();
	for (const row of approvedExcuses) {
		excuseByEventUser.set(`${row.eventId}:${row.userId}`, row.excuseKind);
	}
	const snapshots = new Map<string, Map<string, Snapshot>>();
	for (const invitation of invitations) {
		if (!snapshots.has(invitation.eventId))
			snapshots.set(invitation.eventId, new Map());
		snapshots.get(invitation.eventId)?.set(invitation.userId, invitation);
	}
	const metadata = events.map((event) => {
		const { rosterCriteria: _criteria, closedAt: _closed, ...metadata } = event;
		return {
			...metadata,
			maximumPoints:
				event.scoringMode === "INCLUDED" ? maximumFor(event) : null,
		};
	});
	return {
		events: metadata,
		participants: roster.map((person) => {
			let attendedCount = 0;
			let absentCount = 0;
			let eventCount = 0;
			let totalThousandths = 0;
			let maximumPossiblePoints = 0;
			let unclassifiedCount = 0;
			let scoringStatus: "COMPLETE" | "PARTIAL" = "COMPLETE";
			const cells: Cell[] = events.map((event) => {
				const invitation = snapshots.get(event.eventId)?.get(person.userId);
				if (!invitation)
					return {
						eventId: event.eventId,
						snapshot: null,
						attendanceStatus: "NOT_INVITED",
						scoringStatus: "NOT_INVITED",
						points: null,
						maximumPoints: null,
						isCorrected: false,
					};
				const { eventId, userId: _user, ...snapshot } = invitation;
				const byRule = attendancePoints(
					maximumFor(event),
					event,
					sessions.get(eventId) ?? null,
					records.get(eventId)?.get(person.userId) ?? null,
					excuseByEventUser.get(`${eventId}:${person.userId}`) ?? null,
				);
				const corrected = corrections.get(`${eventId}:${person.userId}`);
				// A maximum lowered later still caps an earlier correction.
				const result =
					corrected === undefined
						? byRule
						: {
								...byRule,
								points: Math.min(corrected, maximumFor(event)),
							};
				if (event.scoringMode === null) {
					unclassifiedCount++;
					scoringStatus = "PARTIAL";
					return {
						eventId,
						snapshot,
						attendanceStatus: result.attendanceStatus,
						scoringStatus: "UNCLASSIFIED",
						points: null,
						maximumPoints: null,
						isCorrected: false,
					};
				}
				eventCount++;
				const maximumPoints = maximumFor(event);
				maximumPossiblePoints += maximumPoints;
				if (result.points === null) scoringStatus = "PARTIAL";
				else {
					totalThousandths += Math.round(result.points * 1000);
					if (
						result.attendanceStatus === "ABSENT" ||
						result.attendanceStatus === "EXCUSED_5K" ||
						result.attendanceStatus === "EXCUSED_NON_5K"
					)
						absentCount++;
					else if (result.attendanceStatus !== "UNKNOWN") attendedCount++;
				}
				return {
					eventId,
					snapshot,
					...result,
					maximumPoints,
					isCorrected: corrected !== undefined,
					scoringStatus: result.points === null ? "UNSCORABLE" : "SCORED",
				};
			});
			return {
				...person,
				events: cells,
				attendedCount,
				absentCount,
				eventCount,
				totalPoints: totalThousandths / 1000,
				maximumPossiblePoints,
				unclassifiedCount,
				// Callback assignments are not reflected in TypeScript's outer control-flow narrowing.
				scoringStatus: scoringStatus as "COMPLETE" | "PARTIAL",
			};
		}),
	};
}

export async function readPeriodAttendancePoints(
	tx: Database | DatabaseTransaction,
	periodId: string,
	selectedEventIds?: string[],
	onlyUserId?: string,
	knownPeriod?: Awaited<ReturnType<typeof readSrPeriod>>,
	dateRange?: { startsOn: string; endsOn: string },
	includeArchived = false,
	loadSidakMaximum?: LoadSidakMaximum,
) {
	const period = knownPeriod ?? (await readSrPeriod(tx, periodId));
	if (!period)
		throw new TRPCError({ code: "NOT_FOUND", message: "PERIOD_NOT_FOUND" });
	const periodRoster = await readSrPeriodRoster(tx, periodId);
	// Points are computed per person, so a single-user read can narrow the roster.
	const roster = onlyUserId
		? periodRoster.filter((row) => row.userId === onlyUserId)
		: periodRoster;
	const rangeStart = dateRange?.startsOn ?? period.startsOn;
	const rangeEnd = dateRange?.endsOn ?? period.endsOn;
	const eligibleEvents = await closedEventsForScoring(tx, rangeStart, rangeEnd);
	const eligibleIds = new Set(eligibleEvents.map((event) => event.eventId));
	if (selectedEventIds?.some((id) => !eligibleIds.has(id)))
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "POINTS_EVENT_SELECTION_INVALID",
		});
	const selectedIds =
		selectedEventIds === undefined ? null : new Set(selectedEventIds);
	// The attendance page hides archived events by default; the evaluation
	// module passes `includeArchived` because archiving must not erase an SR's
	// attendance points (Pedoman §15.8).
	const events = eligibleEvents.filter(
		(event) =>
			isAttendanceScoredActivity(event) &&
			(selectedIds === null
				? includeArchived || event.visibility !== "ARCHIVED"
				: selectedIds.has(event.eventId)),
	);
	const eventIds = events.map((row) => row.eventId);
	const userIds = roster.map((row) => row.userId);
	const invitations = await scoringInvitationSnapshots(tx, eventIds, userIds);
	const attendance =
		eventIds.length && userIds.length
			? await tx
					.select({
						eventId: attendanceSessions.internalEventId,
						session: {
							status: attendanceSessions.status,
							lateGraceMinutes: attendanceSessions.lateGraceMinutes,
						},
						record: {
							userId: attendanceRecords.userId,
							attendanceAt: attendanceRecords.attendanceAt,
							timingClass: attendanceRecords.timingClass,
						},
					})
					.from(attendanceSessions)
					.leftJoin(
						attendanceRecords,
						and(
							eq(attendanceRecords.sessionId, attendanceSessions.id),
							inArray(attendanceRecords.userId, userIds),
						),
					)
					.where(inArray(attendanceSessions.internalEventId, eventIds))
			: [];
	const approvedExcuses =
		eventIds.length && userIds.length
			? await tx
					.select({
						eventId: attendanceExcuseRequests.eventId,
						userId: attendanceExcuseRequests.userId,
						excuseKind: attendanceExcuseRequests.excuseKind,
					})
					.from(attendanceExcuseRequests)
					.where(
						and(
							inArray(attendanceExcuseRequests.eventId, eventIds),
							inArray(attendanceExcuseRequests.userId, userIds),
							eq(attendanceExcuseRequests.status, "APPROVED"),
						),
					)
			: [];
	return {
		period: { ...period, timeZone: "Asia/Jakarta" as const },
		availableEvents: eligibleEvents.map(
			({
				eventId,
				title,
				startsAt,
				scoringMode,
				visibility,
				activityClassification,
				evaluationCategory,
				committeeName,
			}) => ({
				eventId,
				title,
				startsAt,
				scoringMode,
				visibility,
				activityClassification,
				evaluationCategory,
				committeeName,
			}),
		),
		...aggregateAttendancePoints(
			events,
			roster,
			invitations,
			attendance,
			approvedExcuses,
			await loadSidakMaximum?.(tx, periodId),
			await readPointCorrections(tx, eventIds, userIds),
		),
	};
}

export async function pointsRecap(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof pointsRecapSchema>,
	loadSidakMaximum?: LoadSidakMaximum,
) {
	if (!canReadAttendancePoints(identity))
		throw new TRPCError({ code: "FORBIDDEN" });
	const { periodId, selectedEventIds } = pointsRecapSchema.parse(input);
	return db.transaction(
		async (tx) => {
			if (
				!canReadAttendancePoints(
					await readOperationalIdentity(tx, identity.userId),
				)
			)
				throw new TRPCError({ code: "FORBIDDEN" });
			return readPeriodAttendancePoints(
				tx,
				periodId,
				selectedEventIds,
				undefined,
				undefined,
				undefined,
				false,
				loadSidakMaximum,
			);
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function pointsPeriods(db: Database, identity: ActiveIdentity) {
	if (!canReadAttendancePoints(identity))
		throw new TRPCError({ code: "FORBIDDEN" });
	return db.transaction(
		async (tx) => {
			if (
				!canReadAttendancePoints(
					await readOperationalIdentity(tx, identity.userId),
				)
			)
				throw new TRPCError({ code: "FORBIDDEN" });
			return readScoringPeriods(tx);
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function exportPointsCsv(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof pointsRecapSchema>,
	loadSidakMaximum?: LoadSidakMaximum,
) {
	const report = await pointsRecap(db, identity, input, loadSidakMaximum);
	return {
		filename: `attendance-points-${report.period.id}-${report.period.startsOn}-${report.period.endsOn}.csv`,
		content: pointsCsv(report),
	};
}

export async function ownAttendanceDashboardSummary(
	db: Database,
	identity: ActiveIdentity,
	loadSidakMaximum?: LoadSidakMaximum,
) {
	if (!canAccessPersonalSr(identity)) {
		return {
			state: "unavailable" as const,
			periodName: null,
			message: "Akun sistem tidak memiliki rekap kehadiran SR.",
		};
	}

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canAccessPersonalSr(live)) {
				return {
					state: "unavailable" as const,
					periodName: null,
					message: "Rekap kehadiran pribadi hanya tersedia untuk SR aktif.",
				};
			}

			const periods = await readScoringPeriods(tx);
			if (!periods.length) {
				return {
					state: "missing_period" as const,
					periodName: null,
					message: "Periode menjabat aktif belum tersedia.",
				};
			}

			const todayJakarta = new Intl.DateTimeFormat("en-CA", {
				timeZone: "Asia/Jakarta",
			}).format(new Date());
			const current =
				periods.find(
					(p) => p.startsOn <= todayJakarta && todayJakarta <= p.endsOn,
				) ?? periods[periods.length - 1];
			if (!current) {
				return {
					state: "missing_period" as const,
					periodName: null,
					message: "Periode menjabat aktif belum tersedia.",
				};
			}

			const recap = await readPeriodAttendancePoints(
				tx,
				current.periodId,
				undefined,
				live.userId,
				{
					id: current.periodId,
					name: current.name,
					startsOn: current.startsOn,
					endsOn: current.endsOn,
				},
				undefined,
				false,
				loadSidakMaximum,
			);
			const own = recap.participants.find((p) => p.userId === live.userId);
			if (!own) {
				return {
					state: "not_assessed" as const,
					periodName: current.name,
					message: "Kamu belum terdaftar sebagai peserta pada periode ini.",
				};
			}

			return {
				state: "ready" as const,
				periodName: current.name,
				startsOn: current.startsOn,
				endsOn: current.endsOn,
				attendedCount: own.attendedCount,
				absentCount: own.absentCount,
				eventCount: own.eventCount,
				totalPoints: own.totalPoints,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
