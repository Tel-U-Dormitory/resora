import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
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
	evaluationResultSnapshots,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import { csvCell } from "../../utils/csv";
import { readEvents } from "../events/events.public";
import {
	getUserDisplayNames,
	readOperationalIdentity,
} from "../identity/identity.public";
import type {
	evaluationAuditHistorySchema,
	evaluationDashboardSummarySchema,
	memberDetailSchema,
	ownRecapSchema,
	recapFilterSchema,
} from "./penilaian.contracts";
import {
	annualRecapSchema,
	evaluationAuditHistorySchema as auditSchema,
	evaluationDashboardSummarySchema as dashboardSchema,
	memberDetailSchema as detailSchema,
	ownRecapSchema as ownSchema,
	recapFilterSchema as recapSchema,
} from "./penilaian.contracts";
import type { PositionBonusItem } from "./penilaian-bonus";
import type { UncategorizedEventReport } from "./penilaian-calculator";
import { ensureActiveEvaluationPeriod } from "./penilaian-periods.service";
import {
	canReadPenilaianModule,
	canViewCommentsAndEvaluatorIdentity,
	canViewFinalAllMembers,
	canViewPreFinalResults,
} from "./penilaian-policy";
import { loadLivePeriodComputation } from "./penilaian-recap.service";

type ProjectedRecapMember = {
	userId: string;
	nim: string;
	name: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string;
	buildingName: string;
	annualWeighted: number | null;
	monthlyWeighted: number | null;
	weeklyWeighted: number | null;
	departmentWeighted: number | null;
	gformWeighted: number | null;
	/** Pedoman §8: one row per committee, already summed in positionBonus. */
	positionBonus: number;
	positionBonuses: PositionBonusItem[];
	totalWeightedScore: number | null;
	knownWeightedPartial: number;
	completionPercentage: number;
	attendancePointsTotal: number;
	externalScoreAverage: number | null;
	isComplete: boolean;
	missingComponents: string[];
	thresholdStatus: "MEMENUHI_STANDAR" | "PERLU_PENINGKATAN" | null;
	componentBreakdown?: Record<string, unknown>;
};

export type CompactConfigHistoryEntry = {
	id: string;
	configVersion: number | null;
	action: string;
	reason: string;
	actorName: string;
	createdAt: string;
};

const CONFIG_HISTORY_ACTIONS = [
	"PERIOD_CREATED",
	"PERIOD_GENERATED_QUARTERLY",
	"PERIOD_AUTO_GENERATED",
	"PERIOD_AUTO_ACTIVATED",
	"PERIOD_CONFIG_UPDATED",
	"PERIOD_EVENT_ADDED",
	"PERIOD_EVENT_UPDATED",
	"PERIOD_EVENT_AUTO_CATEGORIZED",
] as const;

async function loadPeriodConfigHistory(
	tx: Database | DatabaseTransaction,
	evaluationPeriodId: string,
): Promise<CompactConfigHistoryEntry[]> {
	const rows = await tx
		.select({
			id: evaluationAudits.id,
			actorUserId: evaluationAudits.actorUserId,
			action: evaluationAudits.action,
			reason: evaluationAudits.reason,
			afterState: evaluationAudits.afterState,
			createdAt: evaluationAudits.createdAt,
		})
		.from(evaluationAudits)
		.where(
			and(
				eq(evaluationAudits.evaluationPeriodId, evaluationPeriodId),
				inArray(evaluationAudits.action, [...CONFIG_HISTORY_ACTIONS]),
			),
		);
	if (!rows.length) return [];

	const sorted = [...rows]
		.sort((a, b) => {
			const aTime =
				a.createdAt instanceof Date
					? a.createdAt.getTime()
					: new Date(a.createdAt).getTime();
			const bTime =
				b.createdAt instanceof Date
					? b.createdAt.getTime()
					: new Date(b.createdAt).getTime();
			return bTime - aTime;
		})
		.slice(0, 10);

	const actorIds = sorted
		.map((r) => r.actorUserId)
		.filter((id): id is string => typeof id === "string" && id.length > 0);
	const names = actorIds.length
		? await getUserDisplayNames(tx, actorIds)
		: new Map<string, string>();

	return sorted.map((row) => {
		const rawVersion = row.afterState?.configVersion;
		const configVersion =
			typeof rawVersion === "number" && Number.isFinite(rawVersion)
				? rawVersion
				: null;
		return {
			id: row.id,
			configVersion,
			action: row.action,
			reason: row.reason,
			actorName:
				row.actorUserId === null
					? "SYSTEM"
					: (names.get(row.actorUserId) ?? row.actorUserId),
			createdAt:
				row.createdAt instanceof Date
					? row.createdAt.toISOString()
					: String(row.createdAt),
		};
	});
}

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

/** Output-only rounding (Pedoman §13.14): hides float noise, keeps 4 decimals. */
export function csvNumber(value: number) {
	return String(Math.round(value * 10_000) / 10_000);
}

/** "Dormfest – Kadiv Acara (+5); …" for the export. */
export function positionBonusSummary(items: readonly PositionBonusItem[]) {
	return items
		.map(
			(item) =>
				`${item.committeeName} – ${item.position === "PIC" ? "PIC" : `Kadiv ${item.divisionName}`} (+${csvNumber(item.points)})`,
		)
		.join("; ");
}

function roundDisplay(value: number | null): number | null {
	if (value === null) return null;
	return Math.round(value * 100) / 100;
}

type StoredEventBreakdown = {
	periodEventId: string;
	eventId: string;
	title: string;
	category: "ANNUAL" | "MONTHLY" | "WEEKLY";
	weight: number;
	isMandatory: boolean;
	expectedEvaluators: number;
	submittedEvaluators: number;
	rawAverage: number | null;
	weightedScore: number | null;
	isComplete: boolean;
};

async function loadMemberDetailedBreakdown(
	tx: Database | DatabaseTransaction,
	params: {
		evaluationPeriodId: string;
		targetUserId: string;
		member: ProjectedRecapMember;
		departmentWeight?: number;
		includeSensitive: boolean;
	},
) {
	const [
		periodEvents,
		eventScores,
		deptScores,
		attendanceFallbacks,
		gformResponses,
	] = await Promise.all([
		tx
			.select()
			.from(evaluationPeriodEvents)
			.where(
				eq(
					evaluationPeriodEvents.evaluationPeriodId,
					params.evaluationPeriodId,
				),
			),
		tx
			.select()
			.from(evaluationEventScores)
			.where(
				and(
					eq(
						evaluationEventScores.evaluationPeriodId,
						params.evaluationPeriodId,
					),
					eq(evaluationEventScores.targetUserId, params.targetUserId),
				),
			),
		tx
			.select()
			.from(evaluationDepartmentScores)
			.where(
				and(
					eq(
						evaluationDepartmentScores.evaluationPeriodId,
						params.evaluationPeriodId,
					),
					eq(evaluationDepartmentScores.targetUserId, params.targetUserId),
				),
			),
		tx
			.select()
			.from(evaluationAttendanceFallbacks)
			.where(
				and(
					eq(
						evaluationAttendanceFallbacks.evaluationPeriodId,
						params.evaluationPeriodId,
					),
					eq(evaluationAttendanceFallbacks.targetUserId, params.targetUserId),
				),
			),
		params.includeSensitive
			? tx
					.select()
					.from(evaluationGformResponses)
					.where(
						and(
							eq(
								evaluationGformResponses.evaluationPeriodId,
								params.evaluationPeriodId,
							),
							eq(evaluationGformResponses.targetUserId, params.targetUserId),
						),
					)
			: Promise.resolve([]),
	]);

	const cb = params.member.componentBreakdown as
		| {
				eventBreakdowns?: StoredEventBreakdown[];
				departmentScoreAverage?: number | null;
				gformScoreAverage?: number | null;
				resoraAttendancePoints?: number;
				fallbackAttendancePoints?: number;
				externalResponseCount?: number;
		  }
		| undefined;

	const storedTitles = new Map(
		(cb?.eventBreakdowns ?? []).map((item) => [item.periodEventId, item.title]),
	);
	// Only events without a stored title need a read, and one read covers all.
	const missingTitles = new Map(
		(
			await readEvents(
				tx,
				periodEvents
					.filter((pe) => !storedTitles.get(pe.id))
					.map((pe) => pe.eventId),
			)
		).map((event) => [event.id, event.title]),
	);
	const rawEventTitleMap = new Map(
		periodEvents.map((pe) => [
			pe.id,
			storedTitles.get(pe.id) || missingTitles.get(pe.eventId) || pe.eventId,
		]),
	);

	const eventIndicatorMap = new Map<
		string,
		{
			commitment: number;
			teamwork: number;
			communication: number;
			contribution: number;
			count: number;
		}
	>();
	for (const row of eventScores) {
		const curr = eventIndicatorMap.get(row.periodEventId) ?? {
			commitment: 0,
			teamwork: 0,
			communication: 0,
			contribution: 0,
			count: 0,
		};
		curr.commitment += row.commitment;
		curr.teamwork += row.teamwork;
		curr.communication += row.communication;
		curr.contribution += row.contribution;
		curr.count++;
		eventIndicatorMap.set(row.periodEventId, curr);
	}

	const storedEvents = cb?.eventBreakdowns ?? [];
	const eventHistory = storedEvents.map((evt) => {
		const ind = eventIndicatorMap.get(evt.periodEventId);
		return {
			periodEventId: evt.periodEventId,
			title: evt.title,
			category: evt.category,
			weight: evt.weight,
			isMandatory: evt.isMandatory,
			expectedEvaluators: evt.expectedEvaluators,
			submittedEvaluators: evt.submittedEvaluators,
			rawAverage: roundDisplay(evt.rawAverage),
			weightedScore: roundDisplay(evt.weightedScore),
			isComplete: evt.isComplete,
			indicators: ind?.count
				? {
						commitment: roundDisplay(ind.commitment / ind.count),
						teamwork: roundDisplay(ind.teamwork / ind.count),
						communication: roundDisplay(ind.communication / ind.count),
						contribution: roundDisplay(ind.contribution / ind.count),
					}
				: null,
		};
	});

	const deptByQuarter = new Map<number, typeof deptScores>();
	for (const row of deptScores) {
		const bucket = deptByQuarter.get(row.quarterNumber) ?? [];
		bucket.push(row);
		deptByQuarter.set(row.quarterNumber, bucket);
	}
	const departmentWeight =
		params.departmentWeight ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG.department;
	const departmentQuarters = [...deptByQuarter.entries()]
		.sort(([a], [b]) => a - b)
		.map(([quarterNumber, rows]) => {
			const len = rows.length;
			const commitment = rows.reduce((s, r) => s + r.commitment, 0) / len;
			const teamwork = rows.reduce((s, r) => s + r.teamwork, 0) / len;
			const communication = rows.reduce((s, r) => s + r.communication, 0) / len;
			const contribution = rows.reduce((s, r) => s + r.contribution, 0) / len;
			const rawAvg = (commitment + teamwork + communication + contribution) / 4;
			return {
				quarterNumber,
				evaluatorCount: len,
				commitment: roundDisplay(commitment),
				teamwork: roundDisplay(teamwork),
				communication: roundDisplay(communication),
				contribution: roundDisplay(contribution),
				rawAverage: roundDisplay(rawAvg),
				weightedScore: roundDisplay(rawAvg * departmentWeight),
			};
		});

	let evaluatorDetails: {
		eventScores: Array<{
			id: string;
			eventTitle: string;
			evaluatorName: string;
			commitment: number;
			teamwork: number;
			communication: number;
			contribution: number;
			averageScore: number | null;
			comment: string | null;
		}>;
		departmentScores: Array<{
			id: string;
			quarterNumber: number;
			evaluatorName: string;
			commitment: number;
			teamwork: number;
			communication: number;
			contribution: number;
			averageScore: number | null;
			comment: string | null;
		}>;
		gformResponses: Array<{
			id: string;
			sourceType: "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";
			cycleNumber: number;
			respondentKey: string;
			respondentRole: string;
			totalScore: number;
			normalizedScore: number;
			comment: string | null;
		}>;
	} | null = null;

	if (params.includeSensitive) {
		const evaluatorNames = await getUserDisplayNames(tx, [
			...eventScores.map((r) => r.evaluatorUserId),
			...deptScores.map((r) => r.evaluatorUserId),
		]);
		evaluatorDetails = {
			eventScores: eventScores.map((r) => ({
				id: r.id,
				eventTitle: rawEventTitleMap.get(r.periodEventId) ?? r.periodEventId,
				evaluatorName:
					evaluatorNames.get(r.evaluatorUserId) ?? r.evaluatorUserId,
				commitment: r.commitment,
				teamwork: r.teamwork,
				communication: r.communication,
				contribution: r.contribution,
				averageScore: roundDisplay(
					(r.commitment + r.teamwork + r.communication + r.contribution) / 4,
				),
				comment: r.comment,
			})),
			departmentScores: deptScores.map((r) => ({
				id: r.id,
				quarterNumber: r.quarterNumber,
				evaluatorName:
					evaluatorNames.get(r.evaluatorUserId) ?? r.evaluatorUserId,
				commitment: r.commitment,
				teamwork: r.teamwork,
				communication: r.communication,
				contribution: r.contribution,
				averageScore: roundDisplay(
					(r.commitment + r.teamwork + r.communication + r.contribution) / 4,
				),
				comment: r.comment,
			})),
			gformResponses: gformResponses.map((r) => ({
				id: r.id,
				sourceType: r.sourceType,
				cycleNumber: r.cycleNumber,
				respondentKey: r.respondentKey,
				respondentRole: r.respondentRole,
				totalScore: r.totalScore,
				normalizedScore: roundDisplay(r.normalizedScore) ?? r.normalizedScore,
				comment: r.comment,
			})),
		};
	}

	return {
		eventHistory,
		departmentQuarters,
		departmentScoreAverage: roundDisplay(cb?.departmentScoreAverage ?? null),
		gformScoreAverage: roundDisplay(cb?.gformScoreAverage ?? null),
		externalResponseCount: cb?.externalResponseCount ?? 0,
		resoraAttendancePoints:
			cb?.resoraAttendancePoints ?? params.member.attendancePointsTotal,
		fallbackAttendancePoints: cb?.fallbackAttendancePoints ?? 0,
		fallbackEntries: attendanceFallbacks.map((fb) => ({
			id: fb.id,
			activityType: fb.activityType,
			activityTitle: fb.activityTitle,
			activityDate: fb.activityDate,
			attendanceStatus: fb.attendanceStatus,
			earnedPoints: fb.earnedPoints,
			maxPoints: fb.maxPoints,
		})),
		evaluatorDetails,
	};
}

export async function loadPeriodDataset(
	tx: Database | DatabaseTransaction,
	period: {
		id: string;
		srPeriodId: string;
		name: string;
		startsOn?: string | null;
		endsOn?: string | null;
		status: "OPEN" | "FINAL" | "REVISING";
		periodKind?: "QUARTERLY" | "CUSTOM";
		version: number;
		configVersion?: number;
		performanceThreshold: number | null;
		sidakMaxPoints: number;
		weightsConfig?: EvaluationWeightsConfig;
		evaluatorRulesConfig?: EvaluationRulesConfig;
		finalizedAt: Date | null;
	},
	options?: { cacheScope?: object },
): Promise<{
	provisional: boolean;
	readinessStatus:
		| "BELUM_TERSEDIA"
		| "BELUM_LENGKAP"
		| "SIAP_DIFINALISASI"
		| "FINAL";
	weightsConfig: EvaluationWeightsConfig;
	warnings: string[];
	periodBlockers: string[];
	uncategorizedEvents: UncategorizedEventReport[];
	members: ProjectedRecapMember[];
}> {
	const weightsConfig =
		period.weightsConfig ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG;

	if (period.status === "FINAL") {
		const snapshots = await tx
			.select()
			.from(evaluationResultSnapshots)
			.where(
				and(
					eq(evaluationResultSnapshots.evaluationPeriodId, period.id),
					eq(evaluationResultSnapshots.version, period.version),
				),
			);
		return {
			provisional: false,
			readinessStatus: "FINAL",
			weightsConfig,
			warnings: [],
			periodBlockers: [],
			uncategorizedEvents: [],
			members: snapshots.map((snap) => {
				// Snapshots from before the automatic lock were always complete.
				const saved = snap.componentBreakdown as {
					missingComponents?: string[];
					completionPercentage?: number;
					knownWeightedPartial?: number;
				};
				return {
					userId: snap.targetUserId,
					nim: snap.snapshotNim,
					name: snap.snapshotName,
					departmentCode: snap.snapshotDepartmentCode,
					positionCode: snap.snapshotPositionCode,
					buildingCode: snap.snapshotBuildingCode,
					buildingName: snap.snapshotBuildingName,
					annualWeighted: snap.annualWeighted,
					monthlyWeighted: snap.monthlyWeighted,
					weeklyWeighted: snap.weeklyWeighted,
					departmentWeighted: snap.departmentWeighted,
					gformWeighted: snap.gformWeighted,
					positionBonus: snap.positionBonus,
					positionBonuses: (snap.componentBreakdown?.positionBonuses ??
						[]) as PositionBonusItem[],
					totalWeightedScore: snap.totalWeightedScore,
					knownWeightedPartial:
						snap.totalWeightedScore ?? saved.knownWeightedPartial ?? 0,
					completionPercentage: saved.completionPercentage ?? 100,
					attendancePointsTotal: snap.attendancePointsTotal,
					externalScoreAverage: snap.externalScoreAverage,
					isComplete: snap.totalWeightedScore !== null,
					missingComponents: saved.missingComponents ?? [],
					thresholdStatus:
						period.performanceThreshold !== null &&
						snap.totalWeightedScore !== null
							? snap.totalWeightedScore >= period.performanceThreshold
								? "MEMENUHI_STANDAR"
								: "PERLU_PENINGKATAN"
							: null,
					componentBreakdown: snap.componentBreakdown,
				};
			}),
		};
	}

	const live = await loadLivePeriodComputation(tx, period, options);
	return {
		provisional: true,
		readinessStatus: live.readinessStatus,
		weightsConfig: live.weightsConfig,
		warnings: live.warnings,
		periodBlockers: live.periodBlockers,
		uncategorizedEvents: live.uncategorizedEvents,
		members: live.members.map((m) => ({
			userId: m.target.userId,
			nim: m.target.nim,
			name: m.target.name,
			departmentCode: m.target.departmentCode,
			positionCode: m.target.positionCode,
			buildingCode: m.target.buildingCode,
			buildingName: m.target.buildingName,
			annualWeighted: m.annualWeighted,
			monthlyWeighted: m.monthlyWeighted,
			weeklyWeighted: m.weeklyWeighted,
			departmentWeighted: m.departmentWeighted,
			gformWeighted: m.gformWeighted,
			positionBonus: m.positionBonus,
			positionBonuses: m.positionBonuses,
			totalWeightedScore: m.totalWeightedScore,
			knownWeightedPartial: m.knownWeightedPartial,
			completionPercentage: m.completionPercentage,
			attendancePointsTotal: m.attendancePointsTotal,
			externalScoreAverage: m.externalScoreAverage,
			isComplete: m.isComplete,
			missingComponents: m.missingComponents,
			thresholdStatus: m.thresholdStatus,
			componentBreakdown: {
				eventBreakdowns: m.eventBreakdowns,
				departmentScoreAverage: m.departmentScoreAverage,
				gformScoreAverage: m.gformScoreAverage,
				resoraAttendancePoints: m.resoraAttendancePoints,
				fallbackAttendancePoints: m.fallbackAttendancePoints,
				externalResponseCount: m.externalResponseCount,
			},
		})),
	};
}

function applyScopeAndFilters(
	members: ProjectedRecapMember[],
	live: NonNullable<Awaited<ReturnType<typeof readOperationalIdentity>>>,
	filter: z.infer<typeof recapFilterSchema>,
) {
	const canSeeAll = canViewFinalAllMembers(live);
	const query = filter.query?.trim().toLowerCase() ?? "";
	const dept = filter.departmentCode?.trim().toUpperCase();
	const bldg = filter.buildingCode?.trim().toUpperCase();

	return members.filter((row) => {
		if (!canSeeAll && row.userId !== live.userId) return false;
		if (dept && row.departmentCode.toUpperCase() !== dept) return false;
		if (bldg && row.buildingCode.toUpperCase() !== bldg) return false;
		if (
			query &&
			!row.nim.toLowerCase().includes(query) &&
			!row.name.toLowerCase().includes(query)
		)
			return false;
		return true;
	});
}

export async function getEvaluationRecapList(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof recapFilterSchema>,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	const filter = recapSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, filter.evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			// A-9: Pre-final all-SR recap is available to HCO, INTI, KADEP, SUPERADMIN;
			// regular SR is scoped strictly to their own row (provisional) by applyScopeAndFilters.
			const [dataset, configHistory] = await Promise.all([
				loadPeriodDataset(tx, period, { cacheScope: db }),
				loadPeriodConfigHistory(tx, period.id),
			]);
			const scoped = applyScopeAndFilters(dataset.members, live, filter);

			return {
				period: {
					id: period.id,
					name: period.name,
					status: period.status,
					isLocked: period.status === "FINAL",
					version: period.version,
					configVersion: period.configVersion ?? 1,
					weightsConfig: dataset.weightsConfig,
					performanceThreshold: period.performanceThreshold,
					finalizedAt: period.finalizedAt,
				},
				provisional: dataset.provisional,
				configVersion: period.configVersion ?? 1,
				configHistory,
				warnings: dataset.warnings,
				periodBlockers: dataset.periodBlockers,
				uncategorizedEvents: dataset.uncategorizedEvents,
				readinessStatus: dataset.readinessStatus,
				rows: scoped.map(({ componentBreakdown: _cb, ...row }) => ({
					...row,
					knownWeightedPartial: roundDisplay(row.knownWeightedPartial) ?? 0,
					annualWeighted: roundDisplay(row.annualWeighted),
					monthlyWeighted: roundDisplay(row.monthlyWeighted),
					weeklyWeighted: roundDisplay(row.weeklyWeighted),
					departmentWeighted: roundDisplay(row.departmentWeighted),
					gformWeighted: roundDisplay(row.gformWeighted),
					totalWeightedScore: roundDisplay(row.totalWeightedScore),
					externalScoreAverage: roundDisplay(row.externalScoreAverage),
				})),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function getEvaluationMemberDetail(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof memberDetailSchema>,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	const data = detailSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, data.evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			if (!canViewFinalAllMembers(live) && data.targetUserId !== live.userId)
				fail("FORBIDDEN", "EVALUATION_TARGET_ACCESS_DENIED");

			const [dataset, configHistory] = await Promise.all([
				loadPeriodDataset(tx, period, { cacheScope: db }),
				loadPeriodConfigHistory(tx, period.id),
			]);
			const member = dataset.members.find(
				(row) => row.userId === data.targetUserId,
			);
			if (!member) fail("NOT_FOUND", "EVALUATION_MEMBER_NOT_FOUND");

			// Nobody, HCO included, sees who evaluated them or their raw comments.
			// KADEP and INTI never see evaluator identities or raw comments (A-9 / D07).
			const includeSensitive =
				canViewCommentsAndEvaluatorIdentity(live) &&
				member.userId !== live.userId;
			const detailed = await loadMemberDetailedBreakdown(tx, {
				evaluationPeriodId: period.id,
				targetUserId: member.userId,
				member,
				departmentWeight: dataset.weightsConfig.department,
				includeSensitive,
			});
			const { componentBreakdown: _cb, ...memberSummary } = member;

			return {
				period: {
					id: period.id,
					name: period.name,
					status: period.status,
					isLocked: period.status === "FINAL",
					version: period.version,
					configVersion: period.configVersion ?? 1,
					weightsConfig: dataset.weightsConfig,
					performanceThreshold: period.performanceThreshold,
					finalizedAt: period.finalizedAt,
				},
				provisional: dataset.provisional,
				configVersion: period.configVersion ?? 1,
				configHistory,
				warnings: dataset.warnings,
				periodBlockers: dataset.periodBlockers,
				uncategorizedEvents: dataset.uncategorizedEvents,
				member: {
					...memberSummary,
					knownWeightedPartial:
						roundDisplay(memberSummary.knownWeightedPartial) ?? 0,
					annualWeighted: roundDisplay(memberSummary.annualWeighted),
					monthlyWeighted: roundDisplay(memberSummary.monthlyWeighted),
					weeklyWeighted: roundDisplay(memberSummary.weeklyWeighted),
					departmentWeighted: roundDisplay(memberSummary.departmentWeighted),
					gformWeighted: roundDisplay(memberSummary.gformWeighted),
					totalWeightedScore: roundDisplay(memberSummary.totalWeightedScore),
					externalScoreAverage: roundDisplay(
						memberSummary.externalScoreAverage,
					),
					detailed,
				},
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function getOwnEvaluationRecap(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof ownRecapSchema>,
) {
	if (identity.actor !== "SR") fail("FORBIDDEN", "SR_IDENTITY_REQUIRED");
	const data = ownSchema.parse(input);

	const runRead = () =>
		db.transaction(
			async (tx) => {
				const live = await readOperationalIdentity(tx, identity.userId);
				if (live?.actor !== "SR") fail("FORBIDDEN", "SR_IDENTITY_REQUIRED");

				const [period] = data.evaluationPeriodId
					? await tx
							.select()
							.from(evaluationPeriods)
							.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
					: await tx
							.select()
							.from(evaluationPeriods)
							.orderBy(
								desc(evaluationPeriods.isActive),
								desc(evaluationPeriods.createdAt),
							)
							.limit(1);

				if (!period) {
					return { found: false as const };
				}

				const [dataset, configHistory] = await Promise.all([
					loadPeriodDataset(tx, period, { cacheScope: db }),
					loadPeriodConfigHistory(tx, period.id),
				]);
				const own =
					dataset.members.find((m) => m.userId === live.userId) ?? null;
				const detailed = own
					? await loadMemberDetailedBreakdown(tx, {
							evaluationPeriodId: period.id,
							targetUserId: own.userId,
							member: own,
							departmentWeight: dataset.weightsConfig.department,
							// Own personal recap never exposes evaluator identities or comments (FR-EVAL-027/036/A-9).
							includeSensitive: false,
						})
					: null;
				const ownSummary = own
					? (({ componentBreakdown: _cb, ...rest }) => rest)(own)
					: null;

				const provisional = period.status !== "FINAL";
				return {
					found: true as const,
					payload: {
						status: provisional ? ("SEMENTARA" as const) : ("FINAL" as const),
						provisional,
						completionPercentage: ownSummary?.completionPercentage ?? 0,
						configVersion: period.configVersion ?? 1,
						configHistory,
						warnings: dataset.warnings,
						periodBlockers: dataset.periodBlockers,
						uncategorizedEvents: dataset.uncategorizedEvents,
						period: {
							id: period.id,
							name: period.name,
							status: provisional
								? ("BELUM_FINAL" as const)
								: ("FINAL" as const),
							isLocked: !provisional,
							version: period.version,
							configVersion: period.configVersion ?? 1,
							weightsConfig: dataset.weightsConfig,
							performanceThreshold: period.performanceThreshold,
							finalizedAt: period.finalizedAt,
						},
						recap:
							ownSummary && detailed
								? {
										...ownSummary,
										provisional,
										knownWeightedPartial:
											roundDisplay(ownSummary.knownWeightedPartial) ?? 0,
										annualWeighted: roundDisplay(ownSummary.annualWeighted),
										monthlyWeighted: roundDisplay(ownSummary.monthlyWeighted),
										weeklyWeighted: roundDisplay(ownSummary.weeklyWeighted),
										departmentWeighted: roundDisplay(
											ownSummary.departmentWeighted,
										),
										gformWeighted: roundDisplay(ownSummary.gformWeighted),
										totalWeightedScore: roundDisplay(
											ownSummary.totalWeightedScore,
										),
										externalScoreAverage: roundDisplay(
											ownSummary.externalScoreAverage,
										),
										detailed,
									}
								: null,
					},
				};
			},
			{ isolationLevel: "repeatable read", accessMode: "read only" },
		);

	let result = await runRead();
	if (!result.found && !data.evaluationPeriodId) {
		const ensured = await ensureActiveEvaluationPeriod(db);
		if (ensured) {
			result = await runRead();
		}
	}

	if (!result.found) {
		return {
			status: "BELUM_TERSEDIA" as const,
			provisional: false,
			completionPercentage: 0,
			configVersion: null,
			configHistory: [] as CompactConfigHistoryEntry[],
			warnings: [] as string[],
			periodBlockers: [] as string[],
			uncategorizedEvents: [] as UncategorizedEventReport[],
			period: null,
			recap: null,
		};
	}

	return result.payload;
}

export async function getEvaluationAnalytics(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof recapFilterSchema>,
) {
	if (!canViewFinalAllMembers(identity))
		fail("FORBIDDEN", "EVALUATION_ANALYTICS_ACCESS_DENIED");
	const filter = recapSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canViewFinalAllMembers(live))
				fail("FORBIDDEN", "EVALUATION_ANALYTICS_ACCESS_DENIED");

			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, filter.evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			if (!canViewPreFinalResults(live) && period.status !== "FINAL")
				fail("FORBIDDEN", "EVALUATION_PREFINAL_ACCESS_DENIED");

			const [dataset, configHistory] = await Promise.all([
				loadPeriodDataset(tx, period, { cacheScope: db }),
				loadPeriodConfigHistory(tx, period.id),
			]);
			const filtered = applyScopeAndFilters(dataset.members, live, filter);
			const completeMembers = filtered.filter(
				(m): m is ProjectedRecapMember & { totalWeightedScore: number } =>
					m.isComplete && m.totalWeightedScore !== null,
			);

			const totalSr = filtered.length;
			const assessedCount = completeMembers.length;
			const unassessedCount = totalSr - assessedCount;
			const completionPercentage =
				totalSr > 0 ? Math.round((assessedCount / totalSr) * 1000) / 10 : 0;

			const scores = completeMembers.map((m) => m.totalWeightedScore);
			const averageTotalScore = scores.length
				? roundDisplay(scores.reduce((a, b) => a + b, 0) / scores.length)
				: null;
			const minTotalScore = scores.length
				? roundDisplay(Math.min(...scores))
				: null;
			const maxTotalScore = scores.length
				? roundDisplay(Math.max(...scores))
				: null;

			const buckets = [
				{ label: "< 60", count: 0 },
				{ label: "60–79,9", count: 0 },
				{ label: "80–99,9", count: 0 },
				{ label: "100–119,9", count: 0 },
				{ label: ">= 120", count: 0 },
			] as const;
			const counts = [0, 0, 0, 0, 0];
			for (const score of scores) {
				const idx =
					score < 60
						? 0
						: score < 80
							? 1
							: score < 100
								? 2
								: score < 120
									? 3
									: 4;
				counts[idx] = (counts[idx] ?? 0) + 1;
			}
			const distribution = buckets.map((bucket, idx) => ({
				label: bucket.label,
				count: counts[idx] ?? 0,
			}));

			const deptAgg = new Map<
				string,
				{ count: number; assessed: number; sum: number }
			>();
			const bldgAgg = new Map<
				string,
				{ buildingName: string; count: number; assessed: number; sum: number }
			>();
			for (const row of filtered) {
				const d = deptAgg.get(row.departmentCode) ?? {
					count: 0,
					assessed: 0,
					sum: 0,
				};
				d.count++;
				if (row.totalWeightedScore !== null) {
					d.assessed++;
					d.sum += row.totalWeightedScore;
				}
				deptAgg.set(row.departmentCode, d);

				const b = bldgAgg.get(row.buildingCode) ?? {
					buildingName: row.buildingName || row.buildingCode,
					count: 0,
					assessed: 0,
					sum: 0,
				};
				b.count++;
				if (row.totalWeightedScore !== null) {
					b.assessed++;
					b.sum += row.totalWeightedScore;
				}
				bldgAgg.set(row.buildingCode, b);
			}

			return {
				period: {
					id: period.id,
					name: period.name,
					status: period.status,
					isLocked: period.status === "FINAL",
					version: period.version,
					configVersion: period.configVersion ?? 1,
					weightsConfig: dataset.weightsConfig,
					performanceThreshold: period.performanceThreshold,
				},
				provisional: dataset.provisional,
				configVersion: period.configVersion ?? 1,
				configHistory,
				warnings: dataset.warnings,
				periodBlockers: dataset.periodBlockers,
				uncategorizedEvents: dataset.uncategorizedEvents,
				readinessStatus: dataset.readinessStatus,
				summary: {
					totalSr,
					assessedCount,
					unassessedCount,
					completionPercentage,
					averageTotalScore,
					minTotalScore,
					maxTotalScore,
				},
				distribution,
				byDepartment: [...deptAgg.entries()].map(([departmentCode, val]) => ({
					departmentCode,
					totalSr: val.count,
					assessedCount: val.assessed,
					averageTotalScore: val.assessed
						? roundDisplay(val.sum / val.assessed)
						: null,
				})),
				byBuilding: [...bldgAgg.entries()].map(([buildingCode, val]) => ({
					buildingCode,
					buildingName: val.buildingName,
					totalSr: val.count,
					assessedCount: val.assessed,
					averageTotalScore: val.assessed
						? roundDisplay(val.sum / val.assessed)
						: null,
				})),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function exportEvaluationRecapCsv(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof recapFilterSchema>,
) {
	const filter = recapSchema.parse(input);
	if (filter.aggregateOnly) {
		const analytics = await getEvaluationAnalytics(db, identity, filter);
		const headers = [
			"Departemen",
			"Jumlah SR",
			"Sudah Lengkap",
			"Rata-rata Nilai Total",
		];
		const lines = [
			headers.map((h) => csvCell(h)).join(","),
			...analytics.byDepartment.map((row) =>
				[
					csvCell(row.departmentCode),
					String(row.totalSr),
					String(row.assessedCount),
					row.averageTotalScore === null ? "" : String(row.averageTotalScore),
				].join(","),
			),
		];
		return {
			filename: `penilaian-agregat-${analytics.period.id}-v${analytics.period.version}.csv`,
			content: `\uFEFF${lines.join("\r\n")}\r\n`,
		};
	}

	const recap = await getEvaluationRecapList(db, identity, filter);
	const headers = [
		"NIM",
		"Nama",
		"Departemen",
		"Jabatan",
		"Gedung",
		"Status Kelengkapan",
		"Event Tahunan (25%)",
		"Event Bulanan (10%)",
		"Event Mingguan (10%)",
		"Departemen (25%)",
		"GForm SR/Maba (50%)",
		"Bonus Jabatan",
		"Total Nilai Berbobot",
		"Rincian Bonus Jabatan",
		"Poin Kehadiran",
		"Evaluasi Eksternal",
		"Status Ambang",
	];
	const lines = [
		headers.map((h) => csvCell(h)).join(","),
		...recap.rows.map((row) =>
			[
				csvCell(row.nim, true),
				csvCell(row.name),
				csvCell(row.departmentCode),
				csvCell(row.positionCode),
				csvCell(row.buildingName || row.buildingCode),
				csvCell(row.isComplete ? "Lengkap" : "Belum lengkap"),
				row.annualWeighted ?? "",
				row.monthlyWeighted ?? "",
				row.weeklyWeighted ?? "",
				row.departmentWeighted ?? "",
				row.gformWeighted ?? "",
				row.positionBonus,
				row.totalWeightedScore ?? "",
				csvCell(positionBonusSummary(row.positionBonuses)),
				row.attendancePointsTotal,
				row.externalScoreAverage ?? "",
				csvCell(row.thresholdStatus ?? "Belum ditetapkan"),
			]
				.map((cell) =>
					typeof cell === "number" ? csvNumber(cell) : String(cell),
				)
				.join(","),
		),
	];

	return {
		filename: `penilaian-rekap-${recap.period.id}-v${recap.period.version}.csv`,
		content: `\uFEFF${lines.join("\r\n")}\r\n`,
	};
}

// FR-DASH-003 source summary for Dashboard Utama RESORA (no client-side score calculation).
export async function getEvaluationDashboardSummary(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationDashboardSummarySchema>,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	const { mode } = dashboardSchema.parse(input);

	const runRead = () =>
		db.transaction(
			async (tx) => {
				const live = await readOperationalIdentity(tx, identity.userId);
				if (!live || !canReadPenilaianModule(live))
					fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

				const [period] = await tx
					.select()
					.from(evaluationPeriods)
					.where(eq(evaluationPeriods.isActive, true))
					.limit(1);

				if (!period) {
					return { found: false as const };
				}

				if (mode === "management") {
					const canManageView =
						canViewPreFinalResults(live) ||
						(period.status === "FINAL" && canViewFinalAllMembers(live));
					if (!canManageView)
						fail("FORBIDDEN", "EVALUATION_MANAGEMENT_SUMMARY_DENIED");

					const dataset = await loadPeriodDataset(tx, period, {
						cacheScope: db,
					});
					const assessed = dataset.members.filter(
						(m): m is ProjectedRecapMember & { totalWeightedScore: number } =>
							m.isComplete && m.totalWeightedScore !== null,
					);
					const total = dataset.members.length;
					const averageScore = assessed.length
						? roundDisplay(
								assessed.reduce((sum, m) => sum + m.totalWeightedScore, 0) /
									assessed.length,
							)
						: null;
					const completionPercentage =
						total > 0 ? Math.round((assessed.length / total) * 1000) / 10 : 0;

					return {
						found: true as const,
						payload: {
							mode: "management" as const,
							state: "ready_summary" as const,
							periodId: period.id,
							periodName: period.name,
							isFinalized: period.status === "FINAL",
							provisional: dataset.provisional,
							configVersion: period.configVersion ?? 1,
							warnings: dataset.warnings,
							readinessStatus: dataset.readinessStatus,
							averageScore,
							completionPercentage,
							assessedCount: assessed.length,
							unassessedCount: total - assessed.length,
						},
					};
				}

				if (live.actor !== "SR") {
					return {
						found: true as const,
						payload: {
							mode: "personal" as const,
							state: "unavailable" as const,
							periodId: period.id,
							periodName: period.name,
							message: "Akun sistem tidak memiliki nilai kinerja SR pribadi.",
						},
					};
				}

				const dataset = await loadPeriodDataset(tx, period, {
					cacheScope: db,
				});
				const own = dataset.members.find((m) => m.userId === live.userId);
				if (!own) {
					return {
						found: true as const,
						payload: {
							mode: "personal" as const,
							state: "not_assessed" as const,
							periodId: period.id,
							periodName: period.name,
							message:
								"Data penilaian pribadi belum tersedia pada periode ini.",
						},
					};
				}

				return {
					found: true as const,
					payload: {
						mode: "personal" as const,
						state: "ready" as const,
						periodId: period.id,
						periodName: period.name,
						provisional: dataset.provisional,
						configVersion: period.configVersion ?? 1,
						warnings: dataset.warnings,
						finalScore: roundDisplay(
							// A locked but incomplete member has no official total (§10.3).
							own.totalWeightedScore ??
								(dataset.provisional ? own.knownWeightedPartial : null),
						),
						totalWeightedScore: roundDisplay(own.totalWeightedScore),
						knownWeightedPartial: roundDisplay(own.knownWeightedPartial) ?? 0,
						completionPercentage: own.completionPercentage,
						attendancePointsTotal: own.attendancePointsTotal,
						thresholdStatus: own.thresholdStatus,
						components: {
							annualWeighted: roundDisplay(own.annualWeighted),
							monthlyWeighted: roundDisplay(own.monthlyWeighted),
							weeklyWeighted: roundDisplay(own.weeklyWeighted),
							departmentWeighted: roundDisplay(own.departmentWeighted),
							gformWeighted: roundDisplay(own.gformWeighted),
							positionBonus: own.positionBonus,
							externalScoreAverage: roundDisplay(own.externalScoreAverage),
						},
					},
				};
			},
			{ isolationLevel: "repeatable read", accessMode: "read only" },
		);

	let result = await runRead();
	if (!result.found) {
		const ensured = await ensureActiveEvaluationPeriod(db);
		if (ensured) {
			result = await runRead();
		}
	}

	if (!result.found) {
		return {
			mode,
			state: "missing_period" as const,
			periodName: null,
			message: "Periode evaluasi aktif belum ditetapkan.",
		};
	}

	return result.payload;
}

const EVALUATOR_SUBMISSION_ACTIONS = new Set([
	"EVENT_SCORE_SUBMITTED",
	"DEPARTMENT_SCORE_SUBMITTED",
]);

/** Manual scores store the evaluator they were entered on behalf of. */
function withoutEvaluator(state: unknown) {
	if (!state || typeof state !== "object" || !("onBehalfOfUserId" in state))
		return state;
	const { onBehalfOfUserId: _hidden, ...rest } = state;
	return rest;
}

/** Score submissions reveal who evaluated whom (D07: HCO/SUPERADMIN only). */
export function isEvaluatorSubmissionAudit(action: string) {
	return EVALUATOR_SUBMISSION_ACTIONS.has(action);
}

export async function listEvaluationAudits(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationAuditHistorySchema>,
) {
	if (!canViewPreFinalResults(identity))
		fail("FORBIDDEN", "EVALUATION_AUDIT_ACCESS_DENIED");
	const data = auditSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canViewPreFinalResults(live))
				fail("FORBIDDEN", "EVALUATION_AUDIT_ACCESS_DENIED");

			const rows = await tx
				.select()
				.from(evaluationAudits)
				.where(
					and(
						eq(evaluationAudits.evaluationPeriodId, data.evaluationPeriodId),
						data.targetUserId
							? eq(evaluationAudits.targetUserId, data.targetUserId)
							: undefined,
					),
				)
				.orderBy(desc(evaluationAudits.createdAt));

			const names = await getUserDisplayNames(
				tx,
				rows.flatMap((r) => [
					...(r.actorUserId ? [r.actorUserId] : []),
					...(r.targetUserId ? [r.targetUserId] : []),
				]),
			);

			const canSeeEvaluators = canViewCommentsAndEvaluatorIdentity(live);
			return rows.map((row) => {
				const evaluatorIsSecret =
					!canSeeEvaluators || row.targetUserId === live.userId;
				const hideEvaluator =
					isEvaluatorSubmissionAudit(row.action) && evaluatorIsSecret;
				return {
					...row,
					actorUserId: hideEvaluator ? null : row.actorUserId,
					actorName: hideEvaluator
						? null
						: row.actorUserId === null
							? "SYSTEM"
							: (names.get(row.actorUserId) ?? null),
					evaluatorHidden: hideEvaluator,
					beforeState: hideEvaluator ? null : row.beforeState,
					afterState: hideEvaluator
						? null
						: evaluatorIsSecret
							? withoutEvaluator(row.afterState)
							: row.afterState,
					targetName: row.targetUserId
						? (names.get(row.targetUserId) ?? null)
						: null,
				};
			});
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

/**
 * Rekap Tahunan (1 Kepengurusan): aggregates finalized evaluation_result_snapshots
 * across all periods belonging to the same srPeriodId.
 */
export async function getAnnualEvaluationRecap(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof annualRecapSchema>,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	const { srPeriodId } = annualRecapSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

			const canSeeAll = canViewFinalAllMembers(live);
			const periods = await tx
				.select({
					id: evaluationPeriods.id,
					name: evaluationPeriods.name,
					periodKind: evaluationPeriods.periodKind,
					quarterNumber: evaluationPeriods.quarterNumber,
					startsOn: evaluationPeriods.startsOn,
					endsOn: evaluationPeriods.endsOn,
					status: evaluationPeriods.status,
					version: evaluationPeriods.version,
					finalizedAt: evaluationPeriods.finalizedAt,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.srPeriodId, srPeriodId))
				.orderBy(
					asc(evaluationPeriods.quarterNumber),
					asc(evaluationPeriods.startsOn),
					asc(evaluationPeriods.createdAt),
				);

			const finalizedPeriods = periods.filter((p) => p.status === "FINAL");
			const finalizedIds = finalizedPeriods.map((p) => p.id);

			const snapshots = finalizedIds.length
				? await tx
						.select()
						.from(evaluationResultSnapshots)
						.where(
							and(
								inArray(
									evaluationResultSnapshots.evaluationPeriodId,
									finalizedIds,
								),
								canSeeAll
									? undefined
									: eq(evaluationResultSnapshots.targetUserId, live.userId),
							),
						)
				: [];

			const versionByPeriod = new Map(
				finalizedPeriods.map((p) => [p.id, p.version]),
			);
			const currentSnapshots = snapshots.filter(
				(s) => s.version === versionByPeriod.get(s.evaluationPeriodId),
			);

			const memberMap = new Map<
				string,
				{
					userId: string;
					nim: string;
					name: string;
					departmentCode: string;
					positionCode: string;
					buildingCode: string;
					buildingName: string;
					periodScores: Array<{
						evaluationPeriodId: string;
						periodName: string;
						quarterNumber: number | null;
						/** Null = "Belum lengkap", excluded from the sum and average. */
						totalWeightedScore: number | null;
						attendancePointsTotal: number;
					}>;
					cumulativeWeightedScore: number;
					averageWeightedScore: number;
					cumulativeAttendancePoints: number;
				}
			>();

			const periodMetaById = new Map(finalizedPeriods.map((p) => [p.id, p]));
			for (const snap of currentSnapshots) {
				const pMeta = periodMetaById.get(snap.evaluationPeriodId);
				if (!pMeta) continue;
				const entry = memberMap.get(snap.targetUserId) ?? {
					userId: snap.targetUserId,
					nim: snap.snapshotNim,
					name: snap.snapshotName,
					departmentCode: snap.snapshotDepartmentCode,
					positionCode: snap.snapshotPositionCode,
					buildingCode: snap.snapshotBuildingCode,
					buildingName: snap.snapshotBuildingName,
					periodScores: [],
					cumulativeWeightedScore: 0,
					averageWeightedScore: 0,
					cumulativeAttendancePoints: 0,
				};
				entry.periodScores.push({
					evaluationPeriodId: snap.evaluationPeriodId,
					periodName: pMeta.name,
					quarterNumber: pMeta.quarterNumber,
					totalWeightedScore: roundDisplay(snap.totalWeightedScore),
					attendancePointsTotal: roundDisplay(snap.attendancePointsTotal) ?? 0,
				});
				entry.cumulativeWeightedScore += snap.totalWeightedScore ?? 0;
				entry.cumulativeAttendancePoints += snap.attendancePointsTotal;
				memberMap.set(snap.targetUserId, entry);
			}

			const members = [...memberMap.values()]
				.map((m) => ({
					...m,
					scoredPeriods: m.periodScores.filter(
						(p) => p.totalWeightedScore !== null,
					).length,
				}))
				.map((m) => ({
					...m,
					cumulativeWeightedScore: roundDisplay(m.cumulativeWeightedScore) ?? 0,
					averageWeightedScore:
						m.scoredPeriods > 0
							? (roundDisplay(m.cumulativeWeightedScore / m.scoredPeriods) ?? 0)
							: 0,
					cumulativeAttendancePoints:
						roundDisplay(m.cumulativeAttendancePoints) ?? 0,
				}))
				.sort(
					(a, b) =>
						b.cumulativeWeightedScore - a.cumulativeWeightedScore ||
						a.name.localeCompare(b.name, "id"),
				);

			return {
				srPeriodId,
				totalPeriods: periods.length,
				finalizedPeriodsCount: finalizedPeriods.length,
				periods: periods.map((p) => ({
					id: p.id,
					name: p.name,
					periodKind: p.periodKind,
					quarterNumber: p.quarterNumber,
					startsOn: p.startsOn,
					endsOn: p.endsOn,
					status: p.status,
					finalizedAt: p.finalizedAt?.toISOString() ?? null,
				})),
				members,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
