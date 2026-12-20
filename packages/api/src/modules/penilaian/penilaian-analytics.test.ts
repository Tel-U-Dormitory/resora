import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import { DEFAULT_COMMITTEE_POSITION_CATALOG } from "@resora/db/schema/committee";
import {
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
import { notifyAttendanceDataChanged } from "../../utils/cache-invalidation";
import * as attendancePublic from "../attendance/attendance.public";
import * as committeePublic from "../committee/committee.public";
import * as eventsPublic from "../events/events.public";
import * as identityPublic from "../identity/identity.public";
import {
	exportEvaluationRecapCsv,
	getEvaluationAnalytics,
	getEvaluationDashboardSummary,
	getEvaluationMemberDetail,
	getEvaluationRecapList,
	getOwnEvaluationRecap,
} from "./penilaian-analytics.service";
import {
	getPeriodRecapCacheStats,
	invalidatePeriodRecapCache,
	resetPeriodRecapCacheStats,
} from "./penilaian-cache";

const periodId = "11111111-1111-4111-8111-111111111111";

const hcoMember: ActiveIdentity = {
	userId: "hco-1",
	actor: "SR",
	nim: "1000000001",
	isActive: true,
	mustChangePassword: false,
	isSuperadmin: false,
	departmentCode: "HCO",
	positionCode: "ANGGOTA",
	buildingId: "b-1",
};
const rndKadep: ActiveIdentity = {
	...hcoMember,
	userId: "rnd-kadep",
	nim: "1000000002",
	departmentCode: "RND",
	positionCode: "KADEP",
};
const sr1: ActiveIdentity = {
	...hcoMember,
	userId: "sr-1",
	nim: "0001001",
	departmentCode: "RND",
	positionCode: "ANGGOTA",
};

const finalPeriod = {
	id: periodId,
	srPeriodId: "sr-p1",
	name: "Evaluasi Triwulan 1",
	status: "FINAL" as const,
	version: 1,
	isActive: true,
	performanceThreshold: null,
	finalizedAt: new Date("2026-11-27T10:00:00Z"),
};

const snapshots = [
	{
		id: "snap-1",
		evaluationPeriodId: periodId,
		version: 1,
		targetUserId: "sr-1",
		snapshotNim: "0001001",
		snapshotName: "=CMD|calc",
		snapshotDepartmentCode: "RND",
		snapshotPositionCode: "ANGGOTA",
		snapshotBuildingCode: "A",
		snapshotBuildingName: "Gedung A",
		annualWeighted: 47.5,
		monthlyWeighted: 29,
		weeklyWeighted: 17,
		departmentWeighted: 22.5,
		gformWeighted: 42.5,
		totalWeightedScore: 158.5,
		attendancePointsTotal: 32.2,
		netAdjustmentPoints: 15,
		externalScoreAverage: 42,
		componentBreakdown: { eventBreakdowns: [] },
	},
	{
		id: "snap-2",
		evaluationPeriodId: periodId,
		version: 1,
		targetUserId: "sr-2",
		snapshotNim: "0001002",
		snapshotName: "SR Dua",
		snapshotDepartmentCode: "ADAPTIF",
		snapshotPositionCode: "ANGGOTA",
		snapshotBuildingCode: "B",
		snapshotBuildingName: "Gedung B",
		annualWeighted: 20,
		monthlyWeighted: 10,
		weeklyWeighted: 10,
		departmentWeighted: 20,
		gformWeighted: 40,
		totalWeightedScore: 100,
		attendancePointsTotal: 20,
		netAdjustmentPoints: 0,
		externalScoreAverage: null,
		componentBreakdown: { eventBreakdowns: [] },
	},
];

let liveIdentity: ActiveIdentity = sr1;
let readSpy: ReturnType<typeof spyOn>;
let namesSpy: ReturnType<typeof spyOn>;
let rosterSpy: ReturnType<typeof spyOn>;
let attSpy: ReturnType<typeof spyOn>;
let eventsSpy: ReturnType<typeof spyOn>;
let invitesSpy: ReturnType<typeof spyOn>;
let catalogSpy: ReturnType<typeof spyOn>;

beforeEach(() => {
	resetPeriodRecapCacheStats();
	liveIdentity = sr1;
	readSpy = spyOn(identityPublic, "readOperationalIdentity").mockImplementation(
		async () => liveIdentity,
	);
	namesSpy = spyOn(identityPublic, "getUserDisplayNames").mockResolvedValue(
		new Map([["eval-1", "Evaluator Satu"]]),
	);
	rosterSpy = spyOn(
		identityPublic,
		"readSrPeriodEvaluationRoster",
	).mockResolvedValue([
		{
			userId: "sr-1",
			nim: "0001001",
			name: "=CMD|calc",
			isActive: true,
			currentDepartmentCode: "RND",
			currentDepartmentName: "RnD",
			currentPositionCode: "ANGGOTA",
			currentBuildingCode: "A",
			currentBuildingName: "Gedung A",
		},
		{
			userId: "sr-2",
			nim: "0001002",
			name: "SR Dua",
			isActive: true,
			currentDepartmentCode: "ADAPTIF",
			currentDepartmentName: "Adaptif",
			currentPositionCode: "ANGGOTA",
			currentBuildingCode: "B",
			currentBuildingName: "Gedung B",
		},
	]);
	attSpy = spyOn(
		attendancePublic,
		"readPeriodAttendancePoints",
	).mockResolvedValue({
		period: {
			id: "sr-p1",
			name: "SR 14",
			startsOn: "2026-08-01",
			endsOn: "2027-07-31",
			timeZone: "Asia/Jakarta",
		},
		availableEvents: [],
		events: [],
		participants: [],
	});
	eventsSpy = spyOn(eventsPublic, "readEvents").mockResolvedValue([]);
	invitesSpy = spyOn(
		eventsPublic,
		"invitationSnapshotsForEvents",
	).mockResolvedValue([]);
	catalogSpy = spyOn(
		committeePublic,
		"readCommitteePositionCatalog",
	).mockResolvedValue(
		DEFAULT_COMMITTEE_POSITION_CATALOG.map((item) => ({
			...item,
			isSystemDefault: true,
			isActive: true,
		})),
	);
});

afterEach(() => {
	readSpy.mockRestore();
	namesSpy.mockRestore();
	rosterSpy.mockRestore();
	attSpy.mockRestore();
	eventsSpy.mockRestore();
	invitesSpy.mockRestore();
	catalogSpy.mockRestore();
});

const mockEventScores = [
	{
		id: "es-1",
		evaluationPeriodId: periodId,
		periodEventId: "pe-1",
		evaluatorUserId: "eval-1",
		targetUserId: "sr-1",
		commitment: 90,
		teamwork: 88,
		attitude: 92,
		contribution: 90,
		comment: "Kinerja event sangat baik",
	},
];

const mockDeptScores = [
	{
		id: "ds-1",
		evaluationPeriodId: periodId,
		quarterNumber: 1,
		evaluatorUserId: "eval-1",
		targetUserId: "sr-1",
		commitment: 90,
		teamwork: 90,
		attitude: 90,
		contribution: 90,
		comment: "Catatan departemen rahasia HCO",
	},
];

const mockGform = [
	{
		id: "gf-1",
		evaluationPeriodId: periodId,
		sourceType: "SR_MABA" as const,
		cycleNumber: 1,
		respondentKey: "resp-rahasia",
		respondentRole: "MABA" as const,
		targetUserId: "sr-1",
		totalScore: 85,
		comment: "Sangat membantu di gedung",
	},
];

function makeFinalDb(periodRow: Record<string, unknown> = finalPeriod) {
	const tableData = (table: unknown) => {
		if (table === evaluationPeriods) return [periodRow];
		if (table === evaluationResultSnapshots) return snapshots;
		if (table === evaluationPeriodEvents) return [];
		if (table === evaluationEventScores) return mockEventScores;
		if (table === evaluationDepartmentScores) return mockDeptScores;
		if (table === evaluationAttendanceFallbacks) return [];
		if (table === evaluationPointTransactions) return [];
		if (table === evaluationGformResponses) return mockGform;
		if (table === evaluationAudits) return [];
		return [];
	};
	const tx = {
		select: () => ({
			from: (table: unknown) => ({
				where: () => {
					const rows = tableData(table);
					const promise = Promise.resolve(rows) as Promise<typeof rows> & {
						orderBy: () => Promise<typeof rows>;
					};
					promise.orderBy = async () => rows;
					return promise;
				},
				orderBy: () => ({
					limit: async () => [periodRow],
				}),
			}),
		}),
	};
	return {
		transaction: async (run: (t: typeof tx) => unknown) => run(tx),
	} as unknown as Database;
}

test("A-9: pre-final ownRecap is provisional without evaluator identity/comments, and KADEP sees all-SR pre-final without comments", async () => {
	const openPeriod = {
		...finalPeriod,
		status: "OPEN" as const,
		configVersion: 3,
		finalizedAt: null,
	};

	// Regular SR sees only their own provisional row in recapList, never sr-2.
	liveIdentity = sr1;
	const srPreFinalList = await getEvaluationRecapList(
		makeFinalDb(openPeriod),
		sr1,
		{ evaluationPeriodId: periodId },
	);
	expect(srPreFinalList.provisional).toBe(true);
	expect(srPreFinalList.configVersion).toBe(3);
	expect(srPreFinalList.rows).toHaveLength(1);
	expect(srPreFinalList.rows[0]?.userId).toBe("sr-1");

	// Regular SR still cannot inspect another SR pre-final.
	await expect(
		getEvaluationMemberDetail(makeFinalDb(openPeriod), sr1, {
			evaluationPeriodId: periodId,
			targetUserId: "sr-2",
		}),
	).rejects.toMatchObject({
		code: "FORBIDDEN",
		message: "EVALUATION_TARGET_ACCESS_DENIED",
	});

	// Regular SR ownRecap works before FINAL with provisional: true, completeness %, no evaluator identity/comments.
	const ownPreFinal = await getOwnEvaluationRecap(
		makeFinalDb(openPeriod),
		sr1,
		{ evaluationPeriodId: periodId },
	);
	expect(ownPreFinal.status).toBe("SEMENTARA");
	expect(ownPreFinal.provisional).toBe(true);
	expect(ownPreFinal.completionPercentage).toBe(100);
	expect(ownPreFinal.configVersion).toBe(3);
	expect(ownPreFinal.recap?.totalWeightedScore).toBe(65);
	expect(ownPreFinal.recap?.detailed.evaluatorDetails).toBeNull();

	// KADEP sees pre-final analytics & memberDetail for ALL SR, strictly without evaluator identity/comments.
	liveIdentity = rndKadep;
	const kadepAnalytics = await getEvaluationAnalytics(
		makeFinalDb(openPeriod),
		rndKadep,
		{ evaluationPeriodId: periodId },
	);
	expect(kadepAnalytics.provisional).toBe(true);
	expect(kadepAnalytics.summary.totalSr).toBe(2);

	const kadepPreFinalDetail = await getEvaluationMemberDetail(
		makeFinalDb(openPeriod),
		rndKadep,
		{ evaluationPeriodId: periodId, targetUserId: "sr-1" },
	);
	expect(kadepPreFinalDetail.provisional).toBe(true);
	expect(kadepPreFinalDetail.member.detailed.evaluatorDetails).toBeNull();
});

test("A-9: per-period cache serves repeated live reads and invalidates on period or attendance change", async () => {
	const openPeriod = {
		...finalPeriod,
		status: "OPEN" as const,
		configVersion: 1,
		finalizedAt: null,
	};
	const sharedDb = makeFinalDb(openPeriod);
	liveIdentity = hcoMember;

	await getEvaluationRecapList(sharedDb, hcoMember, {
		evaluationPeriodId: periodId,
	});
	expect(getPeriodRecapCacheStats().misses).toBe(1);
	expect(getPeriodRecapCacheStats().hits).toBe(0);

	await getEvaluationRecapList(sharedDb, hcoMember, {
		evaluationPeriodId: periodId,
	});
	expect(getPeriodRecapCacheStats().hits).toBe(1);

	invalidatePeriodRecapCache(periodId);
	await getEvaluationRecapList(sharedDb, hcoMember, {
		evaluationPeriodId: periodId,
	});
	expect(getPeriodRecapCacheStats().misses).toBe(2);

	notifyAttendanceDataChanged();
	await getEvaluationRecapList(sharedDb, hcoMember, {
		evaluationPeriodId: periodId,
	});
	expect(getPeriodRecapCacheStats().misses).toBe(3);
});

test("finalized recap, detail, and CSV export enforce per-role scope and CSV formula neutralization", async () => {
	liveIdentity = sr1;
	const ownList = await getEvaluationRecapList(makeFinalDb(), sr1, {
		evaluationPeriodId: periodId,
	});
	// Regular SR only sees their own row, never sr-2.
	expect(ownList.rows).toHaveLength(1);
	expect(ownList.rows[0]?.userId).toBe("sr-1");
	expect(ownList.rows[0]?.totalWeightedScore).toBe(158.5);

	await expect(
		getEvaluationMemberDetail(makeFinalDb(), sr1, {
			evaluationPeriodId: periodId,
			targetUserId: "sr-2",
		}),
	).rejects.toMatchObject({
		code: "FORBIDDEN",
		message: "EVALUATION_TARGET_ACCESS_DENIED",
	});

	// Export CSV preserves leading zero in NIM and neutralizes formula injection in name.
	const csv = await exportEvaluationRecapCsv(makeFinalDb(), sr1, {
		evaluationPeriodId: periodId,
	});
	expect(csv.content).toContain(`"'0001001"`);
	expect(csv.content).toContain(`"'=CMD|calc"`);
	expect(csv.content).not.toContain("0001002");

	// KADEP sees final analytics across all SR, without evaluator identity or comments.
	liveIdentity = rndKadep;
	const analytics = await getEvaluationAnalytics(makeFinalDb(), rndKadep, {
		evaluationPeriodId: periodId,
	});
	expect(analytics.summary.totalSr).toBe(2);
	expect(analytics.summary.averageTotalScore).toBe(129.25);

	const kadepDetail = await getEvaluationMemberDetail(makeFinalDb(), rndKadep, {
		evaluationPeriodId: periodId,
		targetUserId: "sr-1",
	});
	expect(kadepDetail.member.detailed.departmentQuarters).toHaveLength(1);
	expect(kadepDetail.member.detailed.evaluatorDetails).toBeNull();

	// HCO sees evaluator names and comments on memberDetail.
	liveIdentity = hcoMember;
	const hcoDetail = await getEvaluationMemberDetail(makeFinalDb(), hcoMember, {
		evaluationPeriodId: periodId,
		targetUserId: "sr-1",
	});
	expect(hcoDetail.member.detailed.evaluatorDetails).not.toBeNull();
	expect(
		hcoDetail.member.detailed.evaluatorDetails?.eventScores[0]?.evaluatorName,
	).toBe("Evaluator Satu");
	expect(
		hcoDetail.member.detailed.evaluatorDetails?.gformResponses[0]?.comment,
	).toBe("Sangat membantu di gedung");

	// Regular SR final ownRecap gets detailed breakdown without evaluator identity/comments.
	liveIdentity = sr1;
	const ownFinal = await getOwnEvaluationRecap(makeFinalDb(), sr1, {
		evaluationPeriodId: periodId,
	});
	expect(ownFinal.status).toBe("FINAL");
	expect(ownFinal.recap?.detailed.departmentQuarters[0]?.rawAverage).toBe(90);
	expect(ownFinal.recap?.detailed.evaluatorDetails).toBeNull();
});

test("dashboardSummary returns personal final score and management summary without client calculation", async () => {
	const makeDashDb = (periodRow: Record<string, unknown> = finalPeriod) => {
		let call = 0;
		const tx = {
			select: () => ({
				from: () => ({
					where: () => {
						call++;
						if (call === 1) {
							return { limit: async () => [periodRow] };
						}
						return Promise.resolve(snapshots);
					},
				}),
			}),
		};
		return {
			transaction: async (run: (t: typeof tx) => unknown) => run(tx),
		} as unknown as Database;
	};

	liveIdentity = sr1;
	const personal = await getEvaluationDashboardSummary(makeDashDb(), sr1, {
		mode: "personal",
	});
	expect(personal).toMatchObject({
		mode: "personal",
		state: "ready",
		finalScore: 158.5,
		completionPercentage: 100,
	});

	liveIdentity = hcoMember;
	const mgmt = await getEvaluationDashboardSummary(makeDashDb(), hcoMember, {
		mode: "management",
	});
	expect(mgmt).toMatchObject({
		mode: "management",
		state: "ready_summary",
		averageScore: 129.25,
		completionPercentage: 100,
		assessedCount: 2,
		unassessedCount: 0,
	});
});
