import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	DEFAULT_EVALUATION_RULES_CONFIG,
	DEFAULT_EVALUATION_WEIGHTS_CONFIG,
	type EvaluationRulesConfig,
	type EvaluationWeightsConfig,
	evaluationAttendanceFallbacks,
	evaluationAudits,
	evaluationDepartmentScores,
	evaluationEventScores,
	evaluationGformResponses,
	evaluationPeriodEvents,
	evaluationPeriods,
	evaluationPointTransactions,
	evaluationResultSnapshots,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import { readPeriodAttendancePoints } from "../attendance/attendance.public";
import { readCommitteePositionCatalog } from "../committee/committee.public";
import {
	invitationSnapshotsForEvents,
	readEvents,
} from "../events/events.public";
import {
	canManageEvaluationSetup,
	canManageManualEvaluation,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readOperationalIdentity,
	readSrPeriodEvaluationRoster,
} from "../identity/identity.public";
import {
	correctEvaluationScoreSchema,
	evaluationPeriodIdSchema,
	finalizeEvaluationPeriodSchema,
	openEvaluationRevisionSchema,
} from "./penilaian.contracts";
import {
	getCachedPeriodComputation,
	invalidatePeriodRecapCache,
	setCachedPeriodComputation,
} from "./penilaian-cache";
import {
	calculatePeriodEvaluations,
	type UncategorizedEventReport,
} from "./penilaian-calculator";
import {
	buildDepartmentProgress,
	buildEventProgress,
	type MonitoringMember,
} from "./penilaian-monitoring";
import {
	buildEventEvaluationMatrix,
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	canViewPreFinalResults,
	deriveEventEvaluationCategory,
} from "./penilaian-policy";
import { loadCandidateEvents } from "./penilaian-scoring.service";

function fail(
	code:
		| "FORBIDDEN"
		| "NOT_FOUND"
		| "BAD_REQUEST"
		| "CONFLICT"
		| "PRECONDITION_FAILED",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

/** Pedoman §13.9: an unfinished component is never stored as 0. */
function requireScore(value: number | null): number {
	if (value === null)
		fail("PRECONDITION_FAILED", "EVALUATION_INCOMPLETE_CANNOT_FINALIZE");
	return value;
}

/** Keputusan PM (11 Des 2026): Inti SR menilai PIC event kepanitiaan. */
export function intiUserIdsFromRoster(
	roster: ReadonlyArray<{ userId: string; currentDepartmentCode: string }>,
) {
	return new Set(
		roster
			.filter((member) => member.currentDepartmentCode === "INTI")
			.map((member) => member.userId),
	);
}

export async function loadLivePeriodComputation(
	tx: Database | DatabaseTransaction,
	period: {
		id: string;
		srPeriodId: string;
		startsOn?: string | null;
		endsOn?: string | null;
		status: "OPEN" | "FINAL" | "REVISING";
		periodKind?: "QUARTERLY" | "CUSTOM";
		configVersion?: number;
		performanceThreshold: number | null;
		weightsConfig?: EvaluationWeightsConfig;
		evaluatorRulesConfig?: EvaluationRulesConfig;
	},
	options?: { cacheScope?: object },
) {
	const cacheKey = {
		evaluationPeriodId: period.id,
		periodStatus: period.status,
		configVersion: period.configVersion ?? 1,
		performanceThreshold: period.performanceThreshold,
	};
	const cached = getCachedPeriodComputation<
		ReturnType<typeof calculatePeriodEvaluations>
	>(options?.cacheScope, cacheKey);
	if (cached) return cached;

	const [
		roster,
		periodEventRows,
		eventScores,
		departmentScores,
		gformResponses,
		attendancePrimary,
		attendanceFallbacks,
		pointTransactions,
		positionCatalog,
	] = await Promise.all([
		readSrPeriodEvaluationRoster(tx, period.srPeriodId),
		tx
			.select()
			.from(evaluationPeriodEvents)
			.where(eq(evaluationPeriodEvents.evaluationPeriodId, period.id))
			.orderBy(asc(evaluationPeriodEvents.createdAt)),
		tx
			.select()
			.from(evaluationEventScores)
			.where(eq(evaluationEventScores.evaluationPeriodId, period.id)),
		tx
			.select()
			.from(evaluationDepartmentScores)
			.where(eq(evaluationDepartmentScores.evaluationPeriodId, period.id)),
		tx
			.select({
				sourceType: evaluationGformResponses.sourceType,
				cycleNumber: evaluationGformResponses.cycleNumber,
				targetUserId: evaluationGformResponses.targetUserId,
				totalScore: evaluationGformResponses.totalScore,
			})
			.from(evaluationGformResponses)
			.where(eq(evaluationGformResponses.evaluationPeriodId, period.id)),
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
		),
		tx
			.select({
				targetUserId: evaluationAttendanceFallbacks.targetUserId,
				earnedPoints: evaluationAttendanceFallbacks.earnedPoints,
			})
			.from(evaluationAttendanceFallbacks)
			.where(eq(evaluationAttendanceFallbacks.evaluationPeriodId, period.id)),
		tx
			.select({
				targetUserId: evaluationPointTransactions.targetUserId,
				transactionType: evaluationPointTransactions.transactionType,
				points: evaluationPointTransactions.points,
				status: evaluationPointTransactions.status,
			})
			.from(evaluationPointTransactions)
			.where(
				and(
					eq(evaluationPointTransactions.evaluationPeriodId, period.id),
					eq(evaluationPointTransactions.status, "APPROVED"),
				),
			),
		readCommitteePositionCatalog(tx, false),
	]);

	const eventIds = periodEventRows.map((pe) => pe.eventId);
	const [eventRows, invitationRows] = await Promise.all([
		readEvents(tx, eventIds),
		invitationSnapshotsForEvents(tx, eventIds),
	]);
	const scopeByCode = new Map(
		positionCatalog.map((item) => [item.code, item.evaluationScope]),
	);
	const rules = period.evaluatorRulesConfig ?? DEFAULT_EVALUATION_RULES_CONFIG;
	const intiUserIds = intiUserIdsFromRoster(roster);
	const titles = new Map(eventRows.map((event) => [event.id, event.title]));
	const rosters = Map.groupBy(invitationRows, (row) => row.eventId);
	const periodEvents = periodEventRows.map((pe) => {
		const eventRoster = (rosters.get(pe.eventId) ?? []).filter(
			(member) => member.positionCode !== "DT",
		);
		const matrix = buildEventEvaluationMatrix(eventRoster, scopeByCode, rules, {
			intiUserIds,
			category: pe.category,
		});
		return {
			periodEventId: pe.id,
			eventId: pe.eventId,
			title: titles.get(pe.eventId) ?? pe.eventId,
			category: pe.category,
			isMandatory: pe.isMandatory,
			evaluationClosesAt: pe.evaluationClosesAt,
			rosterUserIds: eventRoster.map((p) => p.userId),
			expectedEvaluatorsByTarget: matrix.evaluatorsByTarget,
		};
	});

	const attendanceByUserId = new Map<
		string,
		{ resoraPoints: number; fallbackPoints: number }
	>();
	for (const row of attendancePrimary.participants) {
		attendanceByUserId.set(row.userId, {
			resoraPoints: row.totalPoints,
			fallbackPoints: 0,
		});
	}
	for (const fb of attendanceFallbacks) {
		const entry = attendanceByUserId.get(fb.targetUserId) ?? {
			resoraPoints: 0,
			fallbackPoints: 0,
		};
		entry.fallbackPoints += fb.earnedPoints;
		attendanceByUserId.set(fb.targetUserId, entry);
	}

	const adjustmentsByUserId = new Map<
		string,
		{ additions: number; deductions: number }
	>();
	for (const item of pointTransactions) {
		const entry = adjustmentsByUserId.get(item.targetUserId) ?? {
			additions: 0,
			deductions: 0,
		};
		if (item.transactionType === "ADDITION") entry.additions += item.points;
		else entry.deductions += item.points;
		adjustmentsByUserId.set(item.targetUserId, entry);
	}

	// A-9: periodBlockers are warnings (never block display); unclassified attendance
	// events are surfaced clearly to reviewers and setup managers.
	const unclassifiedEvents = attendancePrimary.availableEvents.filter(
		(event) =>
			event.scoringMode === null &&
			event.activityClassification !== "RAPAT_DEPARTEMEN",
	);
	const periodBlockers = unclassifiedEvents.length
		? [
				`${unclassifiedEvents.length} event kehadiran belum ditentukan dihitung/tidak (${unclassifiedEvents
					.slice(0, 3)
					.map((event) => event.title)
					.join(", ")}${unclassifiedEvents.length > 3 ? ", …" : ""})`,
			]
		: [];

	// A-9: Regular events in the period that are neither configured nor derivable by
	// rule are excluded from scoring and reported in uncategorizedEvents.
	const configuredEventIds = new Set(periodEventRows.map((pe) => pe.eventId));
	const uncategorizedEvents: UncategorizedEventReport[] = [];
	for (const event of attendancePrimary.availableEvents) {
		if (configuredEventIds.has(event.eventId)) continue;
		if (
			event.activityClassification &&
			event.activityClassification !== "REGULAR_EVENT"
		) {
			continue;
		}
		if (deriveEventEvaluationCategory(event) === null) {
			uncategorizedEvents.push({
				eventId: event.eventId,
				title: event.title,
				startsAt:
					event.startsAt instanceof Date
						? event.startsAt.toISOString()
						: String(event.startsAt),
				reason: "UNCATEGORIZED",
			});
		}
	}

	const computed = calculatePeriodEvaluations({
		periodStatus: period.status,
		performanceThreshold: period.performanceThreshold,
		weightsConfig: period.weightsConfig ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG,
		allowPostDeadlinePartial: rules.allowPostDeadlinePartial,
		singleQuarterPeriod: (period.periodKind ?? "QUARTERLY") === "QUARTERLY",
		periodBlockers,
		uncategorizedEvents,
		roster: roster.map((r) => ({
			userId: r.userId,
			nim: r.nim ?? "",
			name: r.name,
			departmentCode: r.currentDepartmentCode,
			positionCode: r.currentPositionCode,
			buildingCode: r.currentBuildingCode ?? "",
			buildingName: r.currentBuildingName ?? "",
		})),
		periodEvents,
		eventScores,
		departmentScores,
		gformResponses,
		attendanceByUserId,
		adjustmentsByUserId,
	});
	setCachedPeriodComputation(options?.cacheScope, cacheKey, computed);
	return computed;
}

export async function getPeriodCompletenessStatus(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (!canViewPreFinalResults(identity))
		fail("FORBIDDEN", "EVALUATION_PREFINAL_ACCESS_DENIED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canViewPreFinalResults(live))
				fail("FORBIDDEN", "EVALUATION_PREFINAL_ACCESS_DENIED");

			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			const computed = await loadLivePeriodComputation(tx, period, {
				cacheScope: db,
			});
			return {
				evaluationPeriodId: period.id,
				name: period.name,
				status: period.status,
				isLocked: period.status === "FINAL",
				provisional: period.status !== "FINAL",
				version: period.version,
				configVersion: period.configVersion ?? 1,
				readinessStatus: computed.readinessStatus,
				assessedCount: computed.assessedCount,
				unassessedCount: computed.unassessedCount,
				totalRosterCount: computed.totalRosterCount,
				warnings: computed.warnings,
				periodBlockers: computed.periodBlockers,
				uncategorizedEvents: computed.uncategorizedEvents,
				incompleteMembers: computed.members
					.filter((m) => !m.isComplete)
					.map((m) => ({
						userId: m.target.userId,
						nim: m.target.nim,
						name: m.target.name,
						departmentCode: m.target.departmentCode,
						completionPercentage: m.completionPercentage,
						missingComponents: m.missingComponents,
					})),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function finalizeEvaluationPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof finalizeEvaluationPeriodSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = finalizeEvaluationPeriodSchema.parse(input);

	const updated = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [period] = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_ALREADY_FINAL");

		const computed = await loadLivePeriodComputation(tx, period);
		if (computed.readinessStatus !== "SIAP_DIFINALISASI")
			fail("PRECONDITION_FAILED", "EVALUATION_INCOMPLETE_CANNOT_FINALIZE");

		const finalizedAt = new Date();
		await tx.insert(evaluationResultSnapshots).values(
			computed.members.map((member) => ({
				evaluationPeriodId: period.id,
				version: period.version,
				targetUserId: member.target.userId,
				snapshotNim: member.target.nim,
				snapshotName: member.target.name,
				snapshotDepartmentCode: member.target.departmentCode,
				snapshotPositionCode: member.target.positionCode,
				snapshotBuildingCode: member.target.buildingCode,
				snapshotBuildingName: member.target.buildingName,
				annualWeighted: requireScore(member.annualWeighted),
				monthlyWeighted: requireScore(member.monthlyWeighted),
				weeklyWeighted: requireScore(member.weeklyWeighted),
				departmentWeighted: requireScore(member.departmentWeighted),
				gformWeighted: requireScore(member.gformWeighted),
				totalWeightedScore: requireScore(member.totalWeightedScore),
				attendancePointsTotal: member.attendancePointsTotal,
				netAdjustmentPoints: member.netAdjustmentPoints,
				externalScoreAverage: member.externalScoreAverage,
				componentBreakdown: {
					configVersion: period.configVersion ?? 1,
					weightsConfig: computed.weightsConfig,
					eventBreakdowns: member.eventBreakdowns,
					departmentScoreAverage: member.departmentScoreAverage,
					gformScoreAverage: member.gformScoreAverage,
					resoraAttendancePoints: member.resoraAttendancePoints,
					fallbackAttendancePoints: member.fallbackAttendancePoints,
					approvedAdditionPoints: member.approvedAdditionPoints,
					approvedDeductionPoints: member.approvedDeductionPoints,
					externalResponseCount: member.externalResponseCount,
					thresholdStatus: member.thresholdStatus,
				},
				finalizedByUserId: identity.userId,
				finalizedAt,
			})),
		);

		const [row] = await tx
			.update(evaluationPeriods)
			.set({
				status: "FINAL",
				finalizedAt,
				finalizedByUserId: identity.userId,
			})
			.where(eq(evaluationPeriods.id, period.id))
			.returning();

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: period.id,
			entityType: "FINALIZATION",
			entityId: period.id,
			actorUserId: identity.userId,
			action: "PERIOD_FINALIZED",
			reason: data.reason,
			beforeState: {
				status: period.status,
				version: period.version,
				configVersion: period.configVersion ?? 1,
			},
			afterState: {
				status: "FINAL",
				version: period.version,
				configVersion: period.configVersion ?? 1,
				finalizedCount: computed.members.length,
			},
		});

		return row;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return updated;
}

export async function openEvaluationRevision(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof openEvaluationRevisionSchema>,
) {
	if (
		!canManagePeriodGovernance(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = openEvaluationRevisionSchema.parse(input);

	const updated = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [period] = await tx
			.select()
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status !== "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_NOT_FINAL");

		const nextVersion = period.version + 1;
		const [row] = await tx
			.update(evaluationPeriods)
			.set({
				status: "REVISING",
				version: nextVersion,
				finalizedAt: null,
				finalizedByUserId: null,
			})
			.where(eq(evaluationPeriods.id, period.id))
			.returning();

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: period.id,
			entityType: "FINALIZATION",
			entityId: period.id,
			actorUserId: identity.userId,
			action: "REVISION_OPENED",
			reason: data.reason,
			beforeState: { status: "FINAL", version: period.version },
			afterState: { status: "REVISING", version: nextVersion },
		});

		return row;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return updated;
}

export async function correctEvaluationScore(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof correctEvaluationScoreSchema>,
) {
	if (
		!canManageRoutineEvaluation(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = correctEvaluationScoreSchema.parse(input);

	const updated = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true)) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!live || !allowed)
			fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				status: evaluationPeriods.status,
				version: evaluationPeriods.version,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_FINALIZED_OPEN_REVISION_REQUIRED");

		const table =
			data.scoreType === "EVENT_SCORE"
				? evaluationEventScores
				: evaluationDepartmentScores;

		const [existing] = await tx
			.select({
				id: table.id,
				targetUserId: table.targetUserId,
				commitment: table.commitment,
				teamwork: table.teamwork,
				attitude: table.attitude,
				contribution: table.contribution,
			})
			.from(table)
			.where(
				and(
					eq(table.id, data.scoreId),
					eq(table.evaluationPeriodId, data.evaluationPeriodId),
				),
			)
			.for("update");
		if (!existing) fail("NOT_FOUND", "EVALUATION_SCORE_NOT_FOUND");
		if (existing.targetUserId === live.userId)
			fail("FORBIDDEN", "SELF_CORRECTION_NOT_ALLOWED");

		const [updated] = await tx
			.update(table)
			.set({
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
			})
			.where(eq(table.id, existing.id))
			.returning({
				id: table.id,
				targetUserId: table.targetUserId,
				commitment: table.commitment,
				teamwork: table.teamwork,
				attitude: table.attitude,
				contribution: table.contribution,
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			targetUserId: existing.targetUserId,
			entityType: data.scoreType,
			entityId: existing.id,
			actorUserId: identity.userId,
			action: "SCORE_CORRECTED",
			reason: data.reason,
			beforeState: {
				commitment: existing.commitment,
				teamwork: existing.teamwork,
				attitude: existing.attitude,
				contribution: existing.contribution,
			},
			afterState: {
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
			},
		});

		return updated;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return updated;
}

export async function listCorrectableScores(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (
		!canManageRoutineEvaluation(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			const allowed =
				canManagePeriodGovernance(live) ||
				(await canManageEvaluationSetup(tx, live)) ||
				(await canManageManualEvaluation(tx, live));
			if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					status: evaluationPeriods.status,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
			if (period.status === "FINAL") {
				return { canCorrect: false, items: [] };
			}

			const [periodEvents, eventScoreRows, deptScoreRows] = await Promise.all([
				tx
					.select({
						id: evaluationPeriodEvents.id,
						eventId: evaluationPeriodEvents.eventId,
						category: evaluationPeriodEvents.category,
					})
					.from(evaluationPeriodEvents)
					.where(
						eq(evaluationPeriodEvents.evaluationPeriodId, evaluationPeriodId),
					),
				tx
					.select()
					.from(evaluationEventScores)
					.where(
						eq(evaluationEventScores.evaluationPeriodId, evaluationPeriodId),
					)
					.orderBy(desc(evaluationEventScores.submittedAt)),
				tx
					.select()
					.from(evaluationDepartmentScores)
					.where(
						eq(
							evaluationDepartmentScores.evaluationPeriodId,
							evaluationPeriodId,
						),
					)
					.orderBy(desc(evaluationDepartmentScores.submittedAt)),
			]);

			const titles = new Map(
				(
					await readEvents(
						tx,
						periodEvents.map((pe) => pe.eventId),
					)
				).map((event) => [event.id, event.title]),
			);
			const eventTitleMap = new Map(
				periodEvents.map((pe) => [pe.id, titles.get(pe.eventId) ?? pe.eventId]),
			);

			const names = await getUserDisplayNames(tx, [
				...eventScoreRows.flatMap((row) => [
					row.targetUserId,
					row.evaluatorUserId,
				]),
				...deptScoreRows.flatMap((row) => [
					row.targetUserId,
					row.evaluatorUserId,
				]),
			]);

			const items = [
				...eventScoreRows.map((row) => {
					const targetName = names.get(row.targetUserId) ?? row.targetUserId;
					const evaluatorName =
						names.get(row.evaluatorUserId) ?? row.evaluatorUserId;
					const title = eventTitleMap.get(row.periodEventId) ?? "Event";
					const avg =
						Math.round(
							((row.commitment +
								row.teamwork +
								row.attitude +
								row.contribution) /
								4) *
								100,
						) / 100;
					return {
						id: row.id,
						scoreType: "EVENT_SCORE" as const,
						label: `Event: ${title} · ${targetName} (oleh ${evaluatorName} · ${avg})`,
						targetName,
						evaluatorName,
						commitment: row.commitment,
						teamwork: row.teamwork,
						attitude: row.attitude,
						contribution: row.contribution,
						averageScore: avg,
					};
				}),
				...deptScoreRows.map((row) => {
					const targetName = names.get(row.targetUserId) ?? row.targetUserId;
					const evaluatorName =
						names.get(row.evaluatorUserId) ?? row.evaluatorUserId;
					const avg =
						Math.round(
							((row.commitment +
								row.teamwork +
								row.attitude +
								row.contribution) /
								4) *
								100,
						) / 100;
					return {
						id: row.id,
						scoreType: "DEPARTMENT_SCORE" as const,
						label: `Dept Q${row.quarterNumber}: ${targetName} (oleh ${evaluatorName} · ${avg})`,
						targetName,
						evaluatorName,
						commitment: row.commitment,
						teamwork: row.teamwork,
						attitude: row.attitude,
						contribution: row.contribution,
						averageScore: avg,
					};
				}),
			];

			return { canCorrect: true, items };
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

/**
 * HCO monitoring: completeness per component and who still has to evaluate.
 * Shows names of pending evaluators and counts only, never submitted scores.
 */
export async function getEvaluationMonitoring(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canManageRoutineEvaluation(live)) fail("FORBIDDEN", "HCO_REQUIRED");

			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			const [
				roster,
				computed,
				candidates,
				eventScores,
				departmentScores,
				gformRows,
			] = await Promise.all([
				readSrPeriodEvaluationRoster(tx, period.srPeriodId),
				loadLivePeriodComputation(tx, period, { cacheScope: db }),
				loadCandidateEvents(tx, period),
				tx
					.select({
						periodEventId: evaluationEventScores.periodEventId,
						evaluatorUserId: evaluationEventScores.evaluatorUserId,
						targetUserId: evaluationEventScores.targetUserId,
					})
					.from(evaluationEventScores)
					.where(eq(evaluationEventScores.evaluationPeriodId, period.id)),
				tx
					.select({ targetUserId: evaluationDepartmentScores.targetUserId })
					.from(evaluationDepartmentScores)
					.where(eq(evaluationDepartmentScores.evaluationPeriodId, period.id)),
				tx
					.select({
						sourceType: evaluationGformResponses.sourceType,
						targetUserId: evaluationGformResponses.targetUserId,
					})
					.from(evaluationGformResponses)
					.where(eq(evaluationGformResponses.evaluationPeriodId, period.id)),
			]);

			const members = new Map<string, MonitoringMember>(
				roster.map((r) => [
					r.userId,
					{
						userId: r.userId,
						name: r.name,
						nim: r.nim ?? "",
						departmentCode: r.currentDepartmentCode,
						positionCode: r.currentPositionCode,
						buildingCode: r.currentBuildingCode ?? "",
					},
				]),
			);
			const activeMembers = roster
				.filter((r) => r.isActive)
				.flatMap((r) => {
					const member = members.get(r.userId);
					return member ? [member] : [];
				});

			const [participantsByEventRaw, positionCatalog] = await Promise.all([
				invitationSnapshotsForEvents(
					tx,
					candidates.flatMap((candidate) =>
						candidate.configured ? [candidate.eventId] : [],
					),
				),
				readCommitteePositionCatalog(tx, false),
			]);
			const scopeByCode = new Map(
				positionCatalog.map((item) => [item.code, item.evaluationScope]),
			);
			const participantsByEvent = Map.groupBy(
				participantsByEventRaw,
				(member) => member.eventId,
			);
			const events = [];
			for (const candidate of candidates) {
				if (!candidate.configured) continue;
				const participants = (
					participantsByEvent.get(candidate.eventId) ?? []
				).filter((p) => p.positionCode !== "DT");
				const matrix = buildEventEvaluationMatrix(
					participants,
					scopeByCode,
					period.evaluatorRulesConfig,
					{
						intiUserIds: intiUserIdsFromRoster(roster),
						category: candidate.configured.category,
					},
				);
				events.push(
					buildEventProgress(
						{
							periodEventId: candidate.configured.id,
							title: candidate.title,
							category: candidate.configured.category,
							isMandatory: candidate.configured.isMandatory,
							status: candidate.status,
							endsAt: candidate.endsAt,
							evaluationClosesAt: candidate.configured.evaluationClosesAt,
							participantUserIds: participants.map((p) => p.userId),
							expectedTargetsByEvaluator: matrix.targetsByEvaluator,
						},
						eventScores.filter(
							(row) => row.periodEventId === candidate.configured?.id,
						),
						members,
					),
				);
			}

			const gformTargets = new Set(
				gformRows
					.filter((row) => row.sourceType === "SR_MABA")
					.map((row) => row.targetUserId),
			);
			const externalTargets = new Set(
				gformRows
					.filter((row) => row.sourceType !== "SR_MABA")
					.map((row) => row.targetUserId),
			);

			return {
				period: {
					id: period.id,
					name: period.name,
					status: period.status,
					isLocked: period.status === "FINAL",
					version: period.version,
					configVersion: period.configVersion ?? 1,
				},
				provisional: period.status !== "FINAL",
				readinessStatus: computed.readinessStatus,
				assessedCount: computed.assessedCount,
				totalRosterCount: computed.totalRosterCount,
				warnings: computed.warnings,
				periodBlockers: computed.periodBlockers,
				uncategorizedEvents: computed.uncategorizedEvents,
				uncategorizedEventCount: candidates.filter(
					(c) => !c.configured && !c.otherPeriodName,
				).length,
				events,
				department: buildDepartmentProgress(
					activeMembers,
					new Set(departmentScores.map((row) => row.targetUserId)),
				),
				gform: {
					targetCount: activeMembers.length,
					evaluatedCount: activeMembers.filter((m) =>
						gformTargets.has(m.userId),
					).length,
					missingTargets: activeMembers.filter(
						(m) => !gformTargets.has(m.userId),
					),
				},
				externalEvaluatedCount: activeMembers.filter((m) =>
					externalTargets.has(m.userId),
				).length,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
