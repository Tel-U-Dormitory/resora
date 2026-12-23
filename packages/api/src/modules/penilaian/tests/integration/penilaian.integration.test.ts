import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb, type Database } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import {
	attendanceAdjustments,
	attendanceRecords,
	attendanceSessions,
} from "@resora/db/schema/attendance";
import { user } from "@resora/db/schema/auth";
import { broadcasts } from "@resora/db/schema/broadcast";
import { committeeBonusAudits } from "@resora/db/schema/committee";
import { eventParticipants, events } from "@resora/db/schema/events";
import {
	buildings,
	srPeriodMemberships,
	srPeriods,
	srProfiles,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import {
	evaluationPeriodEvents,
	evaluationPeriods,
	evaluationResultSnapshots,
} from "@resora/db/schema/penilaian";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { reconcileEvaluationPeriods } from "../../../../application/evaluation-schedule";
import { appRouter } from "../../../../routers";
import { assertEvaluationDateUnlocked } from "../../penilaian-bonus";
import {
	getPeriodRecapCacheStats,
	resetPeriodRecapCacheStats,
} from "../../penilaian-cache";

function scratchTarget(value: string) {
	const url = new URL(value);
	if (
		!["postgres:", "postgresql:"].includes(url.protocol) ||
		url.hostname !== "127.0.0.1" ||
		url.pathname !== "/resora_test_penilaian" ||
		!url.username ||
		!url.port ||
		url.search ||
		url.hash
	)
		throw Error("EXPLICIT_EMPTY_LOOPBACK_PENILAIAN_DATABASE_REQUIRED");
	return url;
}

test("penilaian integration guard refuses remote, ambiguous and existing operational database targets", () => {
	for (const value of [
		"invalid",
		"postgresql://test@remote:5432/resora_test_penilaian",
		"postgresql://test@127.0.0.1/resora_test_penilaian",
		"postgresql://test@127.0.0.1:5432/postgres",
		"postgresql://test@127.0.0.1:5432/resora_test_penilaian?host=remote",
	])
		expect(() => scratchTarget(value)).toThrow();
});

const target = process.env.RESORA_PENILAIAN_TEST_DB_URL;

(target ? describe : describe.skip)(
	"penilaian end-to-end on verified disposable PostgreSQL",
	() => {
		let db: Database;
		const prefix = `syn-pen-${randomUUID().slice(0, 8)}`;
		const ids = {
			superadmin: `${prefix}-superadmin`,
			hcoKadep: `${prefix}-hco-kadep`,
			intiKetum: `${prefix}-inti-ketum`,
			intiWaketum: `${prefix}-inti-waketum`,
			rndKadep: `${prefix}-rnd-kadep`,
			rndSekdep: `${prefix}-rnd-sekdep`,
			rndMember: `${prefix}-rnd-member`,
		};

		function makeCaller(userId: string) {
			return appRouter.createCaller({
				db,
				session: { user: { id: userId } },
			} as never);
		}

		let srPeriodId: string;
		let eventId: string;

		beforeAll(async () => {
			if (!target) return;
			scratchTarget(target);
			db = createDb({ DATABASE_URL: target, DB_POOL_MAX: 5 });
			await migrate(db, {
				migrationsFolder: resolve(
					import.meta.dir,
					"../../../../../../db/src/migrations",
				),
			});
			await seedOrganization(db);

			const [building] = await db
				.select()
				.from(buildings)
				.where(eq(buildings.code, "A"));
			if (!building) throw Error("FIXTURE_BUILDING_A_MISSING");

			await db.transaction(async (tx) => {
				await tx.insert(user).values([
					{
						id: ids.superadmin,
						name: "Superadmin Sintetis",
						email: `${ids.superadmin}@synthetic.invalid`,
						username: "pen.superadmin",
					},
					{
						id: ids.hcoKadep,
						name: "Kadep HCO Sintetis",
						email: `${ids.hcoKadep}@synthetic.invalid`,
						username: "9901000001",
					},
					{
						id: ids.intiKetum,
						name: "Ketum Inti Sintetis",
						email: `${ids.intiKetum}@synthetic.invalid`,
						username: "9901000002",
					},
					{
						id: ids.intiWaketum,
						name: "Waketum Inti Sintetis",
						email: `${ids.intiWaketum}@synthetic.invalid`,
						username: "9901000006",
					},
					{
						id: ids.rndKadep,
						name: "Kadep RND Sintetis",
						email: `${ids.rndKadep}@synthetic.invalid`,
						username: "9901000003",
					},
					{
						id: ids.rndSekdep,
						name: "Sekdep RND Sintetis",
						email: `${ids.rndSekdep}@synthetic.invalid`,
						username: "9901000004",
					},
					{
						id: ids.rndMember,
						name: "Anggota RND Sintetis",
						email: `${ids.rndMember}@synthetic.invalid`,
						username: "9901000005",
					},
				]);

				await tx.insert(userProfiles).values(
					Object.entries(ids).map(([key, userId]) => ({
						userId,
						actor:
							key === "superadmin"
								? ("SYSTEM_ADMIN" as const)
								: ("SR" as const),
						mustChangePassword: false,
						isActive: true,
					})),
				);

				await tx.insert(systemPrivileges).values({
					userId: ids.superadmin,
					privilegeCode: "SUPERADMIN",
				});

				await tx.insert(srProfiles).values([
					{
						userId: ids.hcoKadep,
						departmentCode: "HCO",
						positionCode: "KADEP",
						buildingId: building.id,
					},
					{
						userId: ids.intiKetum,
						departmentCode: "INTI",
						positionCode: "KETUM",
						buildingId: building.id,
					},
					{
						userId: ids.intiWaketum,
						departmentCode: "INTI",
						positionCode: "WAKETUM",
						buildingId: building.id,
					},
					{
						userId: ids.rndKadep,
						departmentCode: "RND",
						positionCode: "KADEP",
						buildingId: building.id,
					},
					{
						userId: ids.rndSekdep,
						departmentCode: "RND",
						positionCode: "SEKDEP",
						buildingId: building.id,
					},
					{
						userId: ids.rndMember,
						departmentCode: "RND",
						positionCode: "ANGGOTA",
						buildingId: building.id,
					},
				]);

				const [srP] = await tx
					.insert(srPeriods)
					.values({
						name: `${prefix}-tenure`,
						startsOn: "2026-07-01",
						endsOn: "2027-06-30",
					})
					.returning();
				if (!srP) throw Error("FIXTURE_SR_PERIOD_FAILED");
				srPeriodId = srP.id;

				const srMemberList = [
					ids.hcoKadep,
					ids.intiKetum,
					ids.intiWaketum,
					ids.rndKadep,
					ids.rndSekdep,
					ids.rndMember,
				];
				await tx
					.insert(srPeriodMemberships)
					.values(srMemberList.map((userId) => ({ userId, periodId: srP.id })));

				const startsAt = new Date("2026-09-10T09:00:00Z");
				const closedAt = new Date("2026-09-10T12:00:00Z");
				const [evt] = await tx
					.insert(events)
					.values({
						title: `${prefix}-annual-event`,
						createdByUserId: ids.hcoKadep,
						startsAt,
						endsAt: new Date("2026-09-10T11:30:00Z"),
						status: "CLOSED",
						visibility: "VISIBLE",
						attendanceScoringMode: "INCLUDED",
						organizationContext: "SR",
						publishedAt: new Date("2026-09-09T09:00:00Z"),
						closedAt,
						rosterCriteria: {
							allSr: true,
							exclude: [],
							include: [],
							individuals: [],
							inti: false,
							kadep: false,
							departments: [],
						},
					})
					.returning();
				if (!evt) throw Error("FIXTURE_EVENT_FAILED");
				eventId = evt.id;

				const [sess] = await tx
					.insert(attendanceSessions)
					.values({
						internalEventId: evt.id,
						centerLat: 0,
						centerLng: 0,
						status: "CLOSED",
						activatedAt: startsAt,
						closedAt,
						lateGraceMinutes: 15,
					})
					.returning();
				if (!sess) throw Error("FIXTURE_SESSION_FAILED");

				const srEntries = [
					{
						userId: ids.hcoKadep,
						nim: "9901000001",
						name: "Kadep HCO Sintetis",
						dept: "HCO",
						pos: "KADEP",
					},
					{
						userId: ids.intiKetum,
						nim: "9901000002",
						name: "Ketum Inti Sintetis",
						dept: "INTI",
						pos: "KETUM",
					},
					{
						userId: ids.intiWaketum,
						nim: "9901000006",
						name: "Waketum Inti Sintetis",
						dept: "INTI",
						pos: "WAKETUM",
					},
					{
						userId: ids.rndKadep,
						nim: "9901000003",
						name: "Kadep RND Sintetis",
						dept: "RND",
						pos: "KADEP",
					},
					{
						userId: ids.rndSekdep,
						nim: "9901000004",
						name: "Sekdep RND Sintetis",
						dept: "RND",
						pos: "SEKDEP",
					},
					{
						userId: ids.rndMember,
						nim: "9901000005",
						name: "Anggota RND Sintetis",
						dept: "RND",
						pos: "ANGGOTA",
					},
				];
				await tx.insert(eventParticipants).values(
					srEntries.map((s) => ({
						eventId: evt.id,
						userId: s.userId,
						nim: s.nim,
						name: s.name,
						departmentCode: s.dept,
						positionCode: s.pos,
						buildingId: building.id,
						buildingCode: building.code,
						buildingName: building.name,
						committeeDivision: "Inti",
						committeePosition: "ANGGOTA" as const,
					})),
				);
				await tx.insert(attendanceRecords).values({
					sessionId: sess.id,
					userId: ids.rndMember,
					timingClass: "ON_TIME",
					source: "MANUAL" as const,
					recordedByUserId: ids.hcoKadep,
					attendanceAt: startsAt,
					manualReason: "Synthetic seed attendance",
				});
			});
		});

		afterAll(async () => {
			if (db) await db.$client.end();
		});

		test("evaluation tables enforce RLS and append-only audit triggers in PostgreSQL", async () => {
			const rls = await db.execute<{
				relname: string;
				relrowsecurity: boolean;
			}>(
				sql`SELECT relname, relrowsecurity FROM pg_class WHERE relname LIKE 'evaluation_%' AND relkind = 'r' ORDER BY relname`,
			);
			// 9 foundation tables + 3 custom-form tables + 1 sheet-sources table.
			expect(rls.rows.length).toBe(13);
			for (const row of rls.rows) {
				expect(row.relrowsecurity).toBe(true);
			}
		});

		test("A-9: automatic active period derivation is idempotent, audited as SYSTEM, and supports dynamic setup/recalculation/cache", async () => {
			resetPeriodRecapCacheStats();
			const hcoCaller = makeCaller(ids.hcoKadep);
			const rndKadepCaller = makeCaller(ids.rndKadep);
			const rndSekdepCaller = makeCaller(ids.rndSekdep);
			const rndMemberCaller = makeCaller(ids.rndMember);

			// 1. Auto-period: calling listPeriods with zero evaluation periods derives 4 quarters from active SR tenure.
			const [firstList, secondList] = await Promise.all([
				rndMemberCaller.penilaian.listPeriods(),
				hcoCaller.penilaian.listPeriods(),
			]);
			expect(firstList).toHaveLength(4);
			expect(secondList).toHaveLength(4);
			const activeAuto = secondList.find((p) => p.isActive);
			expect(activeAuto).toBeDefined();
			expect(activeAuto?.configVersion).toBe(1);

			// Audited as SYSTEM (actorUserId = null -> actorName = "SYSTEM").
			const autoAudits = await hcoCaller.penilaian.auditHistory({
				evaluationPeriodId: activeAuto!.id,
			});
			expect(
				autoAudits.some(
					(a) =>
						a.action === "PERIOD_AUTO_GENERATED" &&
						a.actorUserId === null &&
						a.actorName === "SYSTEM",
				),
			).toBe(true);

			// 2. Auto event category derivation & uncategorized event reporting + periodBlockers as warnings.
			const activeStarts = new Date(`${activeAuto!.startsOn}T09:00:00Z`);
			const activeEnds = new Date(`${activeAuto!.startsOn}T11:00:00Z`);
			const [building] = await db
				.select()
				.from(buildings)
				.where(eq(buildings.code, "A"));
			let weeklyAutoEventId = "";
			let uncategorizedEventId = "";
			await db.transaction(async (tx) => {
				const [weeklyEvt] = await tx
					.insert(events)
					.values({
						title: `${prefix} Olahraga Mingguan Asrama`,
						createdByUserId: ids.hcoKadep,
						startsAt: activeStarts,
						endsAt: activeEnds,
						status: "CLOSED",
						visibility: "VISIBLE",
						attendanceScoringMode: null, // Triggers periodBlockers warning without blocking display.
						activityClassification: "REGULAR_EVENT",
						organizationContext: "SR",
						publishedAt: activeStarts,
						closedAt: activeEnds,
						rosterCriteria: {
							allSr: true,
							exclude: [],
							include: [],
							individuals: [],
							inti: false,
							kadep: false,
							departments: [],
						},
					})
					.returning();
				weeklyAutoEventId = weeklyEvt!.id;

				const [uncatEvt] = await tx
					.insert(events)
					.values({
						title: `${prefix} Bakti Sosial Bersama`,
						createdByUserId: ids.hcoKadep,
						startsAt: activeStarts,
						endsAt: activeEnds,
						status: "CLOSED",
						visibility: "VISIBLE",
						attendanceScoringMode: "INCLUDED",
						activityClassification: "REGULAR_EVENT",
						organizationContext: "SR",
						publishedAt: activeStarts,
						closedAt: activeEnds,
						rosterCriteria: {
							allSr: true,
							exclude: [],
							include: [],
							individuals: [],
							inti: false,
							kadep: false,
							departments: [],
						},
					})
					.returning();
				uncategorizedEventId = uncatEvt!.id;

				for (const evtId of [weeklyAutoEventId, uncategorizedEventId]) {
					await tx.insert(attendanceSessions).values({
						internalEventId: evtId,
						centerLat: 0,
						centerLng: 0,
						status: "CLOSED",
						activatedAt: activeStarts,
						closedAt: activeEnds,
						lateGraceMinutes: 15,
					});
					await tx.insert(eventParticipants).values([
						{
							eventId: evtId,
							userId: ids.rndMember,
							nim: "9901000005",
							name: "Anggota RND Sintetis",
							departmentCode: "RND",
							positionCode: "ANGGOTA",
							buildingCode: building!.code,
							buildingName: building!.name,
						},
						{
							eventId: evtId,
							userId: ids.rndKadep,
							nim: "9901000003",
							name: "Kadep RND Sintetis",
							departmentCode: "RND",
							positionCode: "KADEP",
							buildingCode: building!.code,
							buildingName: building!.name,
						},
					]);
				}
			});

			// Without manual setup, myEventTasks auto-categorizes the weekly event as WEEKLY.
			const tasks = await rndKadepCaller.penilaian.myEventTasks({
				evaluationPeriodId: activeAuto!.id,
			});
			expect(
				tasks.some(
					(t) => t.eventId === weeklyAutoEventId && t.category === "WEEKLY",
				),
			).toBe(true);
			expect(tasks.some((t) => t.eventId === uncategorizedEventId)).toBe(false);

			// Pre-final ownRecap is provisional, shows warnings & uncategorizedEvents without blocking display.
			const ownBefore = await rndMemberCaller.penilaian.ownRecap({});
			expect(ownBefore.status).toBe("SEMENTARA");
			expect(ownBefore.provisional).toBe(true);
			expect(ownBefore.completionPercentage).toBe(0);
			expect(ownBefore.periodBlockers.length).toBeGreaterThan(0);
			expect(
				ownBefore.uncategorizedEvents.some(
					(e) => e.eventId === uncategorizedEventId,
				),
			).toBe(true);
			expect(ownBefore.recap?.detailed.evaluatorDetails).toBeNull();

			// KADEP sees all-SR pre-final recap without evaluator identity/comments.
			const kadepPreFinal = await rndKadepCaller.penilaian.recapList({
				evaluationPeriodId: activeAuto!.id,
			});
			expect(kadepPreFinal.provisional).toBe(true);
			expect(kadepPreFinal.rows).toHaveLength(6);

			// Repeated live read hits per-period cache.
			const hitsBefore = getPeriodRecapCacheStats().hits;
			await hcoCaller.penilaian.recapList({
				evaluationPeriodId: activeAuto!.id,
			});
			expect(getPeriodRecapCacheStats().hits).toBeGreaterThan(hitsBefore);

			// 3. Submit department score -> single next request immediately reflects new score & higher completeness!
			await rndKadepCaller.penilaian.submitDepartmentScore({
				evaluationPeriodId: activeAuto!.id,
				quarterNumber: activeAuto!.quarterNumber ?? 1,
				targetUserId: ids.rndMember,
				commitment: 80,
				teamwork: 80,
				communication: 80,
				contribution: 80,
				comment: "Catatan rahasia departemen",
			});

			const ownAfterScore = await rndMemberCaller.penilaian.ownRecap({});
			expect(ownAfterScore.provisional).toBe(true);
			expect(ownAfterScore.completionPercentage).toBeGreaterThan(0);
			expect(ownAfterScore.recap?.departmentWeighted).toBe(20); // 80 * 0.25 default
			expect(ownAfterScore.recap?.detailed.evaluatorDetails).toBeNull();

			// KADEP detail on rndMember also strips evaluator identity & comments.
			const kadepDetail = await rndKadepCaller.penilaian.memberDetail({
				evaluationPeriodId: activeAuto!.id,
				targetUserId: ids.rndMember,
			});
			expect(kadepDetail.member.departmentWeighted).toBe(20);
			expect(kadepDetail.member.detailed.evaluatorDetails).toBeNull();

			// 4. A-11: non-HCO SR cannot hold EVALUATION_SETUP_MANAGE; after rndSekdep temporarily joins HCO it can -> change weights -> single request reflects new weighted score & configVersion!
			await expect(
				rndSekdepCaller.penilaian.updatePeriodConfig({
					evaluationPeriodId: activeAuto!.id,
					weightsConfig: {
						annual: 0.25,
						monthly: 0.1,
						weekly: 0.1,
						department: 0.4,
						gform: 0.5,
					},
					reason: "Harus ditolak sebelum diberi hak",
				}),
			).rejects.toThrow();

			const grantSetup = () =>
				hcoCaller.identity.setAccountPermission({
					userId: ids.rndSekdep,
					permissionCode: "EVALUATION_SETUP_MANAGE",
					enabled: true,
				});
			await expect(grantSetup()).rejects.toThrow(
				"PERMISSION_TARGET_INELIGIBLE",
			);
			await db.execute(
				sql`UPDATE sr_profiles SET department_code='HCO' WHERE user_id=${ids.rndSekdep}`,
			);
			await grantSetup();
			const sekdepCaps = await rndSekdepCaller.penilaian.myCapabilities();
			expect(sekdepCaps.canManageEvaluationSetup).toBe(true);
			expect(sekdepCaps.canManageGovernance).toBe(true);
			expect(sekdepCaps.canOpenRevision).toBe(false);
			expect(sekdepCaps.canDelegateSetup).toBe(false);
			await expect(
				rndSekdepCaller.penilaian.openRevision({
					evaluationPeriodId: activeAuto!.id,
					reason: "Pemegang hak konfigurasi harus ditolak",
				}),
			).rejects.toThrow("HCO_KADEP_OR_SUPERADMIN_REQUIRED");

			// Hak lama yang masih tersimpan tidak berlaku bagi SR di luar HCO.
			const moveSekdep = (code: string) =>
				db.execute(
					sql`UPDATE sr_profiles SET department_code=${code} WHERE user_id=${ids.rndSekdep}`,
				);
			await moveSekdep("RND");
			expect(
				(await rndSekdepCaller.penilaian.myCapabilities())
					.canManageEvaluationSetup,
			).toBe(false);
			await expect(
				rndSekdepCaller.penilaian.updatePeriodConfig({
					evaluationPeriodId: activeAuto!.id,
					weightsConfig: {
						annual: 0.25,
						monthly: 0.1,
						weekly: 0.1,
						department: 0.4,
						gform: 0.5,
					},
					reason: "Hak lama SR non-HCO harus ditolak",
				}),
			).rejects.toThrow("HCO_KADEP_OR_SUPERADMIN_REQUIRED");
			await moveSekdep("HCO");

			const updatedPeriod = await rndSekdepCaller.penilaian.updatePeriodConfig({
				evaluationPeriodId: activeAuto!.id,
				weightsConfig: {
					annual: 0.25,
					monthly: 0.1,
					weekly: 0.1,
					department: 0.4,
					gform: 0.5,
				},
				reason: "Naikkan bobot departemen ke 40%",
			});
			expect(updatedPeriod?.configVersion).toBe(2);

			// Single request right after weight change immediately reflects 80 * 0.4 = 32 and configVersion 2!
			const ownAfterWeight = await rndMemberCaller.penilaian.ownRecap({});
			expect(ownAfterWeight.configVersion).toBe(2);
			expect(ownAfterWeight.recap?.departmentWeighted).toBe(32);
			expect(
				ownAfterWeight.configHistory.some(
					(h) => h.action === "PERIOD_CONFIG_UPDATED" && h.configVersion === 2,
				),
			).toBe(true);

			// 5. Attendance mutation immediately invalidates cache and reflects in single request.
			const attendanceBefore = ownAfterWeight.recap?.attendancePointsTotal ?? 0;
			await hcoCaller.attendance.manualInsert({
				eventId: uncategorizedEventId,
				userId: ids.rndMember,
				attendanceAt: activeStarts.toISOString(),
				reason: "Uji invalidasi cache kehadiran",
			});
			const ownAfterAttendance = await rndMemberCaller.penilaian.ownRecap({});
			expect(
				ownAfterAttendance.recap?.attendancePointsTotal ?? 0,
			).toBeGreaterThan(attendanceBefore);

			// Classify the temporary test events so setScoringMode invalidation is exercised and subsequent lifecycle test stays isolated.
			await hcoCaller.attendance.setScoringMode({
				eventId: weeklyAutoEventId,
				scoringMode: "EXCLUDED",
			});
			await hcoCaller.attendance.setScoringMode({
				eventId: uncategorizedEventId,
				scoringMode: "EXCLUDED",
			});
			const ownAfterClassify = await rndMemberCaller.penilaian.ownRecap({});
			expect(ownAfterClassify.periodBlockers).toEqual([]);

			// A-11: Komunikasi keeps the physical "attitude" column.
			const stored = await db.execute<{ attitude: number }>(
				sql`SELECT attitude FROM evaluation_department_scores WHERE target_user_id = ${ids.rndMember}`,
			);
			expect(stored.rows.map((row) => row.attitude)).toEqual([80]);

			// A-11: one configured Sidak maximum drives the recap, fallback rows, attendance recap and CSV.
			await db.execute(
				sql`UPDATE events SET activity_classification='SIDAK', attendance_scoring_mode='INCLUDED' WHERE id=${uncategorizedEventId}`,
			);
			await hcoCaller.penilaian.recordAttendanceFallback({
				evaluationPeriodId: activeAuto!.id,
				targetUserId: ids.rndMember,
				activityType: "SIDAK",
				activityTitle: "Sidak di luar RESORA",
				activityDate: activeAuto!.endsOn as string,
				attendanceStatus: "TERLAMBAT_TANPA_IZIN_MAX_15",
				notes: "Uji batas Sidak",
			});
			const memberPoints = async () => {
				const own = await rndMemberCaller.penilaian.ownRecap({});
				const recap = await hcoCaller.attendance.pointsRecap({
					periodId: srPeriodId,
				});
				const row = recap.participants.find((p) => p.userId === ids.rndMember);
				const cell = row?.events.find(
					(e) => e.eventId === uncategorizedEventId,
				);
				const [summary] = await hcoCaller.penilaian.attendancePointsSummary({
					evaluationPeriodId: activeAuto!.id,
					targetUserId: ids.rndMember,
				});
				return {
					recap: own.recap?.attendancePointsTotal,
					summary: summary?.totalAttendancePoints,
					cell: cell?.points,
					cellMaximum: cell?.maximumPoints,
				};
			};
			expect(await memberPoints()).toEqual({
				recap: 17,
				summary: 17,
				cell: 10,
				cellMaximum: 10,
			});
			for (const sidakMaxPoints of [7.5, 8])
				await hcoCaller.penilaian.updatePeriodConfig({
					evaluationPeriodId: activeAuto!.id,
					sidakMaxPoints,
					reason: `Poin maksimal Sidak menjadi ${sidakMaxPoints}`,
				});
			expect(await memberPoints()).toEqual({
				recap: 13.6,
				summary: 13.6,
				cell: 8,
				cellMaximum: 8,
			});

			// Keep the subsequent lifecycle test isolated.
			await db.execute(
				sql`UPDATE events SET attendance_scoring_mode='EXCLUDED' WHERE id=${uncategorizedEventId}`,
			);

			// Revoke EVALUATION_SETUP_MANAGE -> rndSekdep loses governance immediately.
			await hcoCaller.identity.setAccountPermission({
				userId: ids.rndSekdep,
				permissionCode: "EVALUATION_SETUP_MANAGE",
				enabled: false,
			});
			await expect(
				rndSekdepCaller.penilaian.updatePeriodConfig({
					evaluationPeriodId: activeAuto!.id,
					performanceThreshold: 70,
					reason: "Harus ditolak setelah dicabut",
				}),
			).rejects.toThrow();
			await db.execute(
				sql`UPDATE sr_profiles SET department_code='RND' WHERE user_id=${ids.rndSekdep}`,
			);
		});

		test("full evaluation lifecycle passes end-to-end with FR-EVAL-036 and immutability", async () => {
			const superadminCaller = makeCaller(ids.superadmin);
			const hcoCaller = makeCaller(ids.hcoKadep);
			const intiCaller = makeCaller(ids.intiKetum);
			const inti2Caller = makeCaller(ids.intiWaketum);
			const rndKadepCaller = makeCaller(ids.rndKadep);
			const rndSekdepCaller = makeCaller(ids.rndSekdep);
			const rndMemberCaller = makeCaller(ids.rndMember);

			// Verify live identities resolve properly.
			expect((await getActiveIdentity(db, ids.hcoKadep))?.actor).toBe("SR");

			// Non-KADEP-HCO fails period creation.
			await expect(
				rndKadepCaller.penilaian.createPeriod({
					srPeriodId,
					name: "Unauthorized Period",
				}),
			).rejects.toThrow();

			const period = await hcoCaller.penilaian.createPeriod({
				srPeriodId,
				name: `${prefix}-Eval`,
				sidakMaxPoints: 10,
				performanceThreshold: null,
				isActive: true,
			});
			expect(period.performanceThreshold).toBeNull();

			const periodEvent = await hcoCaller.penilaian.configurePeriodEvent({
				evaluationPeriodId: period.id,
				eventId,
				category: "ANNUAL",
				isMandatory: true,
			});

			// Regular SR sees provisional pre-final ownRecap without evaluator identity/comments (A-9).
			const preFinalOwn = await rndMemberCaller.penilaian.ownRecap({
				evaluationPeriodId: period.id,
			});
			expect(preFinalOwn.status).toBe("SEMENTARA");
			expect(preFinalOwn.provisional).toBe(true);
			expect(preFinalOwn.completionPercentage).toBe(0);
			expect(preFinalOwn.recap?.detailed.evaluatorDetails).toBeNull();

			// Score event across roster (hcoKadep scores everyone else; intiKetum scores hcoKadep).
			const srIds = [
				ids.hcoKadep,
				ids.intiKetum,
				ids.intiWaketum,
				ids.rndKadep,
				ids.rndSekdep,
				ids.rndMember,
			];
			const callersByUser: Record<string, ReturnType<typeof makeCaller>> = {
				[ids.hcoKadep]: hcoCaller,
				[ids.intiKetum]: intiCaller,
				[ids.intiWaketum]: inti2Caller,
				[ids.rndKadep]: rndKadepCaller,
				[ids.rndSekdep]: rndSekdepCaller,
				[ids.rndMember]: rndMemberCaller,
			};
			let memberEventScoreId = "";
			for (const evaluatorId of srIds) {
				const evaluator = callersByUser[evaluatorId];
				if (!evaluator) throw new Error("Caller missing");
				for (const targetId of srIds) {
					if (evaluatorId === targetId) continue;
					const saved = await evaluator.penilaian.submitEventScore({
						evaluationPeriodId: period.id,
						periodEventId: periodEvent.id,
						targetUserId: targetId,
						commitment: 5,
						teamwork: 5,
						communication: 5,
						contribution: 5,
						comment: "Kontribusi event baik",
					});
					if (evaluatorId === ids.hcoKadep && targetId === ids.rndMember) {
						memberEventScoreId = saved.id;
					}
				}
			}

			// SEKDEP is rejected for department evaluation (FR-EVAL-032).
			await expect(
				rndSekdepCaller.penilaian.submitDepartmentScore({
					evaluationPeriodId: period.id,
					quarterNumber: 1,
					targetUserId: ids.rndMember,
					commitment: 5,
					teamwork: 5,
					communication: 5,
					contribution: 5,
				}),
			).rejects.toThrow();

			// Complete all D03 department evaluations.
			await rndKadepCaller.penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.rndMember,
				commitment: 5,
				teamwork: 4,
				communication: 5,
				contribution: 4,
			});
			await rndKadepCaller.penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.rndSekdep,
				commitment: 5,
				teamwork: 5,
				communication: 5,
				contribution: 5,
			});
			await intiCaller.penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.hcoKadep,
				commitment: 5,
				teamwork: 5,
				communication: 5,
				contribution: 5,
			});
			await intiCaller.penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.rndKadep,
				commitment: 4,
				teamwork: 4,
				communication: 5,
				contribution: 5,
			});
			await intiCaller.penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.intiWaketum,
				commitment: 5,
				teamwork: 5,
				communication: 5,
				contribution: 5,
			});

			// Finalize rejects while Ketum INTI dept score and GForm rows are still missing.
			await expect(
				hcoCaller.penilaian.finalizePeriod({
					evaluationPeriodId: period.id,
					reason: "Incomplete check",
				}),
			).rejects.toThrow("EVALUATION_INCOMPLETE_CANNOT_FINALIZE");

			await inti2Caller.penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.intiKetum,
				commitment: 5,
				teamwork: 5,
				communication: 5,
				contribution: 5,
			});

			// GForm import (SR_MABA) for all 6 SRs + check FR-EVAL-036 SUPERADMIN visibility.
			const allNims = [
				"9901000001",
				"9901000002",
				"9901000006",
				"9901000003",
				"9901000004",
				"9901000005",
			];
			const gfImport = await hcoCaller.penilaian.confirmGformImport({
				evaluationPeriodId: period.id,
				sourceType: "SR_MABA",
				cycleNumber: 1,
				sourceReference: "gform-int.csv",
				questionCount: 20,
				skipDuplicates: false,
				rows: allNims.map((nim, i) => ({
					rowNumber: i + 2,
					respondentKey: `maba-int-${i + 1}`,
					respondentRole: "MABA" as const,
					targetNim: nim,
					buildingCode: "A",
					answers: Array(20).fill(5),
					comment: "Sangat ramah dan responsif",
				})),
			});
			expect(gfImport.insertedCount).toBe(6);

			const superadminImports =
				await superadminCaller.penilaian.listGformImports({
					evaluationPeriodId: period.id,
				});
			expect(superadminImports[0]?.comment).toBe("Sangat ramah dan responsif");
			expect(superadminImports[0]?.respondentKey).toMatch(/^maba-int-/);

			// Finalize succeeds once all mandatory components complete -> creates frozen snapshots.
			const finalized = await hcoCaller.penilaian.finalizePeriod({
				evaluationPeriodId: period.id,
				reason: "Semua komponen wajib lengkap",
			});
			expect(finalized?.status).toBe("FINAL");

			// Post-FINAL ownRecap reveals frozen result without threshold label (threshold null).
			const finalOwn = await rndMemberCaller.penilaian.ownRecap({
				evaluationPeriodId: period.id,
			});
			expect(finalOwn.status).toBe("FINAL");
			if (finalOwn.status !== "FINAL" || !finalOwn.recap) {
				throw new Error("Expected FINAL ownRecap");
			}
			expect(finalOwn.recap.attendancePointsTotal).toBe(10);
			expect(finalOwn.recap.thresholdStatus).toBeNull();
			expect(finalOwn.recap.totalWeightedScore).toBeGreaterThan(50);

			// Score edit while FINAL fails -> openRevision opens v2 -> correctScore succeeds -> re-finalize.
			await expect(
				hcoCaller.penilaian.correctScore({
					evaluationPeriodId: period.id,
					scoreType: "EVENT_SCORE",
					scoreId: memberEventScoreId,
					commitment: 4,
					teamwork: 4,
					communication: 4,
					contribution: 4,
					reason: "Blocked while FINAL",
				}),
			).rejects.toThrow();

			const reopened = await hcoCaller.penilaian.openRevision({
				evaluationPeriodId: period.id,
				reason: "Koreksi temuan acara",
			});
			expect(reopened?.version).toBe(2);
			expect(reopened?.status).toBe("REVISING");

			await hcoCaller.penilaian.correctScore({
				evaluationPeriodId: period.id,
				scoreType: "EVENT_SCORE",
				scoreId: memberEventScoreId,
				commitment: 4,
				teamwork: 4,
				communication: 4,
				contribution: 4,
				reason: "Penyesuaian indikator event",
			});

			const refinalized = await hcoCaller.penilaian.finalizePeriod({
				evaluationPeriodId: period.id,
				reason: "Finalisasi versi 2",
			});
			expect(refinalized?.status).toBe("FINAL");
			expect(refinalized?.version).toBe(2);

			// CSV export & dashboardSummary post-final check.
			const csv = await hcoCaller.penilaian.exportRecapCsv({
				evaluationPeriodId: period.id,
				aggregateOnly: false,
			});
			expect(csv.content).toContain("Anggota RND Sintetis");
			const dash = await rndMemberCaller.penilaian.dashboardSummary({
				mode: "personal",
			});
			expect(dash.state).toBe("ready");

			// Verify append-only trigger blocks DELETE and UPDATE on evaluation_audits in real PostgreSQL.
			await expect(
				Promise.resolve(
					db.execute(
						sql`DELETE FROM evaluation_audits WHERE evaluation_period_id = ${period.id}`,
					),
				),
			).rejects.toThrow();
			await expect(
				Promise.resolve(
					db.execute(
						sql`UPDATE evaluation_audits SET reason = 'tampered' WHERE evaluation_period_id = ${period.id}`,
					),
				),
			).rejects.toThrow();
		});

		// Runs after the lifecycle test on purpose: its period covers the whole
		// tenure and is FINAL, so the lock is exercised before the revision.
		test("bonus jabatan: event utama, kunci periode, tanpa dobel, batal, audit, dan snapshot", async () => {
			const hco = makeCaller(ids.hcoKadep);
			const [period] = await db
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.name, `${prefix}-Eval`));
			if (!period) throw Error("PERIOD_FROM_LIFECYCLE_MISSING");

			const committee = await hco.committee.create({
				name: `${prefix}-Panitia`,
				eventCategory: "ANNUAL",
			});
			if (!committee) throw Error("COMMITTEE_MISSING");
			const division = await hco.committee.createDivision({
				committeeId: committee.id,
				name: "Acara",
			});
			if (!division) throw Error("DIVISION_MISSING");
			const add = (userId: string, positionCode: string) =>
				hco.committee.addMembers({
					committeeId: committee.id,
					divisionId: division.id,
					positionCode,
					userIds: [userId],
				});
			await add(ids.rndKadep, "PIC");
			await add(ids.rndMember, "KADIV");

			const hour = 3600_000;
			async function committeeEvent(
				title: string,
				evaluationCategory: "ANNUAL" | "NONE" | null,
				startsIn: number,
				committeeId = committee?.id,
			) {
				const { eventId } = await hco.attendance.create({
					title,
					description: "",
					startsAt: new Date(Date.now() + startsIn).toISOString(),
					endsAt: new Date(Date.now() + startsIn + hour).toISOString(),
					organizationContext: "COMMITTEE",
					committeeId,
					evaluationCategory,
					rosterCriteria: {},
					session: { centerLat: -6.9, centerLng: 107.6 },
				} as never);
				await hco.attendance.publish({ eventId });
				return eventId;
			}
			const meeting = await committeeEvent("Rapat", "NONE", -5 * hour);
			const main = await committeeEvent("Dormfest", "ANNUAL", -3 * hour);
			const second = await committeeEvent("Dormfest 2", "ANNUAL", -2 * hour);
			for (const eventId of [meeting, main, second])
				await hco.attendance.close({ eventId });

			// HCO chooses the main event; nothing is assigned automatically.
			const detail = await hco.committee.detail({ committeeId: committee.id });
			expect(detail.mainEvent).toBeNull();
			expect(detail.mainEventOptions.map((e) => e.id).sort()).toEqual(
				[main, second].sort(),
			);
			expect(detail.picBonusPoints).toBe(10);

			const setKadiv = (kadivBonus: number | null, caller = hco) =>
				caller.committee.updateBonus({
					committeeId: committee.id,
					divisions: [{ divisionId: division.id, kadivBonus }],
				});
			// Locked period → only through a revision; ordinary SR → never.
			const setMain = (mainEventId: string) =>
				hco.committee.updateBonus({
					committeeId: committee.id,
					mainEventId,
					divisions: [],
				});
			await expect(setMain(main)).rejects.toThrow(
				"EVALUATION_PERIOD_FINALIZED",
			);
			await expect(setKadiv(7, makeCaller(ids.rndSekdep))).rejects.toThrow();
			await hco.penilaian.openRevision({
				evaluationPeriodId: period.id,
				reason: "Bonus jabatan",
			});

			const bonusOf = async (userId: string) => {
				const out = await makeCaller(userId).penilaian.ownRecap({
					evaluationPeriodId: period.id,
				});
				return out.recap?.positionBonuses.map((b) => [b.position, b.points]);
			};
			expect(await bonusOf(ids.rndKadep)).toEqual([]);
			await expect(setMain(meeting)).rejects.toThrow(
				"COMMITTEE_MAIN_EVENT_INVALID",
			);
			await setMain(main);
			expect(await bonusOf(ids.rndKadep)).toEqual([["PIC", 10]]);
			expect(await bonusOf(ids.rndMember)).toEqual([["KADIV", 5]]);
			expect(await bonusOf(ids.rndSekdep)).toEqual([]);

			// HCO override and its immutable audit.
			await setKadiv(7);
			expect(await bonusOf(ids.rndMember)).toEqual([["KADIV", 7]]);
			const audits = await db
				.select()
				.from(committeeBonusAudits)
				.where(eq(committeeBonusAudits.committeeId, committee.id));
			expect(audits.at(-1)).toMatchObject({
				actorUserId: ids.hcoKadep,
				beforeState: { divisions: [{ name: "Acara", kadivBonus: null }] },
				afterState: { divisions: [{ name: "Acara", kadivBonus: 7 }] },
			});
			await expect(
				Promise.resolve(db.execute(sql`DELETE FROM committee_bonus_audits`)),
			).rejects.toThrow();

			// A cancelled event (closed before it started) pays nothing.
			const other = await hco.committee.create({
				name: `${prefix}-Batal`,
				eventCategory: "ANNUAL",
			});
			if (!other) throw Error("COMMITTEE_MISSING");
			const otherDivision = await hco.committee.createDivision({
				committeeId: other.id,
				name: "Acara",
			});
			if (!otherDivision) throw Error("DIVISION_MISSING");
			// HCO's own Kadep is PIC here: they may never set their own bonus.
			await hco.committee.addMembers({
				committeeId: other.id,
				divisionId: otherDivision.id,
				positionCode: "PIC",
				userIds: [ids.hcoKadep],
			});
			await expect(
				hco.committee.updateBonus({
					committeeId: other.id,
					picBonus: 50,
					divisions: [],
				}),
			).rejects.toThrow("COMMITTEE_BONUS_SELF_EDIT_DENIED");
			const cancelled = await committeeEvent(
				"Batal",
				"ANNUAL",
				2 * hour,
				other.id,
			);
			await makeCaller(ids.superadmin).committee.updateBonus({
				committeeId: other.id,
				mainEventId: cancelled,
				divisions: [],
			});
			await hco.attendance.close({ eventId: cancelled });
			expect(await bonusOf(ids.hcoKadep)).toEqual([]);

			const recap = await hco.penilaian.recapList({
				evaluationPeriodId: period.id,
			});
			const row = recap.rows.find((r) => r.userId === ids.rndMember);
			expect(row?.positionBonus).toBe(7);
			const csv = await hco.penilaian.exportRecapCsv({
				evaluationPeriodId: period.id,
				aggregateOnly: false,
			});
			expect(csv.content).toContain("Bonus Jabatan");
			expect(csv.content).toContain(`${prefix}-Panitia`);

			// Locking freezes the bonus and its breakdown in the snapshot.
			for (const eventId of [meeting, main, second, cancelled])
				await hco.attendance.setScoringMode({
					eventId,
					scoringMode: "EXCLUDED",
				});
			await hco.penilaian.finalizePeriod({
				evaluationPeriodId: period.id,
				reason: "Kunci dengan bonus",
			});
			const snapshots = await db
				.select()
				.from(evaluationResultSnapshots)
				.where(eq(evaluationResultSnapshots.targetUserId, ids.rndMember));
			const latest = snapshots.sort((x, y) => y.version - x.version)[0];
			expect(latest?.positionBonus).toBe(7);
			expect(JSON.stringify(latest?.componentBreakdown)).toContain(
				`${prefix}-Panitia`,
			);
			await expect(setKadiv(9)).rejects.toThrow("EVALUATION_PERIOD_FINALIZED");
			expect(await bonusOf(ids.rndMember)).toEqual([["KADIV", 7]]);
		});

		test("jadwal kunci: koreksi poin, pengingat, kunci sekali oleh dua server, Belum lengkap, dan revisi", async () => {
			const hco = makeCaller(ids.hcoKadep);
			const at = (value: string) => new Date(`${value}+07:00`);
			// Only the period of this test may be locked by the job.
			await db.update(evaluationPeriods).set({
				lockSchedule: { enabled: false, daysAfterEnd: 7, reminderDays: [] },
			});
			// The lifecycle period covers the whole tenure and is FINAL.
			await hco.penilaian.openRevision({
				evaluationPeriodId: (
					await db
						.select({ id: evaluationPeriods.id })
						.from(evaluationPeriods)
						.where(eq(evaluationPeriods.name, `${prefix}-Eval`))
				)[0]?.id as string,
				reason: "Beri ruang tes jadwal",
			});
			const period = await hco.penilaian.createPeriod({
				srPeriodId,
				name: `${prefix}-Jadwal`,
				startsOn: "2026-08-01",
				endsOn: "2026-08-31",
				isActive: true,
			});
			const listed = async () =>
				(await hco.penilaian.listPeriods()).find((p) => p.id === period.id);
			expect(await listed()).toMatchObject({
				lockSchedule: { enabled: true, daysAfterEnd: 7, reminderDays: [3, 6] },
				autoLockLastDay: "2026-09-07",
				lockedBySystem: false,
			});
			await expect(
				hco.penilaian.updatePeriodConfig({
					evaluationPeriodId: period.id,
					lockSchedule: { enabled: true, daysAfterEnd: 5, reminderDays: [6] },
				}),
			).rejects.toThrow("EVALUATION_REMINDER_AFTER_LOCK");

			const startsAt = new Date("2026-08-20T09:00:00Z");
			const closedAt = new Date("2026-08-20T12:00:00Z");
			const augustEvent = await db.transaction(async (tx) => {
				const [row] = await tx
					.insert(events)
					.values({
						title: `${prefix}-agustus`,
						createdByUserId: ids.hcoKadep,
						startsAt,
						endsAt: closedAt,
						status: "CLOSED",
						visibility: "VISIBLE",
						attendanceScoringMode: "INCLUDED",
						organizationContext: "SR",
						evaluationCategory: "MONTHLY",
						publishedAt: startsAt,
						closedAt,
						rosterCriteria: {
							allSr: true,
							exclude: [],
							include: [],
							individuals: [],
							inti: false,
							kadep: false,
							departments: [],
						},
					})
					.returning();
				if (!row) throw Error("EVENT_MISSING");
				await tx.insert(attendanceSessions).values({
					internalEventId: row.id,
					centerLat: 0,
					centerLng: 0,
					status: "CLOSED",
					activatedAt: startsAt,
					closedAt,
				});
				const roster = await tx
					.select()
					.from(eventParticipants)
					.where(eq(eventParticipants.eventId, eventId));
				await tx
					.insert(eventParticipants)
					.values(roster.map((r) => ({ ...r, eventId: row.id })));
				return row.id;
			});

			// Point correction (Pedoman §7.5).
			const correct = (
				points: number | null,
				userId = ids.rndMember,
				caller = hco,
			) =>
				caller.attendance.correctPoints({
					periodId: srPeriodId,
					eventId: augustEvent,
					userId,
					points,
					reason: "Bukti hadir menyusul",
				});
			const pointsOf = async (userId: string) => {
				const recap = await hco.attendance.pointsRecap({
					periodId: srPeriodId,
					selectedEventIds: [augustEvent],
				});
				return recap.participants.find((p) => p.userId === userId)?.events[0];
			};
			expect((await pointsOf(ids.rndMember))?.points).toBe(0);
			await expect(
				correct(5, ids.rndMember, makeCaller(ids.rndSekdep)),
			).rejects.toThrow("MANUAL_ACCESS_REQUIRED");
			await expect(correct(5, ids.hcoKadep)).rejects.toThrow(
				"SELF_ATTENDANCE_EDIT_NOT_ALLOWED",
			);
			await expect(correct(10.5)).rejects.toThrow("POINTS_ABOVE_MAXIMUM");
			await expect(correct(null)).rejects.toThrow("POINTS_NOT_CORRECTED");
			await correct(6.5);
			await correct(8);
			expect(await pointsOf(ids.rndMember)).toMatchObject({
				points: 8,
				isCorrected: true,
				attendanceStatus: "ABSENT",
			});
			await correct(null);
			expect(await pointsOf(ids.rndMember)).toMatchObject({
				points: 0,
				isCorrected: false,
			});
			await correct(7);
			const manual = {
				eventId: augustEvent,
				userId: ids.rndSekdep,
				reason: "Izin menyusul",
				category: "ABSENT_5K" as const,
				category5k: "Kesehatan / Sakit",
			};
			await expect(
				hco.attendance.manualExcuse({ ...manual, userId: ids.hcoKadep }),
			).rejects.toThrow("SELF_ATTENDANCE_EDIT_NOT_ALLOWED");
			await hco.attendance.manualExcuse(manual);
			expect((await pointsOf(ids.rndSekdep))?.points).toBe(4);
			const [excuseAudit] = await hco.attendance.adjustmentHistory({
				eventId: augustEvent,
				userId: ids.rndSekdep,
			});
			expect(excuseAudit).toMatchObject({
				kind: "EXCUSE",
				beforeState: { status: "NONE" },
				afterState: { excuseKind: "ABSENT_5K", status: "APPROVED" },
				reason: "Izin menyusul",
				actorName: "Kadep HCO Sintetis",
			});
			const history = await hco.attendance.adjustmentHistory({
				eventId: augustEvent,
				userId: ids.rndMember,
			});
			expect(history.map((h) => h.points)).toEqual([7, null, 8, 6.5]);
			expect(history[2]).toMatchObject({
				beforeState: { points: 6.5, isCorrected: true },
				afterState: { points: 8 },
			});
			await expect(
				Promise.resolve(db.execute(sql`DELETE FROM attendance_adjustments`)),
			).rejects.toThrow();
			expect((await db.select().from(attendanceAdjustments)).length).toBe(5);

			// Before H+3 nothing happens; H+3 reminds once, even with two servers.
			const run = (value: string) =>
				reconcileEvaluationPeriods(db, {
					now: at(value),
					appUrl: "http://127.0.0.1:3001",
				});
			const both = async (value: string) => {
				const results = await Promise.all([run(value), run(value)]);
				expect(results.flatMap((r) => r.errors)).toEqual([]);
				return {
					locked: results.reduce((n, r) => n + r.locked, 0),
					reminded: results.reduce((n, r) => n + r.reminded, 0),
				};
			};
			expect(await both("2026-09-02T23:59:00")).toEqual({
				locked: 0,
				reminded: 0,
			});
			expect(await both("2026-09-03T00:01:00")).toEqual({
				locked: 0,
				reminded: 1,
			});
			expect(await both("2026-09-05T12:00:00")).toEqual({
				locked: 0,
				reminded: 0,
			});
			expect(await both("2026-09-06T00:01:00")).toEqual({
				locked: 0,
				reminded: 1,
			});
			const announcements = await db
				.select()
				.from(broadcasts)
				.where(isNull(broadcasts.createdByUserId));
			expect(announcements).toHaveLength(2);
			expect(announcements[0]?.content).toContain("7 September 2026");
			expect(announcements[0]?.linkUrl).toBe("http://127.0.0.1:3001/penilaian");

			// Only one of the event evaluators fills in, for one member.
			const detail = await hco.penilaian.candidateEvents({
				evaluationPeriodId: period.id,
			});
			const periodEventId = detail.find((e) => e.eventId === augustEvent)
				?.configured?.id as string;
			expect(periodEventId).toBeTruthy();
			const score = {
				commitment: 80,
				teamwork: 80,
				communication: 80,
				contribution: 80,
			};
			await makeCaller(ids.rndKadep).penilaian.submitEventScore({
				evaluationPeriodId: period.id,
				periodEventId,
				targetUserId: ids.rndMember,
				...score,
			});
			await makeCaller(ids.rndKadep).penilaian.submitDepartmentScore({
				evaluationPeriodId: period.id,
				quarterNumber: 1,
				targetUserId: ids.rndMember,
				...score,
			});
			await hco.penilaian.confirmGformImport({
				evaluationPeriodId: period.id,
				sourceType: "SR_MABA",
				cycleNumber: 1,
				sourceReference: "jadwal.csv",
				questionCount: 20,
				skipDuplicates: false,
				rows: [
					{
						rowNumber: 2,
						respondentKey: "maba-jadwal",
						respondentRole: "MABA" as const,
						targetNim: "9901000005",
						buildingCode: "A",
						answers: Array(20).fill(5),
						comment: "Cukup baik",
					},
				],
			});

			// Evaluators keep all of H+7; the lock comes right after, exactly once.
			expect((await both("2026-09-07T23:59:00")).locked).toBe(0);
			expect((await both("2026-09-08T00:01:00")).locked).toBe(1);
			expect((await both("2026-09-08T00:02:00")).locked).toBe(0);
			const snapshots = () =>
				db
					.select()
					.from(evaluationResultSnapshots)
					.where(eq(evaluationResultSnapshots.evaluationPeriodId, period.id));
			const first = await snapshots();
			expect(first).toHaveLength(6);
			expect(first.every((s) => s.finalizedByUserId === null)).toBe(true);
			const member = first.find((s) => s.targetUserId === ids.rndMember);
			// 80 × 10% + 80 × 25% + 100 × 50%, from the one evaluator who filled in.
			expect(member?.totalWeightedScore).toBeCloseTo(78, 10);
			expect(member?.attendancePointsTotal).toBe(7);
			for (const row of first.filter((s) => s.targetUserId !== ids.rndMember)) {
				expect(row.totalWeightedScore).toBeNull();
				expect(row.gformWeighted).toBeNull();
			}
			expect(await listed()).toMatchObject({
				status: "FINAL",
				lockedBySystem: true,
				autoLockLastDay: null,
			});
			const recap = await hco.penilaian.recapList({
				evaluationPeriodId: period.id,
			});
			expect(recap.rows.find((r) => r.userId === ids.rndSekdep)).toMatchObject({
				totalWeightedScore: null,
				isComplete: false,
				thresholdStatus: null,
			});
			const annual = await hco.penilaian.annualRecap({ srPeriodId });
			const sekdep = annual.members.find((m) => m.userId === ids.rndSekdep);
			expect(sekdep?.periodScores.at(-1)?.totalWeightedScore).toBeNull();

			// The quarter covering "today" took over as the active period.
			const [active] = await db
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.isActive, true));
			expect(active?.id).not.toBe(period.id);
			expect((active?.startsOn ?? "") <= "2026-09-08").toBe(true);
			expect((active?.endsOn ?? "") >= "2026-09-08").toBe(true);

			// Locked: neither points nor status can change.
			const locked = "EVALUATION_PERIOD_FINALIZED";
			await expect(correct(9)).rejects.toThrow(locked);
			await expect(hco.attendance.manualExcuse(manual)).rejects.toThrow(locked);
			await expect(
				hco.attendance.manualInsert({
					eventId: augustEvent,
					userId: ids.rndKadep,
					reason: "Terlambat dicatat",
				}),
			).rejects.toThrow(locked);
			await expect(
				hco.attendance.setScoringMode({
					eventId: augustEvent,
					scoringMode: "EXCLUDED",
				}),
			).rejects.toThrow(locked);

			// A revision unlocks, never auto-locks, and becomes version 2.
			await expect(
				makeCaller(ids.rndKadep).penilaian.openRevision({
					evaluationPeriodId: period.id,
					reason: "Bukan Kadep HCO",
				}),
			).rejects.toThrow();
			await hco.penilaian.openRevision({
				evaluationPeriodId: period.id,
				reason: "Poin menyusul",
			});
			await correct(9);
			expect((await both("2026-09-20T00:00:00")).locked).toBe(0);
			await expect(
				hco.penilaian.finalizePeriod({ evaluationPeriodId: period.id }),
			).rejects.toThrow("EVALUATION_INCOMPLETE_CANNOT_FINALIZE");
			await hco.penilaian.finalizePeriod({
				evaluationPeriodId: period.id,
				allowIncomplete: true,
			});
			const all = await snapshots();
			const versions = all
				.filter((s) => s.targetUserId === ids.rndMember)
				.sort((x, y) => x.version - y.version)
				.map((s) => [s.version, s.attendancePointsTotal, s.finalizedByUserId]);
			expect(versions).toEqual([
				[1, 7, null],
				[2, 9, ids.hcoKadep],
			]);

			// Locking early with gaps stays impossible while the period runs.
			const [running] = await db
				.select()
				.from(evaluationPeriods)
				.where(
					and(
						eq(evaluationPeriods.status, "OPEN"),
						ne(evaluationPeriods.id, period.id),
						sql`${evaluationPeriods.endsOn} > '2027-01-01'`,
					),
				);
			await expect(
				hco.penilaian.finalizePeriod({
					evaluationPeriodId: running?.id as string,
					allowIncomplete: true,
				}),
			).rejects.toThrow("EVALUATION_INCOMPLETE_CANNOT_FINALIZE");
		});

		test("audit pedoman: hak kehadiran, identitas penilai, event batal, nilai kosong, moderasi, periode tanpa tanggal", async () => {
			const hcoStaff = `${prefix}-hco-staff`;
			await db.transaction(async (tx) => {
				const [building] = await tx
					.select()
					.from(buildings)
					.where(eq(buildings.code, "A"));
				await tx.insert(user).values({
					id: hcoStaff,
					name: "Anggota HCO Sintetis",
					email: `${hcoStaff}@synthetic.invalid`,
					username: "9901000007",
				});
				await tx.insert(userProfiles).values({
					userId: hcoStaff,
					actor: "SR",
					mustChangePassword: false,
					isActive: true,
				});
				await tx.insert(srProfiles).values({
					userId: hcoStaff,
					departmentCode: "HCO",
					positionCode: "ANGGOTA",
					buildingId: building?.id as string,
				});
				await tx
					.insert(srPeriodMemberships)
					.values({ userId: hcoStaff, periodId: srPeriodId });
			});
			const hco = makeCaller(ids.hcoKadep);
			const staff = makeCaller(hcoStaff);
			const period = await hco.penilaian.createPeriod({
				srPeriodId,
				name: `${prefix}-Audit`,
				startsOn: "2026-07-01",
				endsOn: "2026-07-31",
			});
			const evaluationPeriodId = period.id;

			// §12: attendance points need the right KADEP HCO delegates.
			const fallback = {
				evaluationPeriodId,
				targetUserId: ids.rndMember,
				activityType: "SIDAK" as const,
				activityTitle: "Sidak Juli",
				activityDate: "2026-07-12",
				attendanceStatus: "HADIR_TEPAT_WAKTU" as const,
				notes: "Cadangan HCO",
			};
			await expect(
				staff.penilaian.recordAttendanceFallback(fallback),
			).rejects.toThrow("MANUAL_ACCESS_REQUIRED");
			await hco.identity.setAccountPermission({
				userId: hcoStaff,
				permissionCode: "ATTENDANCE_MANUAL_MANAGE",
				enabled: true,
			});
			await staff.penilaian.recordAttendanceFallback(fallback);
			await expect(
				staff.penilaian.recordAttendanceFallback({
					...fallback,
					targetUserId: hcoStaff,
				}),
			).rejects.toThrow("SELF_ATTENDANCE_EDIT_NOT_ALLOWED");

			// One held and one cancelled event, both configured before the cancellation.
			const addEvent = async (title: string, day: string, closed: string) => {
				const startsAt = new Date(`2026-07-${day}T09:00:00Z`);
				const row = await db.transaction(async (tx) => {
					const [created] = await tx
						.insert(events)
						.values({
							title: `${prefix}-${title}`,
							createdByUserId: ids.hcoKadep,
							startsAt,
							endsAt: new Date(`2026-07-${day}T11:00:00Z`),
							status: "CLOSED",
							visibility: "VISIBLE",
							attendanceScoringMode: "INCLUDED",
							organizationContext: "SR",
							evaluationCategory: "MONTHLY",
							publishedAt: new Date("2026-07-01T09:00:00Z"),
							closedAt: new Date(closed),
							rosterCriteria: {
								allSr: true,
								exclude: [],
								include: [],
								individuals: [],
								inti: false,
								kadep: false,
								departments: [],
							},
						})
						.returning();
					if (!created) throw Error("EVENT_MISSING");
					await tx.insert(attendanceSessions).values({
						internalEventId: created.id,
						centerLat: 0,
						centerLng: 0,
						status: "CLOSED",
						activatedAt: startsAt,
						closedAt: startsAt,
					});
					return created;
				});
				const roster = await db
					.select()
					.from(eventParticipants)
					.where(eq(eventParticipants.eventId, eventId));
				await db
					.insert(eventParticipants)
					.values(roster.map((r) => ({ ...r, eventId: row.id })));
				await db
					.insert(evaluationPeriodEvents)
					.values({
						evaluationPeriodId,
						eventId: row.id,
						category: "MONTHLY",
						configuredByUserId: ids.hcoKadep,
					})
					.onConflictDoNothing();
				const [configured] = await db
					.select()
					.from(evaluationPeriodEvents)
					.where(eq(evaluationPeriodEvents.eventId, row.id));
				return { eventId: row.id, periodEventId: configured?.id as string };
			};
			const held = await addEvent("terlaksana", "10", "2026-07-10T11:00:00Z");
			const cancelled = await addEvent("batal", "20", "2026-07-15T09:00:00Z");
			const score = {
				commitment: 80,
				teamwork: 80,
				communication: 80,
				contribution: 80,
			};
			await expect(
				makeCaller(ids.rndKadep).penilaian.submitEventScore({
					evaluationPeriodId,
					periodEventId: cancelled.periodEventId,
					targetUserId: ids.rndMember,
					...score,
				}),
			).rejects.toThrow("EVENT_CANCELLED");
			const candidates = await hco.penilaian.candidateEvents({
				evaluationPeriodId,
			});
			expect(candidates.map((e) => e.eventId)).toEqual([held.eventId]);
			const points = await hco.attendance.pointsRecap({
				periodId: srPeriodId,
			});
			expect(points.events.map((e) => e.eventId)).not.toContain(
				cancelled.eventId,
			);
			const recap = await hco.penilaian.completenessStatus({
				evaluationPeriodId,
			});
			const waiting = recap.incompleteMembers
				.flatMap((m) => m.missingComponents)
				.join();
			expect(waiting).toContain(`${prefix}-terlaksana`);
			expect(waiting).not.toContain(`${prefix}-batal`);

			// §10.3: HCO sees and fills what is missing, never about themselves.
			await expect(
				staff.penilaian.missingScores({ evaluationPeriodId }),
			).rejects.toThrow("EVALUATION_MANUAL_MANAGE_REQUIRED");
			const missing = () => hco.penilaian.missingScores({ evaluationPeriodId });
			const before = await missing();
			expect(before.canFill).toBe(true);
			expect(before.items.map((i) => i.targetUserId)).not.toContain(
				ids.hcoKadep,
			);
			expect(before.items.map((i) => i.periodEventId)).not.toContain(
				cancelled.periodEventId,
			);
			const find = (list: typeof before, kind: "EVENT" | "DEPARTMENT") =>
				list.items.find(
					(i) => i.kind === kind && i.targetUserId === ids.rndMember,
				);
			const eventItem = find(before, "EVENT");
			const deptItem = find(before, "DEPARTMENT");
			expect(deptItem?.evaluators.map((e) => e.userId)).toEqual([ids.rndKadep]);
			const onBehalfOf = eventItem?.evaluators[0]?.userId as string;
			await hco.penilaian.upsertManualScore({
				evaluationPeriodId,
				targetKind: "EVENT",
				periodEventId: held.periodEventId,
				targetUserId: ids.rndMember,
				evaluatorUserId: onBehalfOf,
				...score,
				comment: "Komentar cadangan",
				reason: "Rekap cadangan HCO",
			});
			await hco.penilaian.upsertManualScore({
				evaluationPeriodId,
				targetKind: "DEPARTMENT",
				quarterNumber: before.fixedQuarter ?? 1,
				targetUserId: ids.rndMember,
				evaluatorUserId: ids.rndKadep,
				...score,
				reason: "Rekap cadangan HCO",
			});
			const after = await missing();
			expect(find(after, "DEPARTMENT")).toBeUndefined();
			expect(
				(find(after, "EVENT")?.evaluators ?? []).map((e) => e.userId),
			).not.toContain(onBehalfOf);

			// D07: the evaluator behind a manual score stays hidden from others.
			const manualAudit = async (userId: string) =>
				(
					await makeCaller(userId).penilaian.auditHistory({
						evaluationPeriodId,
					})
				).find((a) => a.action === "MANUAL_EVENT_SCORE_CREATED");
			expect(JSON.stringify(await manualAudit(ids.hcoKadep))).toContain(
				"onBehalfOfUserId",
			);
			const seenByKadep = await manualAudit(ids.rndKadep);
			expect(seenByKadep?.actorName).toBe("Kadep HCO Sintetis");
			expect(JSON.stringify(seenByKadep)).not.toContain("onBehalfOfUserId");

			// §9.1: HCO moderates comments about others only.
			await hco.penilaian.confirmGformImport({
				evaluationPeriodId,
				sourceType: "EXTERNAL_ASUS_DITMAWA",
				cycleNumber: 1,
				sourceReference: "help-desk.csv",
				questionCount: 2,
				skipDuplicates: false,
				rows: [
					{ nim: "9901000001", role: "KKA" as const },
					{ nim: "9901000005", role: "HELP_DESK" as const },
				].map(({ nim, role }, i) => ({
					rowNumber: i + 2,
					respondentKey: `mitra-${i}`,
					respondentRole: role,
					targetNim: nim,
					buildingCode: "A",
					answers: [4, 4],
					comment: `Komentar ${role}`,
				})),
			});
			const texts = async (caller: typeof hco) =>
				(
					await caller.penilaian.listCommentsForModeration({
						evaluationPeriodId,
					})
				).map((c) => c.comment);
			expect(await texts(hco)).not.toContain("Komentar KKA");
			expect(await texts(staff)).toContain("Komentar KKA");
			const ownRow = (
				await staff.penilaian.listCommentsForModeration({ evaluationPeriodId })
			).find((c) => c.comment === "Komentar KKA");
			await expect(
				hco.penilaian.moderateComment({
					evaluationPeriodId,
					sourceKind: "GFORM_RESPONSE",
					recordId: ownRow?.id as string,
					status: "HIDDEN",
					reason: "Tentang diri sendiri",
				}),
			).rejects.toThrow("SELF_MODERATION_NOT_ALLOWED");
			await staff.penilaian.moderateComment({
				evaluationPeriodId,
				sourceKind: "GFORM_RESPONSE",
				recordId: ownRow?.id as string,
				status: "HIDDEN",
				reason: "Memuat data pribadi",
			});

			// §10: a locked period without dates gives way to the running quarter.
			await expect(
				hco.penilaian.updatePeriodConfig({
					evaluationPeriodId,
					startsOn: null,
					endsOn: null,
				} as never),
			).rejects.toThrow();
			await db
				.update(evaluationPeriods)
				.set({ isActive: false })
				.where(eq(evaluationPeriods.isActive, true));
			await db
				.update(evaluationPeriods)
				.set({
					isActive: true,
					startsOn: null,
					endsOn: null,
					status: "FINAL",
					finalizedAt: new Date(),
				})
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			expect(
				(await hco.penilaian.listPeriods()).find(
					(p) => p.id === evaluationPeriodId,
				),
			).toMatchObject({ startsOn: "2026-07-01", endsOn: "2027-06-30" });
			const run = await reconcileEvaluationPeriods(db, {
				now: new Date("2026-09-20T00:00:00+07:00"),
				appUrl: "http://127.0.0.1:3001",
			});
			expect(run.errors).toEqual([]);
			const [active] = await db
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.isActive, true));
			expect(active?.id).not.toBe(evaluationPeriodId);
			expect((active?.startsOn ?? "9") <= "2026-09-20").toBe(true);

			// §8.2: that undated lock does not freeze days other quarters cover.
			const unlocked = (day: string) =>
				db.transaction((tx) =>
					assertEvaluationDateUnlocked(tx, new Date(`${day}T09:00:00+07:00`)),
				);
			await unlocked("2027-02-10");
			await db
				.update(evaluationPeriods)
				.set({ status: "FINAL", finalizedAt: new Date() })
				.where(eq(evaluationPeriods.id, active?.id as string));
			await expect(unlocked("2026-09-20")).rejects.toThrow(
				"EVALUATION_PERIOD_FINALIZED",
			);
			await unlocked("2027-02-10");
			await db
				.update(evaluationPeriods)
				.set({ status: "OPEN", finalizedAt: null })
				.where(eq(evaluationPeriods.id, active?.id as string));

			// An open period without dates locks after its tenure ends.
			await db
				.update(evaluationPeriods)
				.set({
					status: "OPEN",
					finalizedAt: null,
					lockSchedule: { enabled: true, daysAfterEnd: 7, reminderDays: [] },
				})
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			const lockAt = async (value: string) => {
				const result = await reconcileEvaluationPeriods(db, {
					now: new Date(value),
					appUrl: "http://127.0.0.1:3001",
				});
				expect(result.errors).toEqual([]);
				const [row] = await db
					.select({ status: evaluationPeriods.status })
					.from(evaluationPeriods)
					.where(eq(evaluationPeriods.id, evaluationPeriodId));
				return row?.status;
			};
			expect(await lockAt("2026-09-21T00:00:00+07:00")).toBe("OPEN");
			expect(await lockAt("2027-07-08T00:01:00+07:00")).toBe("FINAL");
		});
	},
);
