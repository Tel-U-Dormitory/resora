import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	evaluationAttendanceFallbacks,
	evaluationAudits,
	evaluationPeriods,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import { readPeriodAttendancePoints } from "../attendance/attendance.public";
import {
	closedEventsForScoring,
	scoringInvitationSnapshots,
} from "../events/events.public";
import {
	canManageManualAttendance,
	getLiveOperationalIdentity,
	readOperationalIdentity,
	readSrPeriodEvaluationRoster,
} from "../identity/identity.public";
import {
	calculateFallbackAttendancePoints,
	listAttendancePointsSchema,
	recordAttendanceFallbackSchema,
} from "./penilaian.contracts";
import { invalidatePeriodRecapCache } from "./penilaian-cache";
import {
	canManageRoutineEvaluation,
	canReadPenilaianModule,
	canViewFinalAllMembers,
	canViewPreFinalResults,
} from "./penilaian-policy";

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

const FALLBACK_TO_CLASSIFICATION = {
	RAPAT_ALL_PANITIA: "RAPAT_ALL_PANITIA",
	SIDAK: "SIDAK",
	EVENT_BESAR: "REGULAR_EVENT",
	EVENT_SEBAGIAN: "REGULAR_EVENT",
} as const;

export async function recordAttendanceFallback(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof recordAttendanceFallbackSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const data = recordAttendanceFallbackSchema.parse(input);

	const inserted = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		// Pedoman §7.5: same right and same no-self rule as attendance corrections.
		if (!live || !(await canManageManualAttendance(tx, live, true)))
			fail("FORBIDDEN", "MANUAL_ACCESS_REQUIRED");
		if (data.targetUserId === live.userId)
			fail("FORBIDDEN", "SELF_ATTENDANCE_EDIT_NOT_ALLOWED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				srPeriodId: evaluationPeriods.srPeriodId,
				status: evaluationPeriods.status,
				sidakMaxPoints: evaluationPeriods.sidakMaxPoints,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("share");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
		if (!roster.some((member) => member.userId === data.targetUserId))
			fail("NOT_FOUND", "TARGET_SR_NOT_IN_PERIOD_ROSTER");

		const [duplicate] = await tx
			.select({ id: evaluationAttendanceFallbacks.id })
			.from(evaluationAttendanceFallbacks)
			.where(
				and(
					eq(
						evaluationAttendanceFallbacks.evaluationPeriodId,
						data.evaluationPeriodId,
					),
					eq(evaluationAttendanceFallbacks.targetUserId, data.targetUserId),
					eq(evaluationAttendanceFallbacks.activityType, data.activityType),
					eq(evaluationAttendanceFallbacks.activityDate, data.activityDate),
					eq(evaluationAttendanceFallbacks.activityTitle, data.activityTitle),
				),
			);
		if (duplicate) fail("CONFLICT", "ATTENDANCE_FALLBACK_DUPLICATE");

		// Fallback is only for activities outside RESORA attendance (FR-EVAL-034):
		// refuse a manual row that would count an existing RESORA event twice.
		const sameDayEvents = (
			await closedEventsForScoring(tx, data.activityDate, data.activityDate)
		).filter(
			(event) =>
				event.scoringMode === "INCLUDED" &&
				FALLBACK_TO_CLASSIFICATION[data.activityType] ===
					(event.activityClassification ?? "REGULAR_EVENT"),
		);
		if (sameDayEvents.length) {
			const invited = await scoringInvitationSnapshots(
				tx,
				sameDayEvents.map((event) => event.eventId),
				[data.targetUserId],
			);
			if (invited.length)
				fail("CONFLICT", "ATTENDANCE_FALLBACK_COVERED_BY_RESORA_EVENT");
		}

		const { maxPoints, earnedPoints } = calculateFallbackAttendancePoints(
			data.activityType,
			data.attendanceStatus,
			period.sidakMaxPoints,
		);

		const [inserted] = await tx
			.insert(evaluationAttendanceFallbacks)
			.values({
				evaluationPeriodId: data.evaluationPeriodId,
				targetUserId: data.targetUserId,
				activityType: data.activityType,
				activityTitle: data.activityTitle,
				activityDate: data.activityDate,
				attendanceStatus: data.attendanceStatus,
				maxPoints,
				earnedPoints,
				sourceKind: data.sourceKind,
				sourceReference: data.sourceReference ?? null,
				notes: data.notes,
				recordedByUserId: live.userId,
			})
			.returning();

		if (!inserted)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "ATTENDANCE_FALLBACK_SAVE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			targetUserId: data.targetUserId,
			entityType: "ATTENDANCE_FALLBACK",
			entityId: inserted.id,
			actorUserId: live.userId,
			action: "ATTENDANCE_FALLBACK_RECORDED",
			reason: data.notes,
			beforeState: null,
			afterState: {
				activityType: data.activityType,
				activityTitle: data.activityTitle,
				activityDate: data.activityDate,
				attendanceStatus: data.attendanceStatus,
				maxPoints,
				earnedPoints,
			},
		});

		return inserted;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return inserted;
}

export async function listAttendancePointsSummary(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof listAttendancePointsSchema>,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	const data = listAttendancePointsSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					srPeriodId: evaluationPeriods.srPeriodId,
					startsOn: evaluationPeriods.startsOn,
					endsOn: evaluationPeriods.endsOn,
					status: evaluationPeriods.status,
					sidakMaxPoints: evaluationPeriods.sidakMaxPoints,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, data.evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			const canSeePreFinal = canViewPreFinalResults(live);
			if (!canSeePreFinal && period.status !== "FINAL")
				fail("FORBIDDEN", "EVALUATION_PREFINAL_ACCESS_DENIED");

			const canSeeAll = canViewFinalAllMembers(live);
			if (!canSeeAll && data.targetUserId && data.targetUserId !== live.userId)
				fail("FORBIDDEN", "EVALUATION_TARGET_ACCESS_DENIED");

			const [primaryRecap, fallbacks] = await Promise.all([
				// Same window and event set as the recap (loadLivePeriodComputation).
				readPeriodAttendancePoints(
					tx,
					period.srPeriodId,
					undefined,
					undefined,
					undefined,
					period.startsOn && period.endsOn
						? { startsOn: period.startsOn, endsOn: period.endsOn }
						: undefined,
					true,
					async () => () => period.sidakMaxPoints,
				),
				tx
					.select()
					.from(evaluationAttendanceFallbacks)
					.where(
						eq(
							evaluationAttendanceFallbacks.evaluationPeriodId,
							data.evaluationPeriodId,
						),
					)
					.orderBy(desc(evaluationAttendanceFallbacks.activityDate)),
			]);

			const fallbackByUser = new Map<
				string,
				{ total: number; entries: typeof fallbacks }
			>();
			for (const entry of fallbacks) {
				const bucket = fallbackByUser.get(entry.targetUserId) ?? {
					total: 0,
					entries: [],
				};
				bucket.total =
					Math.round((bucket.total + entry.earnedPoints) * 100) / 100;
				bucket.entries.push(entry);
				fallbackByUser.set(entry.targetUserId, bucket);
			}

			const filterUserId = canSeeAll ? data.targetUserId : live.userId;
			return primaryRecap.participants
				.filter((row) => !filterUserId || row.userId === filterUserId)
				.map((row) => {
					const fallback = fallbackByUser.get(row.userId) ?? {
						total: 0,
						entries: [],
					};
					return {
						userId: row.userId,
						nim: row.nim,
						name: row.name,
						resoraPoints: row.totalPoints,
						fallbackPoints: fallback.total,
						totalAttendancePoints:
							Math.round((row.totalPoints + fallback.total) * 100) / 100,
						attendedCount: row.attendedCount,
						absentCount: row.absentCount,
						eventCount: row.eventCount,
						fallbackEntries: fallback.entries,
					};
				});
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
