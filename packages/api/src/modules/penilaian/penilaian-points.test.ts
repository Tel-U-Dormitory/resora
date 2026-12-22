import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import * as attendancePublic from "../attendance/attendance.public";
import * as eventsPublic from "../events/events.public";
import * as identityPublic from "../identity/identity.public";
import { calculateFallbackAttendancePoints } from "./penilaian.contracts";
import {
	listAttendancePointsSummary,
	recordAttendanceFallback,
} from "./penilaian-points.service";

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
const rndMember: ActiveIdentity = {
	...hcoMember,
	userId: "rnd-member",
	departmentCode: "RND",
	positionCode: "ANGGOTA",
};

const hcoKadep: ActiveIdentity = {
	...hcoMember,
	userId: "hco-kadep",
	positionCode: "KADEP",
};

let liveIdentity: ActiveIdentity = hcoKadep;
let liveSpy: ReturnType<typeof spyOn>;
let readSpy: ReturnType<typeof spyOn>;
let rosterSpy: ReturnType<typeof spyOn>;
let attendanceSpy: ReturnType<typeof spyOn>;
let scoringEventsSpy: ReturnType<typeof spyOn>;
let scoringInvitesSpy: ReturnType<typeof spyOn>;

beforeEach(() => {
	liveIdentity = hcoKadep;
	liveSpy = spyOn(
		identityPublic,
		"getLiveOperationalIdentity",
	).mockImplementation(async () => liveIdentity);
	readSpy = spyOn(identityPublic, "readOperationalIdentity").mockImplementation(
		async () => liveIdentity,
	);
	rosterSpy = spyOn(
		identityPublic,
		"readSrPeriodEvaluationRoster",
	).mockResolvedValue([
		{
			userId: "rnd-member",
			nim: "2000000001",
			name: "Member RnD",
			isActive: true,
			currentDepartmentCode: "RND",
			currentDepartmentName: "RnD",
			currentPositionCode: "ANGGOTA",
			currentBuildingCode: "A",
			currentBuildingName: "Gedung A",
		},
	]);
	scoringEventsSpy = spyOn(
		eventsPublic,
		"closedEventsForScoring",
	).mockResolvedValue([]);
	scoringInvitesSpy = spyOn(
		eventsPublic,
		"scoringInvitationSnapshots",
	).mockResolvedValue([]);
	attendanceSpy = spyOn(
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
		participants: [
			{
				userId: "rnd-member",
				nim: "2000000001",
				name: "Member RnD",
				currentDepartmentCode: "RND",
				currentDepartmentName: "RnD",
				currentBuildingCode: "A",
				currentBuildingName: "Gedung A",
				events: [],
				attendedCount: 2,
				absentCount: 0,
				eventCount: 2,
				totalPoints: 20,
				maximumPossiblePoints: 20,
				unclassifiedCount: 0,
				scoringStatus: "COMPLETE",
			},
		],
	});
});

afterEach(() => {
	scoringEventsSpy.mockRestore();
	scoringInvitesSpy.mockRestore();
	liveSpy.mockRestore();
	readSpy.mockRestore();
	rosterSpy.mockRestore();
	attendanceSpy.mockRestore();
});

test("calculateFallbackAttendancePoints matches Pedoman §7.2-7.3 including 0.6 factor and configurable Sidak", () => {
	expect(
		calculateFallbackAttendancePoints(
			"RAPAT_ALL_PANITIA",
			"HADIR_TEPAT_WAKTU",
			10,
		),
	).toEqual({ maxPoints: 10, earnedPoints: 10 });
	expect(
		calculateFallbackAttendancePoints(
			"EVENT_SEBAGIAN",
			"TERLAMBAT_DENGAN_IZIN",
			10,
		),
	).toEqual({ maxPoints: 6, earnedPoints: 4.8 });
	expect(
		calculateFallbackAttendancePoints(
			"EVENT_SEBAGIAN",
			"TERLAMBAT_TANPA_IZIN_MAX_15",
			10,
		),
	).toEqual({ maxPoints: 6, earnedPoints: 4.2 });
	expect(
		calculateFallbackAttendancePoints("SIDAK", "TERLAMBAT_DENGAN_IZIN", 8),
	).toEqual({ maxPoints: 8, earnedPoints: 6.4 });
	expect(
		calculateFallbackAttendancePoints("EVENT_BESAR", "IZIN_DI_LUAR_5K", 10),
	).toEqual({ maxPoints: 10, earnedPoints: 3 });
});

test("recordAttendanceFallback enforces HCO and combines with Attendance RESORA points", async () => {
	const deniedDb = { transaction: async () => null } as unknown as Database;
	await expect(
		recordAttendanceFallback(deniedDb, rndMember, {
			evaluationPeriodId: periodId,
			targetUserId: "rnd-member",
			activityType: "SIDAK",
			activityTitle: "Sidak Malam",
			activityDate: "2026-10-10",
			attendanceStatus: "HADIR_TEPAT_WAKTU",
			notes: "Sidak asrama",
		}),
	).rejects.toMatchObject({ code: "FORBIDDEN" });

	let call = 0;
	const tx = {
		select: () => ({
			from: () => ({
				where: () => {
					call++;
					if (call === 1) {
						return {
							for: async () => [
								{
									id: periodId,
									srPeriodId: "sr-p1",
									status: "OPEN",
									sidakMaxPoints: 8,
								},
							],
						};
					}
					return Promise.resolve([]);
				},
			}),
		}),
		insert: () => ({
			values: (val: Record<string, unknown>) => {
				if ("entityType" in val) return Promise.resolve([val]);
				return {
					returning: async () => [{ id: "fb-1", ...val }],
				};
			},
		}),
	};
	const db = {
		transaction: async (run: (t: typeof tx) => unknown) => run(tx),
	} as unknown as Database;

	const created = await recordAttendanceFallback(db, hcoKadep, {
		evaluationPeriodId: periodId,
		targetUserId: "rnd-member",
		activityType: "SIDAK",
		activityTitle: "Sidak Malam",
		activityDate: "2026-10-10",
		attendanceStatus: "HADIR_TEPAT_WAKTU",
		notes: "Sidak asrama",
	});
	expect(created.maxPoints).toBe(8);
	expect(created.earnedPoints).toBe(8);

	// Combined summary in pre-final mode: HCO sees 20 + 8 = 28, regular SR is blocked.
	let readCall = 0;
	const summaryTx = {
		select: () => ({
			from: () => ({
				where: () => {
					readCall++;
					if (readCall === 1) {
						return Promise.resolve([
							{ id: periodId, srPeriodId: "sr-p1", status: "OPEN" },
						]);
					}
					return {
						orderBy: async () => [
							{
								id: "fb-1",
								targetUserId: "rnd-member",
								earnedPoints: 8,
							},
						],
					};
				},
			}),
		}),
	};
	const summaryDb = {
		transaction: async (run: (t: typeof summaryTx) => unknown) =>
			run(summaryTx),
	} as unknown as Database;

	const hcoSummary = await listAttendancePointsSummary(summaryDb, hcoMember, {
		evaluationPeriodId: periodId,
	});
	expect(hcoSummary[0]?.totalAttendancePoints).toBe(28);

	readCall = 0;
	liveIdentity = rndMember;
	await expect(
		listAttendancePointsSummary(summaryDb, rndMember, {
			evaluationPeriodId: periodId,
		}),
	).rejects.toMatchObject({
		code: "FORBIDDEN",
		message: "EVALUATION_PREFINAL_ACCESS_DENIED",
	});
});

test("recordAttendanceFallback needs the attendance right and refuses own points", async () => {
	const input = {
		evaluationPeriodId: periodId,
		targetUserId: "rnd-member",
		activityType: "SIDAK" as const,
		activityTitle: "Sidak Malam",
		activityDate: "2026-10-10",
		attendanceStatus: "HADIR_TEPAT_WAKTU" as const,
		notes: "Sidak asrama",
	};
	const noGrants = {
		select: () => ({
			from: () => ({
				where: () =>
					Object.assign(Promise.resolve([]), { for: async () => [] }),
			}),
		}),
		insert: () => {
			throw new Error("must not insert");
		},
	};
	const db = {
		transaction: async (run: (t: typeof noGrants) => unknown) => run(noGrants),
	} as unknown as Database;

	liveIdentity = hcoMember;
	await expect(
		recordAttendanceFallback(db, hcoMember, input),
	).rejects.toMatchObject({ message: "MANUAL_ACCESS_REQUIRED" });

	liveIdentity = hcoKadep;
	await expect(
		recordAttendanceFallback(db, hcoKadep, {
			...input,
			targetUserId: hcoKadep.userId,
		}),
	).rejects.toMatchObject({ message: "SELF_ATTENDANCE_EDIT_NOT_ALLOWED" });
});

test("recordAttendanceFallback refuses an activity already counted by a RESORA event (no double count)", async () => {
	let call = 0;
	const tx = {
		select: () => ({
			from: () => ({
				where: () => {
					call++;
					if (call === 1)
						return {
							for: async () => [
								{
									id: periodId,
									srPeriodId: "sr-p1",
									status: "OPEN",
									sidakMaxPoints: 10,
								},
							],
						};
					return Promise.resolve([]);
				},
			}),
		}),
		insert: () => {
			throw new Error("must not insert");
		},
	};
	const db = {
		transaction: async (run: (t: typeof tx) => unknown) => run(tx),
	} as unknown as Database;
	scoringEventsSpy.mockResolvedValue([
		{
			eventId: "ev-sidak",
			title: "Sidak Malam",
			scoringMode: "INCLUDED",
			activityClassification: "SIDAK",
		},
	]);
	scoringInvitesSpy.mockResolvedValue([
		{ eventId: "ev-sidak", userId: "rnd-member" },
	]);
	await expect(
		recordAttendanceFallback(db, hcoKadep, {
			evaluationPeriodId: periodId,
			targetUserId: "rnd-member",
			activityType: "SIDAK",
			activityTitle: "Sidak Malam",
			activityDate: "2026-10-10",
			attendanceStatus: "HADIR_TEPAT_WAKTU",
			notes: "Dari backup HCO",
		}),
	).rejects.toMatchObject({
		message: "ATTENDANCE_FALLBACK_COVERED_BY_RESORA_EVENT",
	});
});

test("fallback points keep full precision (Pedoman §13.14)", () => {
	expect(
		calculateFallbackAttendancePoints(
			"EVENT_SEBAGIAN",
			"TERLAMBAT_TANPA_IZIN_MAX_15",
			10,
		).earnedPoints,
	).toBe((7 * 6) / 10);
});
