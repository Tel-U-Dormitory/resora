import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { type AuthConfig, createAuth } from "@resora/auth";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import { dailyLogAudits, dailyLogs } from "@resora/db/schema/daily-log";
import {
	buildings,
	srPeriodMemberships,
	srPeriods,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import { asc, eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { jakartaDate as wibDate } from "../../../../utils/time";
import { createSrAccount } from "../../../identity/provisioning/sr-account";
import {
	addDailyLogNote,
	createDailyLog,
	dailyLogBuildingProfile,
	dailyLogComposeOptions,
	dailyLogDetail,
	dailyLogFeed,
	dailyLogSummary,
	deleteDailyLogDraft,
	exportDailyLogs,
	reviewDailyLog,
	setDailyLogCandidate,
	updateDailyLog,
} from "../../daily-log.service";

const TEST_DB_URL = process.env.DAILY_LOG_TEST_DATABASE_URL;
const RUN = randomUUID().slice(0, 8);
const authConfig: AuthConfig = {
	BETTER_AUTH_URL: "http://127.0.0.1:3000",
	CORS_ORIGIN: "http://127.0.0.1:3001",
	BETTER_AUTH_SECRET: "synthetic-daily-log-integration-secret-0000",
	NODE_ENV: "test",
	AUTH_RATE_LIMIT_ENABLED: "false",
};

describe.skipIf(!TEST_DB_URL)("daily-log module (integration)", () => {
	const db = createDb({ DATABASE_URL: TEST_DB_URL ?? "" });
	type Identity = NonNullable<Awaited<ReturnType<typeof getActiveIdentity>>>;
	let buildingA = "";
	let buildingB = "";
	let periodId = "";
	let author!: Identity; // MEDIA anggota, gedung A
	let neighbour!: Identity; // ADAPTIF anggota, gedung A
	let outsider!: Identity; // SOSIAL anggota, gedung B
	let mediaHead!: Identity; // MEDIA KADEP, gedung B
	let pimpinan!: Identity; // INTI KETUM, gedung B
	const today = wibDate(new Date());

	async function provision(
		departmentCode: string,
		positionCode: string,
		buildingId: string,
		superadmin = false,
	) {
		const suffix = randomUUID().slice(0, 6);
		const userId = await db.transaction(async (tx) => {
			const ctx = await createAuth(authConfig, tx).$context;
			const hash = await ctx.password.hash("SyntheticPass123!");
			const id = await createSrAccount(
				tx,
				ctx,
				{
					name: `Synthetic ${departmentCode} ${positionCode} ${suffix}`,
					nim: `9970${Math.floor(Math.random() * 1e6)
						.toString()
						.padStart(6, "0")}`,
					email: `log-${suffix}@example.invalid`,
					departmentCode,
					positionCode,
					buildingId,
					isActive: true,
				},
				hash,
			);
			await tx.insert(srPeriodMemberships).values({ userId: id, periodId });
			if (superadmin) {
				await tx
					.update(userProfiles)
					.set({ mustChangePassword: false })
					.where(eq(userProfiles.userId, id));
				await tx.insert(systemPrivileges).values({
					userId: id,
					privilegeCode: "SUPERADMIN",
					grantedByUserId: id,
				});
			}
			return id;
		});
		const identity = await getActiveIdentity(db, userId);
		if (!identity) throw new Error("Failed to provision synthetic SR");
		return identity;
	}

	const base = () => ({
		context: { type: "GEDUNG" as const, buildingId: buildingA },
		activityDate: today,
		activityType: "PENDAMPINGAN" as const,
		location: "Lobi gedung",
		summary: `Pendampingan malam ${RUN}`,
		body: "Pendampingan penghuni baru mengenai jam malam.",
		isRestricted: false,
		mediaIds: [] as string[],
	});

	const feedIds = async (
		viewer: Identity,
		scope: "ALL" | "MINE" | "REVIEW" = "ALL",
	) =>
		(
			await dailyLogFeed(db, undefined, viewer, {
				scope,
				query: RUN,
				limit: 30,
				offset: 0,
			})
		).items.map((item) => item.id);

	beforeAll(async () => {
		await migrate(db, {
			migrationsFolder: resolve(
				import.meta.dir,
				"../../../../../../db/src/migrations",
			),
		});
		await seedOrganization(db);
		const rows = await db
			.select({ id: buildings.id })
			.from(buildings)
			.orderBy(asc(buildings.code))
			.limit(2);
		if (rows.length < 2 || !rows[0] || !rows[1])
			throw new Error("Missing buildings");
		buildingA = rows[0].id;
		buildingB = rows[1].id;
		const [period] = await db
			.insert(srPeriods)
			.values({
				name: `Daily Log Test Period ${RUN}`,
				startsOn: "2026-01-01",
				endsOn: "2026-12-31",
			})
			.returning();
		if (!period) throw new Error("Missing period");
		periodId = period.id;
		author = await provision("MEDIA", "ANGGOTA", buildingA);
		neighbour = await provision("ADAPTIF", "ANGGOTA", buildingA);
		outsider = await provision("SOSIAL", "ANGGOTA", buildingB);
		mediaHead = await provision("MEDIA", "KADEP", buildingB);
		pimpinan = await provision("INTI", "KETUM", buildingB);
	});

	afterAll(async () => {
		await db.$client.end();
	});

	test("compose options are limited to the author's own assignment", async () => {
		const options = await dailyLogComposeOptions(db, undefined, author);
		expect(options.buildings.map((row) => row.id)).toEqual([buildingA]);
		expect(options.departments.map((row) => row.code)).toEqual(["MEDIA"]);
		expect(options.attachmentsAvailable).toBe(false);
		const lead = await dailyLogComposeOptions(db, undefined, pimpinan);
		expect(lead.buildings.length).toBeGreaterThan(1);
	});

	test("context outside the assignment and future dates are rejected", async () => {
		await expect(
			createDailyLog(db, author, {
				...base(),
				context: { type: "GEDUNG", buildingId: buildingB },
				submit: true,
			}),
		).rejects.toThrow("DAILY_LOG_CONTEXT_DENIED");
		await expect(
			createDailyLog(db, author, {
				...base(),
				context: { type: "DEPARTEMEN", departmentCode: "HCO" },
				submit: true,
			}),
		).rejects.toThrow("DAILY_LOG_CONTEXT_DENIED");
		await expect(
			createDailyLog(db, author, {
				...base(),
				context: { type: "KEGIATAN", eventId: randomUUID() },
				submit: true,
			}),
		).rejects.toThrow("DAILY_LOG_CONTEXT_DENIED");
		await expect(
			createDailyLog(db, author, {
				...base(),
				activityDate: "2999-01-01",
				submit: true,
			}),
		).rejects.toThrow("DAILY_LOG_DATE_INVALID");
	});

	test("drafts stay private, can be edited, submitted and deleted", async () => {
		const draft = await createDailyLog(db, author, {
			...base(),
			summary: `Draft ${RUN}`,
			submit: false,
		});
		expect(await feedIds(author, "MINE")).toContain(draft.logId);
		expect(await feedIds(author)).not.toContain(draft.logId);
		expect(await feedIds(pimpinan)).not.toContain(draft.logId);
		await expect(
			dailyLogDetail(db, undefined, pimpinan, draft.logId),
		).rejects.toThrow("DAILY_LOG_NOT_FOUND");
		// Drafts are not audited.
		expect(
			await db
				.select()
				.from(dailyLogAudits)
				.where(eq(dailyLogAudits.logId, draft.logId)),
		).toHaveLength(0);
		const edited = await updateDailyLog(db, undefined, author, {
			...base(),
			summary: `Draft edited ${RUN}`,
			logId: draft.logId,
			expectedVersion: draft.version,
			submit: false,
		});
		await expect(
			deleteDailyLogDraft(db, undefined, author, {
				logId: draft.logId,
				expectedVersion: draft.version,
			}),
		).rejects.toThrow("DAILY_LOG_VERSION_CONFLICT");
		await expect(
			deleteDailyLogDraft(db, undefined, neighbour, {
				logId: draft.logId,
				expectedVersion: edited.version,
			}),
		).rejects.toThrow("DAILY_LOG_NOT_FOUND");
		await deleteDailyLogDraft(db, undefined, author, {
			logId: draft.logId,
			expectedVersion: edited.version,
		});
		expect(
			await db.select().from(dailyLogs).where(eq(dailyLogs.id, draft.logId)),
		).toHaveLength(0);
	});

	test("visibility follows building, department and restriction", async () => {
		const open = await createDailyLog(db, author, { ...base(), submit: true });
		const restricted = await createDailyLog(db, author, {
			...base(),
			summary: `Kejadian sensitif ${RUN}`,
			activityType: "KEJADIAN",
			isRestricted: true,
			submit: true,
		});
		// Same building member sees the open report only.
		const neighbourFeed = await feedIds(neighbour);
		expect(neighbourFeed).toContain(open.logId);
		expect(neighbourFeed).not.toContain(restricted.logId);
		// Another building, another department: nothing.
		expect(await feedIds(outsider)).not.toContain(open.logId);
		await expect(
			dailyLogDetail(db, undefined, outsider, open.logId),
		).rejects.toThrow("DAILY_LOG_NOT_FOUND");
		// KADEP of the author's department and Pimpinan see both.
		for (const supervisor of [mediaHead, pimpinan]) {
			const ids = await feedIds(supervisor);
			expect(ids).toContain(open.logId);
			expect(ids).toContain(restricted.logId);
			expect(await feedIds(supervisor, "REVIEW")).toContain(open.logId);
		}
		// Regular members cannot open the review queue.
		await expect(
			dailyLogFeed(db, undefined, neighbour, {
				scope: "REVIEW",
				limit: 10,
				offset: 0,
			}),
		).rejects.toThrow("DAILY_LOG_REVIEW_DENIED");
		// Member view hides internal notes and history.
		const memberView = await dailyLogDetail(
			db,
			undefined,
			neighbour,
			open.logId,
		);
		expect(memberView.showsInternal).toBe(false);
		expect(memberView.noteCount).toBeNull();
		expect(memberView.canReview).toBe(false);
	});

	test("review, follow-up notes, corrections and lock after completion", async () => {
		const log = await createDailyLog(db, author, {
			...base(),
			summary: `Lampu koridor mati ${RUN}`,
			activityType: "KEJADIAN",
			submit: true,
		});
		await expect(
			addDailyLogNote(db, neighbour, { logId: log.logId, body: "Catatan" }),
		).rejects.toThrow("DAILY_LOG_NOTE_DENIED");
		await expect(
			reviewDailyLog(db, neighbour, {
				logId: log.logId,
				expectedVersion: log.version,
				reviewStatus: "DITINJAU",
			}),
		).rejects.toThrow("DAILY_LOG_REVIEW_DENIED");
		const reviewed = await reviewDailyLog(db, mediaHead, {
			logId: log.logId,
			expectedVersion: log.version,
			reviewStatus: "PERLU_TINDAK_LANJUT",
		});
		await addDailyLogNote(db, mediaHead, {
			logId: log.logId,
			body: "Sudah dilaporkan ke pengelola gedung.",
		});
		// Author correction is recorded with before/after values.
		const corrected = await updateDailyLog(db, undefined, author, {
			...base(),
			summary: `Lampu koridor lantai 2 mati ${RUN}`,
			activityType: "KEJADIAN",
			logId: log.logId,
			expectedVersion: reviewed.version,
			submit: true,
		});
		const detail = await dailyLogDetail(db, undefined, author, log.logId);
		expect(detail.correctedAt).not.toBeNull();
		expect(detail.notes.map((note) => note.body)).toEqual([
			"Sudah dilaporkan ke pengelola gedung.",
		]);
		expect(detail.history.map((entry) => entry.action)).toEqual([
			"CORRECTED",
			"NOTE_ADDED",
			"REVIEW_CHANGED",
			"SUBMITTED",
		]);
		const correction = detail.history[0];
		expect(correction?.before).toEqual({
			summary: `Lampu koridor mati ${RUN}`,
		});
		// Authors never review their own reports, even as supervisors.
		const ownLead = await createDailyLog(db, pimpinan, {
			...base(),
			context: { type: "GEDUNG", buildingId: buildingB },
			summary: `Rapat pimpinan ${RUN}`,
			activityType: "KOORDINASI",
			submit: true,
		});
		await expect(
			reviewDailyLog(db, pimpinan, {
				logId: ownLead.logId,
				expectedVersion: ownLead.version,
				reviewStatus: "SELESAI",
			}),
		).rejects.toThrow("DAILY_LOG_REVIEW_DENIED");
		// Completion locks further corrections.
		const done = await reviewDailyLog(db, pimpinan, {
			logId: log.logId,
			expectedVersion: corrected.version,
			reviewStatus: "SELESAI",
		});
		await expect(
			updateDailyLog(db, undefined, author, {
				...base(),
				logId: log.logId,
				expectedVersion: done.version,
				submit: true,
			}),
		).rejects.toThrow("DAILY_LOG_LOCKED");
	});

	test("restricted reports cannot become publication candidates", async () => {
		const restricted = await createDailyLog(db, author, {
			...base(),
			summary: `Terbatas ${RUN}`,
			isRestricted: true,
			submit: true,
		});
		await expect(
			setDailyLogCandidate(db, author, {
				logId: restricted.logId,
				expectedVersion: restricted.version,
				candidate: true,
			}),
		).rejects.toThrow("DAILY_LOG_RESTRICTED");
		const open = await createDailyLog(db, author, {
			...base(),
			summary: `Kegiatan bersih gedung ${RUN}`,
			activityType: "KEGIATAN_GEDUNG",
			submit: true,
		});
		const marked = await setDailyLogCandidate(db, author, {
			logId: open.logId,
			expectedVersion: open.version,
			candidate: true,
		});
		// Restricting a candidate clears the flag.
		await updateDailyLog(db, undefined, author, {
			...base(),
			summary: `Kegiatan bersih gedung ${RUN}`,
			activityType: "KEGIATAN_GEDUNG",
			isRestricted: true,
			logId: open.logId,
			expectedVersion: marked.version,
			submit: true,
		});
		const [row] = await db
			.select({ candidate: dailyLogs.publicationCandidate })
			.from(dailyLogs)
			.where(eq(dailyLogs.id, open.logId));
		expect(row?.candidate).toBe(false);
	});

	test("summary, building profile and export are scoped to oversight", async () => {
		await expect(dailyLogSummary(db, neighbour, { periodId })).rejects.toThrow(
			"DAILY_LOG_OVERSIGHT_DENIED",
		);
		await expect(exportDailyLogs(db, author, {})).rejects.toThrow(
			"DAILY_LOG_OVERSIGHT_DENIED",
		);
		const summary = await dailyLogSummary(db, pimpinan, { periodId });
		expect(summary.total).toBeGreaterThan(0);
		expect(
			summary.byBuilding.find((row) => row.buildingId === buildingA)?.total,
		).toBeGreaterThan(0);
		const exported = await exportDailyLogs(db, mediaHead, { query: RUN });
		expect(exported.rows.length).toBeGreaterThan(0);
		// Narrative text and notes are never part of the export.
		expect(Object.keys(exported.rows[0] ?? {})).not.toContain("body");
		const profile = await dailyLogBuildingProfile(db, neighbour, buildingA);
		expect(profile.total).toBeGreaterThan(0);
	});
});
