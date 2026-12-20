import { expect, test } from "bun:test";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import { calculatePeriodEvaluations } from "./penilaian-calculator";
import {
	buildEventEvaluationMatrix,
	canApprovePointTransaction,
	canEvaluateDepartmentTarget,
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	canProposePointTransaction,
	canViewCommentsAndEvaluatorIdentity,
	canViewFinalAllMembers,
	canViewPreFinalResults,
	deriveEventEvaluationCategory,
	isCustomEvaluationWeights,
	resolveEventEvaluatorTargets,
	splitSrPeriodIntoQuarters,
} from "./penilaian-policy";

function makeSr(
	overrides: Partial<Extract<ActiveIdentity, { actor: "SR" }>> = {},
): Extract<ActiveIdentity, { actor: "SR" }> {
	return {
		userId: "sr-1",
		actor: "SR",
		nim: "1000000001",
		isActive: true,
		mustChangePassword: false,
		isSuperadmin: false,
		departmentCode: "RND",
		positionCode: "ANGGOTA",
		buildingId: "b-1",
		...overrides,
	};
}

const hcoKadep = makeSr({
	userId: "hco-kadep",
	departmentCode: "HCO",
	positionCode: "KADEP",
});
const hcoMember = makeSr({
	userId: "hco-member",
	departmentCode: "HCO",
	positionCode: "ANGGOTA",
});
const intiKetum = makeSr({
	userId: "inti-ketum",
	departmentCode: "INTI",
	positionCode: "KETUM",
});
const rndKadep = makeSr({
	userId: "rnd-kadep",
	departmentCode: "RND",
	positionCode: "KADEP",
});
const rndSekdep = makeSr({
	userId: "rnd-sekdep",
	departmentCode: "RND",
	positionCode: "SEKDEP",
});
const rndMember = makeSr({
	userId: "rnd-member",
	departmentCode: "RND",
	positionCode: "ANGGOTA",
});
const systemAdmin: ActiveIdentity = {
	userId: "sysadmin",
	actor: "SYSTEM_ADMIN",
	username: "sysadmin",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin: true,
};

test("governance vs routine HCO capabilities follow D01 & A-9 EVALUATION_SETUP_MANAGE", () => {
	expect(canManagePeriodGovernance(hcoKadep)).toBe(true);
	expect(canManagePeriodGovernance(systemAdmin)).toBe(true);
	expect(canManagePeriodGovernance(hcoMember)).toBe(false);
	expect(canManagePeriodGovernance(intiKetum)).toBe(false);
	expect(canManagePeriodGovernance(rndKadep)).toBe(false);
	expect(canManagePeriodGovernance(rndMember, true)).toBe(true);
	expect(canManagePeriodGovernance(rndMember, false)).toBe(false);

	expect(canManageRoutineEvaluation(hcoMember)).toBe(true);
	expect(canManageRoutineEvaluation(hcoKadep)).toBe(true);
	expect(canManageRoutineEvaluation(systemAdmin)).toBe(true);
	expect(canManageRoutineEvaluation(intiKetum)).toBe(false);
	expect(canManageRoutineEvaluation(rndKadep)).toBe(false);
});

test("pre-final, final, and comment visibility enforce privacy, D07 & A-9 KADEP pre-final access", () => {
	expect(canViewPreFinalResults(hcoMember)).toBe(true);
	expect(canViewPreFinalResults(intiKetum)).toBe(true);
	expect(canViewPreFinalResults(systemAdmin)).toBe(true);
	// A-9 (20 Des 2026): KADEP can see pre-final all-SR recap without evaluator identity/comments.
	expect(canViewPreFinalResults(rndKadep)).toBe(true);
	expect(canViewPreFinalResults(rndMember)).toBe(false);

	expect(canViewFinalAllMembers(rndKadep)).toBe(true);
	expect(canViewFinalAllMembers(rndSekdep)).toBe(false);
	expect(canViewFinalAllMembers(rndMember)).toBe(false);

	// FR-EVAL-036 / D07 confirmed: active HCO and SUPERADMIN view comments/raw identities; others cannot.
	expect(canViewCommentsAndEvaluatorIdentity(hcoMember)).toBe(true);
	expect(canViewCommentsAndEvaluatorIdentity(hcoKadep)).toBe(true);
	expect(canViewCommentsAndEvaluatorIdentity(systemAdmin)).toBe(true);
	expect(canViewCommentsAndEvaluatorIdentity(intiKetum)).toBe(false);
	expect(canViewCommentsAndEvaluatorIdentity(rndKadep)).toBe(false);
});

test("deriveEventEvaluationCategory maps cadence rules and leaves non-matching or non-event activities uncategorized", () => {
	expect(
		deriveEventEvaluationCategory({
			title: "Dies Natalis Tahunan Asrama",
			activityClassification: "REGULAR_EVENT",
		}),
	).toBe("ANNUAL");
	expect(
		deriveEventEvaluationCategory({
			title: "Kajian Bulanan Gedung",
			activityClassification: "REGULAR_EVENT",
		}),
	).toBe("MONTHLY");
	expect(
		deriveEventEvaluationCategory({
			title: "Senam Mingguan Bersama",
			activityClassification: "REGULAR_EVENT",
		}),
	).toBe("WEEKLY");
	expect(
		deriveEventEvaluationCategory({
			title: "Bakti Sosial Asrama",
			activityClassification: "REGULAR_EVENT",
		}),
	).toBeNull();
	expect(
		deriveEventEvaluationCategory({
			title: "Rapat Mingguan Departemen",
			activityClassification: "RAPAT_DEPARTEMEN",
		}),
	).toBeNull();
	expect(
		deriveEventEvaluationCategory({
			title: "Sidak Bulanan",
			activityClassification: "SIDAK",
		}),
	).toBeNull();
});

test("point transactions follow FR-EVAL-035 proposer and approver roles", () => {
	expect(canProposePointTransaction(rndKadep)).toBe(true);
	expect(canProposePointTransaction(hcoKadep)).toBe(true);
	expect(canProposePointTransaction(systemAdmin)).toBe(true);
	expect(canProposePointTransaction(rndSekdep)).toBe(false);
	expect(canProposePointTransaction(rndMember)).toBe(false);

	expect(canApprovePointTransaction(hcoMember)).toBe(true);
	expect(canApprovePointTransaction(intiKetum)).toBe(true);
	expect(canApprovePointTransaction(systemAdmin)).toBe(true);
	expect(canApprovePointTransaction(rndKadep)).toBe(false);
});

test("department evaluation matrix enforces D03 and FR-EVAL-032", () => {
	const rndTarget = {
		userId: "rnd-member",
		departmentCode: "RND",
		positionCode: "ANGGOTA",
	};
	const rndKadepTarget = {
		userId: "rnd-kadep",
		departmentCode: "RND",
		positionCode: "KADEP",
	};
	const hcoMemberTarget = {
		userId: "hco-member",
		departmentCode: "HCO",
		positionCode: "ANGGOTA",
	};
	const hcoKadepTarget = {
		userId: "hco-kadep",
		departmentCode: "HCO",
		positionCode: "KADEP",
	};
	const intiWaketumTarget = {
		userId: "inti-waketum",
		departmentCode: "INTI",
		positionCode: "WAKETUM",
	};

	// Regular member: own KADEP and KADEP HCO can evaluate; SEKDEP/ANGGOTA/other KADEP cannot.
	expect(canEvaluateDepartmentTarget(rndKadep, rndTarget)).toBe(true);
	expect(canEvaluateDepartmentTarget(hcoKadep, rndTarget)).toBe(true);
	expect(canEvaluateDepartmentTarget(rndSekdep, rndTarget)).toBe(false);
	expect(canEvaluateDepartmentTarget(hcoMember, rndTarget)).toBe(false);
	expect(
		canEvaluateDepartmentTarget(
			makeSr({
				userId: "adaptif-kadep",
				departmentCode: "ADAPTIF",
				positionCode: "KADEP",
			}),
			rndTarget,
		),
	).toBe(false);

	// HCO member: only KADEP HCO (not self, not non-KADEP HCO, not other KADEP).
	expect(canEvaluateDepartmentTarget(hcoKadep, hcoMemberTarget)).toBe(true);
	expect(canEvaluateDepartmentTarget(hcoMember, hcoMemberTarget)).toBe(false);
	expect(canEvaluateDepartmentTarget(rndKadep, hcoMemberTarget)).toBe(false);

	// KADEP (including KADEP HCO): assessed by INTI, never self or other KADEP.
	expect(canEvaluateDepartmentTarget(intiKetum, rndKadepTarget)).toBe(true);
	expect(canEvaluateDepartmentTarget(intiKetum, hcoKadepTarget)).toBe(true);
	expect(canEvaluateDepartmentTarget(rndKadep, rndKadepTarget)).toBe(false);
	expect(canEvaluateDepartmentTarget(hcoKadep, hcoKadepTarget)).toBe(false);

	// INTI: assessed by fellow INTI (non-self).
	expect(canEvaluateDepartmentTarget(intiKetum, intiWaketumTarget)).toBe(true);
	expect(
		canEvaluateDepartmentTarget(intiKetum, {
			userId: "inti-ketum",
			departmentCode: "INTI",
			positionCode: "KETUM",
		}),
	).toBe(false);
	expect(canEvaluateDepartmentTarget(systemAdmin, rndTarget)).toBe(false);
});

test("committee event evaluator routing follows PIC, KADIV, same-division peers, and custom scopes", () => {
	const roster = [
		{ userId: "pic", committeeDivision: "Inti", committeePosition: "PIC" },
		{
			userId: "kadiv-acara",
			committeeDivision: "Acara",
			committeePosition: "KADIV",
		},
		{
			userId: "anggota-acara-1",
			committeeDivision: "Acara",
			committeePosition: "ANGGOTA",
		},
		{
			userId: "anggota-acara-2",
			committeeDivision: "Acara",
			committeePosition: "SEKRE",
		},
		{
			userId: "kadiv-log",
			committeeDivision: "Logistik",
			committeePosition: "KADIV",
		},
		{
			userId: "anggota-log",
			committeeDivision: "Logistik",
			committeePosition: "ANGGOTA",
		},
	];

	expect(
		resolveEventEvaluatorTargets("pic", roster).targetUserIds.sort(),
	).toEqual([
		"anggota-acara-1",
		"anggota-acara-2",
		"anggota-log",
		"kadiv-acara",
		"kadiv-log",
	]);
	expect(
		resolveEventEvaluatorTargets("kadiv-acara", roster).targetUserIds.sort(),
	).toEqual(["anggota-acara-1", "anggota-acara-2"]);
	expect(
		resolveEventEvaluatorTargets(
			"anggota-acara-1",
			roster,
		).targetUserIds.sort(),
	).toEqual(["anggota-acara-2", "kadiv-acara"]);
	expect(
		resolveEventEvaluatorTargets("anggota-acara-1", roster, undefined, {
			committeePeerSameDivision: false,
		}).targetUserIds,
	).toEqual([]);

	const customRoster = [
		{
			userId: "koord",
			committeeDivision: "Inti",
			committeePosition: "KOORD_LAP",
		},
		{
			userId: "anggota-1",
			committeeDivision: "Acara",
			committeePosition: "ANGGOTA",
		},
	];
	const customScopeMap = new Map([["KOORD_LAP", "ALL_COMMITTEE" as const]]);
	expect(
		resolveEventEvaluatorTargets("koord", customRoster, customScopeMap)
			.targetUserIds,
	).toEqual(["anggota-1"]);

	const generalRoster = [
		{ userId: "a", committeeDivision: null, committeePosition: null },
		{ userId: "b", committeeDivision: null, committeePosition: null },
		{ userId: "c", committeeDivision: null, committeePosition: null },
	];
	expect(
		resolveEventEvaluatorTargets("a", generalRoster).targetUserIds.sort(),
	).toEqual(["b", "c"]);
});

test("post-deadline completeness computes average from valid evaluators (>=1) without blocking or zeroing", () => {
	const target = {
		userId: "staff",
		nim: "3",
		name: "Staff",
		departmentCode: "RND",
		positionCode: "ANGGOTA",
		buildingCode: "A",
		buildingName: "Gedung A",
	};
	const eventRoster = [
		{ userId: "pic", committeeDivision: "Inti", committeePosition: "PIC" },
		{ userId: "kadiv", committeeDivision: "Acara", committeePosition: "KADIV" },
		{
			userId: "staff",
			committeeDivision: "Acara",
			committeePosition: "ANGGOTA",
		},
	];
	const matrix = buildEventEvaluationMatrix(eventRoster);
	const pastDeadline = new Date("2026-10-01T00:00:00.000Z");
	const afterDeadline = new Date("2026-10-05T00:00:00.000Z");

	const result = calculatePeriodEvaluations({
		periodStatus: "OPEN",
		performanceThreshold: null,
		allowPostDeadlinePartial: true,
		now: afterDeadline,
		roster: [target],
		periodEvents: [
			{
				periodEventId: "pe-1",
				eventId: "ev-1",
				title: "Event Tahunan",
				category: "ANNUAL",
				isMandatory: true,
				rosterUserIds: ["pic", "kadiv", "staff"],
				evaluationClosesAt: pastDeadline,
				expectedEvaluatorsByTarget: matrix.evaluatorsByTarget,
			},
		],
		eventScores: [
			{
				id: "s1",
				periodEventId: "pe-1",
				evaluatorUserId: "pic",
				targetUserId: "staff",
				commitment: 80,
				teamwork: 80,
				attitude: 80,
				contribution: 80,
			},
		],
		departmentScores: [
			{
				id: "d1",
				quarterNumber: 1,
				evaluatorUserId: "kadiv",
				targetUserId: "staff",
				commitment: 90,
				teamwork: 90,
				attitude: 90,
				contribution: 90,
			},
		],
		gformResponses: [
			{
				sourceType: "SR_MABA",
				cycleNumber: 1,
				targetUserId: "staff",
				totalScore: 80,
			},
		],
		attendanceByUserId: new Map(),
		adjustmentsByUserId: new Map(),
	});

	const staffCalc = result.members[0]!;
	expect(staffCalc.isComplete).toBe(true);
	expect(staffCalc.eventBreakdowns[0]?.isPartialAfterDeadline).toBe(true);
	expect(staffCalc.eventBreakdowns[0]?.missingEvaluatorUserIds).toEqual([
		"kadiv",
	]);
	expect(staffCalc.annualWeighted).toBe(20);
	expect(result.readinessStatus).toBe("SIAP_DIFINALISASI");

	const zeroResult = calculatePeriodEvaluations({
		periodStatus: "OPEN",
		performanceThreshold: null,
		allowPostDeadlinePartial: true,
		now: afterDeadline,
		roster: [target],
		periodEvents: [
			{
				periodEventId: "pe-1",
				eventId: "ev-1",
				title: "Event Tahunan",
				category: "ANNUAL",
				isMandatory: true,
				rosterUserIds: ["pic", "kadiv", "staff"],
				evaluationClosesAt: pastDeadline,
				expectedEvaluatorsByTarget: matrix.evaluatorsByTarget,
			},
		],
		eventScores: [],
		departmentScores: [],
		gformResponses: [],
		attendanceByUserId: new Map(),
		adjustmentsByUserId: new Map(),
	});
	expect(zeroResult.members[0]?.isComplete).toBe(false);
	expect(zeroResult.members[0]?.annualWeighted).toBeNull();
});

test("quarter generator splits 1-year SR period into 4 contiguous quarters and detects custom weights", () => {
	const quarters = splitSrPeriodIntoQuarters(
		"2026-08-01",
		"2027-07-31",
		"SR 14",
	);
	expect(quarters).toHaveLength(4);
	expect(quarters[0]?.startsOn).toBe("2026-08-01");
	expect(quarters[3]?.endsOn).toBe("2027-07-31");
	expect(quarters.map((q) => q.quarterNumber)).toEqual([1, 2, 3, 4]);
	expect(
		isCustomEvaluationWeights({
			annual: 0.25,
			monthly: 0.1,
			weekly: 0.1,
			department: 0.25,
			gform: 0.5,
		}),
	).toBe(false);
	expect(
		isCustomEvaluationWeights({
			annual: 0.3,
			monthly: 0.1,
			weekly: 0.1,
			department: 0.25,
			gform: 0.5,
		}),
	).toBe(true);
});
