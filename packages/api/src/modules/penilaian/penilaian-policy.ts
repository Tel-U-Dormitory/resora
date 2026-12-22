import {
	DEFAULT_EVALUATION_RULES_CONFIG,
	DEFAULT_EVALUATION_WEIGHTS_CONFIG,
	type EvaluationEventCategory,
	type EvaluationRulesConfig,
	type EvaluationWeightsConfig,
} from "@resora/db/schema/penilaian";
import type { CommitteeEvaluationScope } from "../committee/committee.public";
import type {
	ActiveIdentity,
	ActiveSrIdentity,
} from "../identity/identity.public";
import {
	canAccessPersonalSr,
	hasSuperadminPrivilege,
	isValidSrAssignment,
} from "../identity/identity.public";

type Identity = ActiveIdentity | null | undefined;

function hasValidSr(identity: Identity): identity is ActiveSrIdentity {
	return (
		canAccessPersonalSr(identity) &&
		isValidSrAssignment(identity.departmentCode, identity.positionCode)
	);
}

export function isActiveValidSr(
	identity: Identity,
): identity is ActiveSrIdentity {
	return hasValidSr(identity);
}

export function isActiveHcoMember(
	identity: Identity,
): identity is ActiveSrIdentity {
	return hasValidSr(identity) && identity.departmentCode === "HCO";
}

export function isKadepHco(identity: Identity) {
	return isActiveHcoMember(identity) && identity.positionCode === "KADEP";
}

export function isIntiMember(identity: Identity) {
	return hasValidSr(identity) && identity.departmentCode === "INTI";
}

export function isStructuralKadep(identity: Identity) {
	return hasValidSr(identity) && identity.positionCode === "KADEP";
}

// A-9: Period governance = Superadmin ∨ KADEP HCO ∨ pemegang hak EVALUATION_SETUP_MANAGE.
export function canManagePeriodGovernance(
	identity: Identity,
	hasSetupGrant = false,
) {
	return (
		hasSuperadminPrivilege(identity) ||
		isKadepHco(identity) ||
		(hasSetupGrant && hasValidSr(identity))
	);
}

// A-11 (22 Des 2026): membuka revisi dan mendelegasikan hak konfigurasi hanya untuk
// KADEP HCO dan Superadmin; pemegang EVALUATION_SETUP_MANAGE tidak termasuk.
export function canOpenEvaluationRevision(identity: Identity) {
	return canManagePeriodGovernance(identity);
}

// D01: Routine HCO operations (view pre-final, GForm imports, attendance fallback).
export function canManageRoutineEvaluation(identity: Identity) {
	return hasSuperadminPrivilege(identity) || isActiveHcoMember(identity);
}

// A-9 (20 Des 2026): Pre-final all-SR recap is visible to HCO, INTI, KADEP, and SUPERADMIN.
// Evaluator identity and raw comments remain restricted to HCO & SUPERADMIN (canViewCommentsAndEvaluatorIdentity).
export function canViewPreFinalResults(identity: Identity) {
	return (
		hasSuperadminPrivilege(identity) ||
		isActiveHcoMember(identity) ||
		isIntiMember(identity) ||
		isStructuralKadep(identity)
	);
}

// FR-EVAL-026/030: All-SR final detail access includes KADEP after FINAL.
export function canViewFinalAllMembers(identity: Identity) {
	return canViewPreFinalResults(identity) || isStructuralKadep(identity);
}

// FR-EVAL-030/033/036 (D07): Raw respondent/evaluator identity and comments are
// restricted to active HCO members and SUPERADMIN (PM decision 2026-11-27).
export function canViewCommentsAndEvaluatorIdentity(identity: Identity) {
	return hasSuperadminPrivilege(identity) || isActiveHcoMember(identity);
}

// FR-EVAL-021/027: Any active SR or authorized viewer can read/export within their scope.
export function canReadPenilaianModule(identity: Identity) {
	return hasSuperadminPrivilege(identity) || hasValidSr(identity);
}

// D03 + FR-EVAL-032: Department evaluation (25%) authorization.
// - Non-KADEP, non-INTI members (SEKDEP/ANGGOTA): assessed by their department's KADEP
//   (so HCO members are assessed by KADEP HCO), with KADEP HCO also permitted as pengelola
//   for non-HCO members if needed.
// - KADEP (including KADEP HCO): assessed by INTI.
// - INTI members: assessed by fellow INTI (non-self).
// - SEKDEP and ANGGOTA never evaluate department scores.
type SrAssignment = { departmentCode: string; positionCode: string };

/**
 * Pure D03 rule shared by authorization and HCO monitoring.
 * - "primary": the evaluator who is expected to fill the evaluation
 *   (own KADEP; KADEP HCO for HCO members; INTI for KADEP; fellow INTI for INTI).
 * - "manager": KADEP HCO, who may also fill it as pengelola (Pedoman §4.1).
 */
export function departmentEvaluatorRole(
	evaluator: SrAssignment,
	target: SrAssignment,
): "primary" | "manager" | null {
	const evaluatorIsInti = evaluator.departmentCode === "INTI";
	const evaluatorIsKadepHco =
		evaluator.departmentCode === "HCO" && evaluator.positionCode === "KADEP";
	if (target.departmentCode === "INTI" || target.positionCode === "KADEP")
		return evaluatorIsInti ? "primary" : null;
	if (target.departmentCode === "HCO")
		return evaluatorIsKadepHco ? "primary" : null;
	if (
		evaluator.positionCode === "KADEP" &&
		evaluator.departmentCode === target.departmentCode
	)
		return "primary";
	return evaluatorIsKadepHco ? "manager" : null;
}

/**
 * Pedoman §4.1/§5.1: a quarterly evaluation period holds exactly one department
 * evaluation and one GForm cycle, so its quarter is fixed by the period itself.
 * Custom (multi-quarter) periods let HCO pick the quarter (summed per §4.3).
 */
export function fixedQuarterForPeriod(period: {
	periodKind: string;
	quarterNumber: number | null;
}): number | null {
	return period.periodKind === "QUARTERLY" ? (period.quarterNumber ?? 1) : null;
}

export function canEvaluateDepartmentTarget(
	evaluator: Identity,
	target: {
		userId: string;
		departmentCode: string;
		positionCode: string;
	},
) {
	if (!hasValidSr(evaluator)) return false;
	if (evaluator.userId === target.userId) return false;
	return departmentEvaluatorRole(evaluator, target) !== null;
}

export type EventRosterParticipant = {
	userId: string;
	committeeDivision: string | null;
	committeePosition: string | null;
};

export const DEFAULT_POSITION_SCOPES: Readonly<
	Record<string, CommitteeEvaluationScope>
> = {
	PIC: "ALL_COMMITTEE",
	KADIV: "OWN_DIVISION",
	WAKADIV: "OWN_DIVISION",
	SEKRE: "PEER_DIVISION",
	BENDAHARA: "PEER_DIVISION",
	ANGGOTA: "PEER_DIVISION",
};

/** Pedoman §3.6: Event Mingguan dinilai oleh PIC, Kadiv, dan anggota (tanpa Wakadiv). */
const WEEKLY_EXCLUDED_EVALUATOR_POSITIONS = new Set(["WAKADIV"]);

function resolveScopeForPosition(
	positionCode: string | null,
	scopeByCode?: ReadonlyMap<string, CommitteeEvaluationScope>,
): CommitteeEvaluationScope {
	if (!positionCode) return "PEER_DIVISION";
	const normalized = positionCode.trim().toUpperCase();
	return (
		scopeByCode?.get(normalized) ??
		DEFAULT_POSITION_SCOPES[normalized] ??
		"PEER_DIVISION"
	);
}

export type EventEvaluatorRoutingOptions = {
	/**
	 * Active Inti SR of the evaluation period. Keputusan PM (11 Des 2026):
	 * PIC/Ketua Pelaksana is assessed by Inti SR, not by fellow committee members.
	 */
	intiUserIds?: ReadonlySet<string>;
	category?: EvaluationEventCategory;
};

function isCommitteeStructuredRoster(
	roster: readonly EventRosterParticipant[],
) {
	return roster.some((member) =>
		Boolean(member.committeePosition && member.committeeDivision),
	);
}

/** Committee lead (PIC) = position whose scope covers the whole committee. */
function isCommitteeLead(
	member: EventRosterParticipant,
	scopeByCode?: ReadonlyMap<string, CommitteeEvaluationScope>,
) {
	return (
		Boolean(member.committeePosition) &&
		resolveScopeForPosition(member.committeePosition, scopeByCode) ===
			"ALL_COMMITTEE"
	);
}

/**
 * Automated event evaluator routing (Pedoman §3.4–§3.6 + HCO position catalog).
 * - Committee events route targets strictly by position scope and division:
 *   PIC (ALL_COMMITTEE) -> all other committee members;
 *   KADIV/WAKADIV (OWN_DIVISION) -> all other members in same division (+ optional peers);
 *   SEKRE/BENDAHARA/ANGGOTA (PEER_DIVISION) -> same-division peers/Kadiv (when enabled).
 *   PIC itself is assessed only by Inti SR (`options.intiUserIds`), who need not
 *   be on the event roster.
 *   Event Mingguan: WAKADIV does not evaluate (Pedoman §3.6).
 * - Non-committee SR events default to all-participants peer evaluation (non-self).
 */
export function resolveEventEvaluatorTargets(
	evaluatorUserId: string,
	roster: readonly EventRosterParticipant[],
	scopeByCode?: ReadonlyMap<string, CommitteeEvaluationScope>,
	rules: Partial<EvaluationRulesConfig> = DEFAULT_EVALUATION_RULES_CONFIG,
	options: EventEvaluatorRoutingOptions = {},
): {
	targetUserIds: string[];
	roleScope: CommitteeEvaluationScope | "GENERAL_PARTICIPANT" | "INTI_SR";
	positionCode: string | null;
	divisionName: string | null;
} {
	const committeeStructured = isCommitteeStructuredRoster(roster);
	const isInti = options.intiUserIds?.has(evaluatorUserId) ?? false;
	// PIC targets reserved for Inti SR on committee events.
	const leadTargetIds = committeeStructured
		? roster
				.filter(
					(member) =>
						member.userId !== evaluatorUserId &&
						isCommitteeLead(member, scopeByCode),
				)
				.map((member) => member.userId)
		: [];
	const leadSet = new Set(leadTargetIds);
	const evaluator = roster.find((member) => member.userId === evaluatorUserId);

	if (!evaluator) {
		return isInti && leadTargetIds.length > 0
			? {
					targetUserIds: leadTargetIds,
					roleScope: "INTI_SR",
					positionCode: null,
					divisionName: null,
				}
			: {
					targetUserIds: [],
					roleScope: "NONE",
					positionCode: null,
					divisionName: null,
				};
	}

	const others = roster.filter((member) => member.userId !== evaluatorUserId);

	if (!committeeStructured || !evaluator.committeePosition) {
		const targets = others
			.map((member) => member.userId)
			.filter((id) => !leadSet.has(id));
		return {
			targetUserIds: isInti
				? [...new Set([...targets, ...leadTargetIds])]
				: targets,
			roleScope: "GENERAL_PARTICIPANT",
			positionCode: evaluator.committeePosition,
			divisionName: evaluator.committeeDivision,
		};
	}

	const scope = resolveScopeForPosition(
		evaluator.committeePosition,
		scopeByCode,
	);
	const peerSameDivision =
		rules.committeePeerSameDivision ??
		DEFAULT_EVALUATION_RULES_CONFIG.committeePeerSameDivision;
	const kadivPeers =
		rules.kadivEvaluatesPeers ??
		DEFAULT_EVALUATION_RULES_CONFIG.kadivEvaluatesPeers;
	const excludedForCategory =
		options.category === "WEEKLY" &&
		WEEKLY_EXCLUDED_EVALUATOR_POSITIONS.has(
			evaluator.committeePosition.trim().toUpperCase(),
		);

	let targets: EventRosterParticipant[] = [];
	if (excludedForCategory) {
		targets = [];
	} else if (scope === "ALL_COMMITTEE") {
		targets = others;
	} else if (scope === "OWN_DIVISION") {
		targets = others.filter((member) => {
			if (
				evaluator.committeeDivision &&
				member.committeeDivision === evaluator.committeeDivision
			) {
				return true;
			}
			if (kadivPeers && member.committeePosition) {
				const memberScope = resolveScopeForPosition(
					member.committeePosition,
					scopeByCode,
				);
				return (
					memberScope === "OWN_DIVISION" || memberScope === "ALL_COMMITTEE"
				);
			}
			return false;
		});
	} else if (scope === "PEER_DIVISION") {
		targets = peerSameDivision
			? others.filter(
					(member) =>
						Boolean(evaluator.committeeDivision) &&
						member.committeeDivision === evaluator.committeeDivision,
				)
			: [];
	}

	const routed = targets
		.map((member) => member.userId)
		.filter((id) => !leadSet.has(id));
	return {
		targetUserIds: isInti
			? [...new Set([...routed, ...leadTargetIds])]
			: routed,
		roleScope: scope,
		positionCode: evaluator.committeePosition,
		divisionName: evaluator.committeeDivision,
	};
}

export function buildEventEvaluationMatrix(
	roster: readonly EventRosterParticipant[],
	scopeByCode?: ReadonlyMap<string, CommitteeEvaluationScope>,
	rules: Partial<EvaluationRulesConfig> = DEFAULT_EVALUATION_RULES_CONFIG,
	options: EventEvaluatorRoutingOptions = {},
) {
	const targetsByEvaluator = new Map<string, string[]>();
	const evaluatorsByTarget = new Map<string, string[]>();

	for (const member of roster) {
		evaluatorsByTarget.set(member.userId, []);
	}

	const rosterIds = new Set(roster.map((member) => member.userId));
	const evaluatorIds = [
		...rosterIds,
		...[...(options.intiUserIds ?? [])].filter((id) => !rosterIds.has(id)),
	];
	for (const evaluatorId of evaluatorIds) {
		const { targetUserIds } = resolveEventEvaluatorTargets(
			evaluatorId,
			roster,
			scopeByCode,
			rules,
			options,
		);
		if (targetUserIds.length === 0 && !rosterIds.has(evaluatorId)) continue;
		targetsByEvaluator.set(evaluatorId, targetUserIds);
		for (const targetId of targetUserIds) {
			const list = evaluatorsByTarget.get(targetId) ?? [];
			list.push(evaluatorId);
			evaluatorsByTarget.set(targetId, list);
		}
	}

	return { targetsByEvaluator, evaluatorsByTarget };
}

const ANNUAL_CATEGORY_PATTERN = /\b(tahunan|annual)\b/i;
const MONTHLY_CATEGORY_PATTERN = /\b(bulanan|monthly)\b/i;
const WEEKLY_CATEGORY_PATTERN = /\b(mingguan|weekly)\b/i;

/**
 * A-9 automatic event category derivation:
 * Only REGULAR_EVENT activities can be mapped to KPI event categories.
 * Rapat/Sidak are attendance-only activities. Regular events matching explicit
 * cadence keywords derive ANNUAL/MONTHLY/WEEKLY automatically; all others stay
 * uncategorized (excluded from scoring and reported).
 */
export function deriveEventEvaluationCategory(event: {
	title: string;
	committeeName?: string | null;
	activityClassification?: string | null;
	/** Chosen when the event was made; keywords are only the fallback. */
	evaluationCategory?: EvaluationEventCategory | "NONE" | null;
}): EvaluationEventCategory | null {
	if (
		event.activityClassification &&
		event.activityClassification !== "REGULAR_EVENT"
	) {
		return null;
	}
	if (event.evaluationCategory === "NONE") return null;
	if (event.evaluationCategory) return event.evaluationCategory;
	const haystack = `${event.title} ${event.committeeName ?? ""}`;
	if (ANNUAL_CATEGORY_PATTERN.test(haystack)) return "ANNUAL";
	if (MONTHLY_CATEGORY_PATTERN.test(haystack)) return "MONTHLY";
	if (WEEKLY_CATEGORY_PATTERN.test(haystack)) return "WEEKLY";
	return null;
}

export function jakartaTodayIso(now = new Date()): string {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Jakarta",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(now);
}

export function isCustomEvaluationWeights(
	weights: EvaluationWeightsConfig | null | undefined,
): boolean {
	if (!weights) return false;
	const eps = 1e-6;
	return (
		Math.abs(weights.annual - DEFAULT_EVALUATION_WEIGHTS_CONFIG.annual) > eps ||
		Math.abs(weights.monthly - DEFAULT_EVALUATION_WEIGHTS_CONFIG.monthly) >
			eps ||
		Math.abs(weights.weekly - DEFAULT_EVALUATION_WEIGHTS_CONFIG.weekly) > eps ||
		Math.abs(
			weights.department - DEFAULT_EVALUATION_WEIGHTS_CONFIG.department,
		) > eps ||
		Math.abs(weights.gform - DEFAULT_EVALUATION_WEIGHTS_CONFIG.gform) > eps
	);
}

/** Splits an ISO YYYY-MM-DD SR tenure range into 4 contiguous quarters (T1-T4). */
export function splitSrPeriodIntoQuarters(
	startsOn: string,
	endsOn: string,
	srPeriodName: string,
) {
	const start = new Date(`${startsOn}T00:00:00.000Z`);
	const end = new Date(`${endsOn}T00:00:00.000Z`);
	const dayMs = 86_400_000;
	const totalDays = Math.max(
		4,
		Math.floor((end.getTime() - start.getTime()) / dayMs) + 1,
	);
	const labels = ["Triwulan I", "Triwulan II", "Triwulan III", "Triwulan IV"];
	const quarters: Array<{
		name: string;
		quarterNumber: number;
		startsOn: string;
		endsOn: string;
	}> = [];

	for (let i = 0; i < 4; i++) {
		const startOffset = Math.floor((i * totalDays) / 4);
		const endOffset =
			i === 3 ? totalDays - 1 : Math.floor(((i + 1) * totalDays) / 4) - 1;
		const qStart = new Date(start.getTime() + startOffset * dayMs);
		const qEnd = new Date(
			start.getTime() + Math.max(startOffset, endOffset) * dayMs,
		);
		quarters.push({
			name: `Evaluasi ${labels[i]} ${srPeriodName}`,
			quarterNumber: i + 1,
			startsOn: qStart.toISOString().slice(0, 10),
			endsOn: qEnd.toISOString().slice(0, 10),
		});
	}
	return quarters;
}
