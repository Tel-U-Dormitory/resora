import {
	DEFAULT_EVALUATION_WEIGHTS_CONFIG,
	type EvaluationWeightsConfig,
} from "@resora/db/schema/penilaian";
import type { EvaluationReadinessStatus } from "./penilaian.contracts";
import type { PositionBonusItem } from "./penilaian-bonus";

export type IndicatorInput = {
	commitment: number;
	teamwork: number;
	communication: number;
	contribution: number;
};

export type EventScoreInput = IndicatorInput & {
	id: string;
	periodEventId: string;
	evaluatorUserId: string;
	targetUserId: string;
};

export type DepartmentScoreInput = IndicatorInput & {
	id: string;
	quarterNumber: number;
	evaluatorUserId: string;
	targetUserId: string;
};

export type GformResponseInput = {
	sourceType: "SR_MABA" | "EXTERNAL_ASUS_DITMAWA";
	cycleNumber: number;
	targetUserId: string;
	/** 0–100 per response, whatever the question count (Pedoman §5.3). */
	normalizedScore: number;
};

export type PeriodEventConfigInput = {
	periodEventId: string;
	eventId: string;
	title: string;
	category: "ANNUAL" | "MONTHLY" | "WEEKLY";
	isMandatory: boolean;
	rosterUserIds: string[];
	evaluationClosesAt?: Date | null;
	/** Per-target expected evaluator userIds computed by committee/division policy. */
	expectedEvaluatorsByTarget?: ReadonlyMap<string, readonly string[]>;
};

export type RosterTargetInput = {
	userId: string;
	nim: string;
	name: string;
	departmentCode: string;
	positionCode: string;
	buildingCode: string;
	buildingName: string;
};

/**
 * LENGKAP: semua penilai wajib sudah mengisi.
 * PARSIAL_SETELAH_TENGGAT: tenggat lewat, dihitung dari penilai sah yang mengisi.
 * BELUM_LENGKAP: masih ada penilai wajib yang belum mengisi.
 * TANPA_PENILAI: tidak ada penilai yang ditetapkan untuk target ini (Pedoman §13.9:
 * tidak boleh dianggap 0 maupun dianggap lengkap).
 */
export type EventComponentStatus =
	| "LENGKAP"
	| "PARSIAL_SETELAH_TENGGAT"
	| "BELUM_LENGKAP"
	| "TANPA_PENILAI";

export type MemberEventBreakdown = {
	periodEventId: string;
	eventId: string;
	title: string;
	category: "ANNUAL" | "MONTHLY" | "WEEKLY";
	weight: number;
	isMandatory: boolean;
	expectedEvaluators: number;
	submittedEvaluators: number;
	missingEvaluatorUserIds: string[];
	isPartialAfterDeadline: boolean;
	/** Rows from users who are not valid evaluators for this target (ignored). */
	ignoredScoreCount: number;
	status: EventComponentStatus;
	rawAverage: number | null;
	weightedScore: number | null;
	isComplete: boolean;
};

export type UncategorizedEventReport = {
	eventId: string;
	title: string;
	startsAt: string;
	reason: "UNCATEGORIZED";
};

export type MemberEvaluationCalculation = {
	target: RosterTargetInput;
	eventBreakdowns: MemberEventBreakdown[];
	annualWeighted: number | null;
	monthlyWeighted: number | null;
	weeklyWeighted: number | null;
	departmentScoreAverage: number | null;
	departmentWeighted: number | null;
	gformScoreAverage: number | null;
	gformWeighted: number | null;
	/** Pedoman §8/§10.1: sum of position bonuses, unweighted and always known. */
	positionBonus: number;
	positionBonuses: PositionBonusItem[];
	totalWeightedScore: number | null;
	knownWeightedPartial: number;
	completionPercentage: number;
	attendancePointsTotal: number;
	resoraAttendancePoints: number;
	fallbackAttendancePoints: number;
	externalScoreAverage: number | null;
	externalResponseCount: number;
	missingComponents: string[];
	isComplete: boolean;
	thresholdStatus: "MEMENUHI_STANDAR" | "PERLU_PENINGKATAN" | null;
};

export function indicatorMean(input: IndicatorInput): number {
	return (
		(input.commitment +
			input.teamwork +
			input.communication +
			input.contribution) /
		4
	);
}

function sumKnown(values: Array<number | null>): number {
	return values.reduce<number>((acc, v) => acc + (v ?? 0), 0);
}

export function calculatePeriodEvaluations(params: {
	periodStatus: "OPEN" | "FINAL" | "REVISING";
	performanceThreshold: number | null;
	weightsConfig?: EvaluationWeightsConfig;
	allowPostDeadlinePartial?: boolean;
	/** The period is being locked, so every event is past its deadline (§10.3). */
	evaluationClosed?: boolean;
	/**
	 * Periode triwulanan = satu penilaian Departemen dan satu siklus GForm
	 * (Pedoman §4.1, §5.1: evaluasi tiap 3 bulan). Semua baris diperlakukan
	 * sebagai satu kelompok sehingga bobot tidak terhitung berulang.
	 */
	singleQuarterPeriod?: boolean;
	/** Period-level warnings (e.g. unclassified attendance); never block display (A-9). */
	periodBlockers?: string[];
	/** Evaluatable events that did not match any category rule and are excluded from scoring. */
	uncategorizedEvents?: UncategorizedEventReport[];
	now?: Date;
	roster: RosterTargetInput[];
	periodEvents: PeriodEventConfigInput[];
	eventScores: EventScoreInput[];
	departmentScores: DepartmentScoreInput[];
	gformResponses: GformResponseInput[];
	positionBonuses?: ReadonlyMap<string, PositionBonusItem[]>;
	/** Committees whose finished events have no main event, so no bonus. */
	committeesWithoutMainEvent?: string[];
	attendanceByUserId: Map<
		string,
		{ resoraPoints: number; fallbackPoints: number }
	>;
}) {
	const allowPostDeadlinePartial = params.allowPostDeadlinePartial ?? true;
	const singleQuarter = params.singleQuarterPeriod ?? false;
	const periodBlockers = params.periodBlockers ?? [];
	const uncategorizedEvents = params.uncategorizedEvents ?? [];
	const now = params.now ?? new Date();
	const weightsConfig: EvaluationWeightsConfig = {
		annual:
			params.weightsConfig?.annual ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG.annual,
		monthly:
			params.weightsConfig?.monthly ??
			DEFAULT_EVALUATION_WEIGHTS_CONFIG.monthly,
		weekly:
			params.weightsConfig?.weekly ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG.weekly,
		department:
			params.weightsConfig?.department ??
			DEFAULT_EVALUATION_WEIGHTS_CONFIG.department,
		gform:
			params.weightsConfig?.gform ?? DEFAULT_EVALUATION_WEIGHTS_CONFIG.gform,
	};
	const weightByCategory: Record<"ANNUAL" | "MONTHLY" | "WEEKLY", number> = {
		ANNUAL: weightsConfig.annual,
		MONTHLY: weightsConfig.monthly,
		WEEKLY: weightsConfig.weekly,
	};
	const departmentWeight = weightsConfig.department;
	const gformWeight = weightsConfig.gform;
	const eventRosterSets = new Map(
		params.periodEvents.map((pe) => [
			pe.periodEventId,
			new Set(pe.rosterUserIds),
		]),
	);

	const eventScoresByKey = new Map<string, EventScoreInput[]>();
	for (const score of params.eventScores) {
		const key = `${score.periodEventId}::${score.targetUserId}`;
		const list = eventScoresByKey.get(key) ?? [];
		list.push(score);
		eventScoresByKey.set(key, list);
	}

	const deptScoresByUser = new Map<string, DepartmentScoreInput[]>();
	for (const score of params.departmentScores) {
		const list = deptScoresByUser.get(score.targetUserId) ?? [];
		list.push(score);
		deptScoresByUser.set(score.targetUserId, list);
	}

	const gformByUser = new Map<string, GformResponseInput[]>();
	const externalByUser = new Map<string, GformResponseInput[]>();
	for (const resp of params.gformResponses) {
		const map = resp.sourceType === "SR_MABA" ? gformByUser : externalByUser;
		const list = map.get(resp.targetUserId) ?? [];
		list.push(resp);
		map.set(resp.targetUserId, list);
	}

	const members: MemberEvaluationCalculation[] = params.roster.map((target) => {
		const missingComponents: string[] = [];
		const eventBreakdowns: MemberEventBreakdown[] = [];

		for (const pe of params.periodEvents) {
			const rosterSet = eventRosterSets.get(pe.periodEventId);
			if (!rosterSet?.has(target.userId)) continue;

			// Pedoman §3.3: only *valid* evaluators count — the routed evaluator set.
			const expectedList =
				pe.expectedEvaluatorsByTarget?.get(target.userId) ??
				[...rosterSet].filter((id) => id !== target.userId);
			const expectedSet = new Set(expectedList);
			const allRows =
				eventScoresByKey.get(`${pe.periodEventId}::${target.userId}`) ?? [];
			const submitted = allRows.filter((row) =>
				expectedSet.has(row.evaluatorUserId),
			);
			const submittedEvaluatorSet = new Set(
				submitted.map((item) => item.evaluatorUserId),
			);
			const missingEvaluatorUserIds = expectedList.filter(
				(id) => !submittedEvaluatorSet.has(id),
			);
			const expectedEvaluators = expectedList.length;
			const isPastDeadline =
				params.evaluationClosed === true ||
				(pe.evaluationClosesAt instanceof Date &&
					now.getTime() > pe.evaluationClosesAt.getTime());
			const isPartialAfterDeadline =
				allowPostDeadlinePartial &&
				isPastDeadline &&
				submitted.length >= 1 &&
				missingEvaluatorUserIds.length > 0;
			const weight = weightByCategory[pe.category];

			let status: EventComponentStatus;
			if (expectedEvaluators === 0) status = "TANPA_PENILAI";
			else if (missingEvaluatorUserIds.length === 0) status = "LENGKAP";
			else if (isPartialAfterDeadline) status = "PARSIAL_SETELAH_TENGGAT";
			else status = "BELUM_LENGKAP";
			const isComplete =
				status === "LENGKAP" || status === "PARSIAL_SETELAH_TENGGAT";

			const rawAverage = isComplete
				? submitted.reduce((sum, item) => sum + indicatorMean(item), 0) /
					submitted.length
				: null;
			if (!isComplete && pe.isMandatory) {
				missingComponents.push(
					status === "TANPA_PENILAI"
						? `Event ${pe.category}: ${pe.title} (belum ada penilai yang ditetapkan)`
						: `Event ${pe.category}: ${pe.title}`,
				);
			}
			eventBreakdowns.push({
				periodEventId: pe.periodEventId,
				eventId: pe.eventId,
				title: pe.title,
				category: pe.category,
				weight,
				isMandatory: pe.isMandatory,
				expectedEvaluators,
				submittedEvaluators: submitted.length,
				missingEvaluatorUserIds,
				isPartialAfterDeadline: status === "PARSIAL_SETELAH_TENGGAT",
				ignoredScoreCount: allRows.length - submitted.length,
				status,
				rawAverage,
				weightedScore: rawAverage === null ? null : rawAverage * weight,
				isComplete,
			});
		}

		// Pedoman §2/§3: weight each event separately, then sum. An incomplete
		// mandatory event makes the category unknown (never 0, §13.9); an
		// incomplete optional event is left out.
		const byCategory = (cat: "ANNUAL" | "MONTHLY" | "WEEKLY") => {
			const rows = eventBreakdowns.filter((b) => b.category === cat);
			if (rows.some((b) => b.isMandatory && !b.isComplete)) return null;
			return rows.reduce((sum, b) => sum + (b.weightedScore ?? 0), 0);
		};

		const annualWeighted = byCategory("ANNUAL");
		const monthlyWeighted = byCategory("MONTHLY");
		const weeklyWeighted = byCategory("WEEKLY");

		// Department evaluation (25%, Pedoman §4): one value per quarter, weighted
		// and summed across quarters (§4.3). A quarterly period is one quarter.
		const deptRows = deptScoresByUser.get(target.userId) ?? [];
		let departmentScoreAverage: number | null = null;
		let departmentWeighted: number | null = null;
		if (deptRows.length === 0) {
			missingComponents.push("Penilaian Departemen (25%)");
		} else {
			const byQuarter = Map.groupBy(deptRows, (row) =>
				singleQuarter ? 1 : row.quarterNumber,
			);
			const quarterMeans = [...byQuarter.values()].map(
				(qRows) =>
					qRows.reduce((sum, item) => sum + indicatorMean(item), 0) /
					qRows.length,
			);
			departmentScoreAverage =
				quarterMeans.reduce((sum, val) => sum + val, 0) / quarterMeans.length;
			departmentWeighted = quarterMeans.reduce(
				(sum, val) => sum + val * departmentWeight,
				0,
			);
		}

		// GForm SR/Maba (50%, Pedoman §5.4–5.5): mean of valid responses * 0.50.
		const gformRows = gformByUser.get(target.userId) ?? [];
		let gformScoreAverage: number | null = null;
		let gformWeighted: number | null = null;
		if (gformRows.length === 0) {
			missingComponents.push("Impor GForm SR & Maba (50%)");
		} else {
			const byCycle = Map.groupBy(gformRows, (row) =>
				singleQuarter ? 1 : row.cycleNumber,
			);
			const cycleMeans = [...byCycle.values()].map(
				(cRows) =>
					cRows.reduce((sum, item) => sum + item.normalizedScore, 0) /
					cRows.length,
			);
			gformScoreAverage =
				cycleMeans.reduce((sum, val) => sum + val, 0) / cycleMeans.length;
			gformWeighted = cycleMeans.reduce(
				(sum, val) => sum + val * gformWeight,
				0,
			);
		}

		// Pedoman §8.2: never part of completeness, never capped.
		const positionBonuses = params.positionBonuses?.get(target.userId) ?? [];
		const positionBonus = positionBonuses.reduce(
			(sum, item) => sum + item.points,
			0,
		);

		const isComplete = missingComponents.length === 0;
		const totalWeightedScore =
			isComplete &&
			annualWeighted !== null &&
			monthlyWeighted !== null &&
			weeklyWeighted !== null &&
			departmentWeighted !== null &&
			gformWeighted !== null
				? annualWeighted +
					monthlyWeighted +
					weeklyWeighted +
					departmentWeighted +
					gformWeighted +
					positionBonus
				: null;
		if (isComplete && totalWeightedScore === null) {
			// Invariant: a complete member always has a total (guards B1).
			throw new Error("EVALUATION_COMPLETE_WITHOUT_TOTAL");
		}

		const knownWeightedPartial =
			sumKnown(eventBreakdowns.map((b) => b.weightedScore)) +
			(departmentWeighted ?? 0) +
			(gformWeighted ?? 0) +
			positionBonus;

		const mandatoryEvents = eventBreakdowns.filter((b) => b.isMandatory);
		const completedMandatoryEvents = mandatoryEvents.filter(
			(b) => b.isComplete,
		).length;
		const totalRequiredComponents = mandatoryEvents.length + 2;
		const completedRequiredComponents =
			completedMandatoryEvents +
			(deptRows.length > 0 ? 1 : 0) +
			(gformRows.length > 0 ? 1 : 0);
		const completionPercentage =
			Math.round(
				(completedRequiredComponents / totalRequiredComponents) * 1000,
			) / 10;

		const attendance = params.attendanceByUserId.get(target.userId) ?? {
			resoraPoints: 0,
			fallbackPoints: 0,
		};
		const externalRows = externalByUser.get(target.userId) ?? [];
		const externalScoreAverage = externalRows.length
			? externalRows.reduce((sum, row) => sum + row.normalizedScore, 0) /
				externalRows.length
			: null;

		const thresholdStatus =
			params.performanceThreshold !== null && totalWeightedScore !== null
				? totalWeightedScore >= params.performanceThreshold
					? ("MEMENUHI_STANDAR" as const)
					: ("PERLU_PENINGKATAN" as const)
				: null;

		return {
			target,
			eventBreakdowns,
			annualWeighted,
			monthlyWeighted,
			weeklyWeighted,
			departmentScoreAverage,
			departmentWeighted,
			gformScoreAverage,
			gformWeighted,
			positionBonus,
			positionBonuses,
			totalWeightedScore,
			knownWeightedPartial,
			completionPercentage,
			resoraAttendancePoints: attendance.resoraPoints,
			fallbackAttendancePoints: attendance.fallbackPoints,
			// Pedoman §13.14: full precision here; rounding happens only in display.
			attendancePointsTotal:
				attendance.resoraPoints + attendance.fallbackPoints,
			externalScoreAverage,
			externalResponseCount: externalRows.length,
			missingComponents,
			isComplete,
			thresholdStatus,
		};
	});

	let readinessStatus: EvaluationReadinessStatus;
	if (params.periodStatus === "FINAL") {
		readinessStatus = "FINAL";
	} else if (
		params.roster.length === 0 ||
		(params.periodEvents.length === 0 &&
			params.departmentScores.length === 0 &&
			params.gformResponses.length === 0)
	) {
		readinessStatus = "BELUM_TERSEDIA";
	} else if (
		periodBlockers.length === 0 &&
		members.every((m) => m.isComplete)
	) {
		readinessStatus = "SIAP_DIFINALISASI";
	} else {
		readinessStatus = "BELUM_LENGKAP";
	}

	const withoutMainEvent = params.committeesWithoutMainEvent ?? [];
	const warnings = [
		...periodBlockers,
		...(withoutMainEvent.length > 0
			? [
					`${withoutMainEvent.length} kepanitiaan belum punya event utama sehingga bonus jabatannya belum dihitung (${withoutMainEvent
						.slice(0, 3)
						.join(", ")}${withoutMainEvent.length > 3 ? ", …" : ""})`,
				]
			: []),
		...(uncategorizedEvents.length > 0
			? [
					`${uncategorizedEvents.length} event kegiatan belum terkategori dan tidak dihitung dalam skor (${uncategorizedEvents
						.slice(0, 3)
						.map((event) => event.title)
						.join(", ")}${uncategorizedEvents.length > 3 ? ", …" : ""})`,
				]
			: []),
	];

	return {
		readinessStatus,
		assessedCount: members.filter((m) => m.isComplete).length,
		unassessedCount: members.filter((m) => !m.isComplete).length,
		totalRosterCount: members.length,
		weightsConfig,
		warnings,
		periodBlockers,
		uncategorizedEvents,
		members,
	};
}
