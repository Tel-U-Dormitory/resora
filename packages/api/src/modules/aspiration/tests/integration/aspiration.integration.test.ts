import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { type AuthConfig, createAuth } from "@resora/auth";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import {
	aspirationAudits,
	aspirationSubmissionCounters,
	aspirations,
} from "@resora/db/schema/aspiration";
import {
	buildings,
	srPeriodMemberships,
	srPeriods,
	systemPrivileges,
	userProfiles,
} from "@resora/db/schema/identity";
import { eq, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { createSrAccount } from "../../../identity/provisioning/sr-account";
import {
	addAspirationNote,
	aspirationDetail,
	aspirationSubmissionContext,
	aspirationSummary,
	discardAspirationPublicDraft,
	listAspirations,
	publishAspiration,
	saveAspirationPublicDraft,
	setAspirationSensitivity,
	submitAspiration,
	updateAspirationStatus,
	withdrawAspiration,
} from "../../aspiration.service";
import { listPublishedAspirations } from "../../aspiration-public-read";

const TEST_DB_URL = process.env.ASPIRATION_TEST_DATABASE_URL;
// Unique per run so assertions hold on a reused local test database.
const RUN = randomUUID().slice(0, 8);
const SECRET = "synthetic-aspiration-secret-000000000000000";
const authConfig: AuthConfig = {
	BETTER_AUTH_URL: "http://127.0.0.1:3000",
	CORS_ORIGIN: "http://127.0.0.1:3001",
	BETTER_AUTH_SECRET: "synthetic-aspiration-integration-secret-0000",
	NODE_ENV: "test",
	AUTH_RATE_LIMIT_ENABLED: "false",
};

describe.skipIf(!TEST_DB_URL)("aspiration module (integration)", () => {
	const db = createDb({ DATABASE_URL: TEST_DB_URL ?? "" });
	type Identity = NonNullable<Awaited<ReturnType<typeof getActiveIdentity>>>;
	let submitter!: Identity;
	let submitter2!: Identity;
	let hco!: Identity;
	let media!: Identity;
	let superadmin!: Identity;
	let buildingId = "";
	let periodId = "";

	async function provision(
		departmentCode: string,
		positionCode: string,
		grantSuperadmin = false,
	) {
		const suffix = randomUUID().slice(0, 6);
		const userId = await db.transaction(async (tx) => {
			const ctx = await createAuth(authConfig, tx).$context;
			const hash = await ctx.password.hash("SyntheticPass123!");
			const id = await createSrAccount(
				tx,
				ctx,
				{
					name: `Synthetic ${departmentCode} ${suffix}`,
					nim: `9960${Math.floor(Math.random() * 1e6)
						.toString()
						.padStart(6, "0")}`,
					email: `asp-${suffix}@example.invalid`,
					departmentCode,
					positionCode,
					buildingId,
					isActive: true,
				},
				hash,
			);
			await tx.insert(srPeriodMemberships).values({ userId: id, periodId });
			if (grantSuperadmin) {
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

	const submission = {
		category: "KELUHAN" as const,
		body: `Air panas di lantai tiga sering mati pada pagi hari. ${RUN}`,
		targetBuildingId: null as string | null,
		acknowledgedPolicy: true as const,
	};

	async function resetQuota() {
		await db.delete(aspirationSubmissionCounters);
	}

	// Submission times share a minute, so look rows up by their unique body.
	async function idOf(body: string) {
		const [row] = await db
			.select({ id: aspirations.id, version: aspirations.version })
			.from(aspirations)
			.where(eq(aspirations.body, body))
			.orderBy(sql`${aspirations.id}`)
			.limit(1);
		if (!row) throw new Error("no aspiration");
		return row;
	}
	const firstBody = `Air panas gedung ini sering mati pada pagi hari. ${RUN}`;

	beforeAll(async () => {
		await migrate(db, {
			migrationsFolder: resolve(
				import.meta.dir,
				"../../../../../../db/src/migrations",
			),
		});
		await seedOrganization(db);
		const [building] = await db.select({ id: buildings.id }).from(buildings);
		if (!building) throw new Error("Missing building");
		buildingId = building.id;
		const [period] = await db
			.insert(srPeriods)
			.values({
				name: `Aspiration Test Period ${randomUUID().slice(0, 6)}`,
				startsOn: "2026-01-01",
				endsOn: "2026-12-31",
			})
			.returning();
		if (!period) throw new Error("Missing period");
		periodId = period.id;
		submitter = await provision("MEDIA", "ANGGOTA");
		submitter2 = await provision("ADAPTIF", "ANGGOTA");
		hco = await provision("HCO", "ANGGOTA");
		media = await provision("MEDIA", "KADEP");
		superadmin = await provision("INTI", "KETUM", true);
	});

	afterAll(async () => {
		await db.$client.end();
	});

	test("submission stores no link to the submitting account", async () => {
		await resetQuota();
		const result = await submitAspiration(db, SECRET, submitter, {
			...submission,
			body: firstBody,
			targetBuildingId: buildingId,
		});
		expect(result).toEqual({ received: true, remainingToday: 2 });
		expect(Object.keys(result)).not.toContain("aspirationId");

		const { id } = await idOf(firstBody);
		const [row] = await db
			.select()
			.from(aspirations)
			.where(eq(aspirations.id, id));
		const serialized = JSON.stringify(row);
		expect(serialized).not.toContain(submitter.userId);
		expect(row?.submittedAt.getUTCSeconds()).toBe(0);
		expect(row?.submittedAt.getUTCMilliseconds()).toBe(0);
		const audits = await db
			.select()
			.from(aspirationAudits)
			.where(eq(aspirationAudits.aspirationId, id));
		expect(audits).toHaveLength(1);
		expect(audits[0]?.actorUserId).toBeNull();
		expect(audits[0]?.createdAt.getUTCSeconds()).toBe(0);
		const counters = await db.select().from(aspirationSubmissionCounters);
		expect(JSON.stringify(counters)).not.toContain(submitter.userId);
		expect(JSON.stringify(counters)).not.toContain(id);

		// Even the full manager detail has no submitter field.
		const detail = await aspirationDetail(db, hco, id);
		expect(JSON.stringify(detail)).not.toContain(submitter.userId);
		if (submitter.actor === "SR")
			expect(JSON.stringify(detail)).not.toContain(submitter.nim);
		expect(detail.history[0]?.actorName).toBeNull();
		expect(detail.targetBuildingName).toBeTruthy();
	});

	test("anti-spam: minimum interval and daily limit per account", async () => {
		await resetQuota();
		// Counters from previous days are purged on the next submission.
		await db.insert(aspirationSubmissionCounters).values({
			subjectKey: "a".repeat(64),
			windowDate: "2020-01-01",
			submissionCount: 1,
			lastSubmittedAt: new Date("2020-01-01T00:00:00Z"),
		});
		await submitAspiration(db, SECRET, submitter, submission);
		await expect(
			submitAspiration(db, SECRET, submitter, submission),
		).rejects.toThrow("ASPIRATION_TOO_FREQUENT");
		expect(
			(await db.select().from(aspirationSubmissionCounters)).some(
				(row) => row.windowDate === "2020-01-01",
			),
		).toBe(false);
		// A different account is unaffected.
		await submitAspiration(db, SECRET, submitter2, submission);
		const backdate = async () =>
			db
				.update(aspirationSubmissionCounters)
				.set({ lastSubmittedAt: new Date(Date.now() - 120_000) });
		await backdate();
		await submitAspiration(db, SECRET, submitter, submission);
		await backdate();
		await submitAspiration(db, SECRET, submitter, submission);
		await backdate();
		await expect(
			submitAspiration(db, SECRET, submitter, submission),
		).rejects.toThrow("ASPIRATION_DAILY_LIMIT");
		const context = await aspirationSubmissionContext(db, SECRET, submitter);
		expect(context.remainingToday).toBe(0);
		expect(context.buildings.length).toBeGreaterThan(0);
	});

	test("submission validates target and needs the server secret", async () => {
		await resetQuota();
		await expect(
			submitAspiration(db, SECRET, submitter, {
				...submission,
				targetBuildingId: randomUUID(),
			}),
		).rejects.toThrow("ASPIRATION_TARGET_INVALID");
		await expect(
			submitAspiration(db, undefined, submitter, submission),
		).rejects.toThrow("ASPIRATION_UNAVAILABLE");
	});

	test("only HCO and SUPERADMIN can read or moderate", async () => {
		for (const denied of [submitter, media])
			await expect(
				listAspirations(db, denied, { limit: 20, offset: 0 }),
			).rejects.toThrow("ASPIRATION_ACCESS_DENIED");
		const { id, version } = await idOf(firstBody);
		await expect(aspirationDetail(db, media, id)).rejects.toThrow(
			"ASPIRATION_ACCESS_DENIED",
		);
		await expect(
			updateAspirationStatus(db, media, {
				aspirationId: id,
				expectedVersion: version,
				status: "DITINJAU",
			}),
		).rejects.toThrow("ASPIRATION_ACCESS_DENIED");
		const list = await listAspirations(db, superadmin, {
			limit: 20,
			offset: 0,
		});
		expect(list.total).toBeGreaterThan(0);
	});

	test("filters by category, status, target and date", async () => {
		const all = await listAspirations(db, hco, { limit: 50, offset: 0 });
		const general = await listAspirations(db, hco, {
			targetBuildingId: "GENERAL",
			limit: 50,
			offset: 0,
		});
		const targeted = await listAspirations(db, hco, {
			targetBuildingId: buildingId,
			limit: 50,
			offset: 0,
		});
		expect(general.total + targeted.total).toBe(all.total);
		expect(targeted.total).toBeGreaterThan(0);
		const keluhan = await listAspirations(db, hco, {
			category: "KELUHAN",
			limit: 50,
			offset: 0,
		});
		expect(keluhan.total).toBeGreaterThan(0);
		expect(keluhan.items.every((row) => row.category === "KELUHAN")).toBe(true);
		const masuk = await listAspirations(db, hco, {
			status: "MASUK",
			limit: 50,
			offset: 0,
		});
		expect(masuk.items.every((row) => row.status === "MASUK")).toBe(true);
		expect(
			(
				await listAspirations(db, hco, {
					from: "2020-01-01",
					to: "2020-01-02",
					limit: 50,
					offset: 0,
				})
			).total,
		).toBe(0);
		const search = await listAspirations(db, hco, {
			query: RUN,
			limit: 50,
			offset: 0,
		});
		expect(search.total).toBeGreaterThan(1);
		expect(
			(
				await listAspirations(db, hco, {
					query: `gedung ini sering mati pada pagi hari. ${RUN}`,
					limit: 50,
					offset: 0,
				})
			).total,
		).toBe(1);
		expect(
			(await listAspirations(db, hco, { query: "%", limit: 50, offset: 0 }))
				.total,
		).toBe(0);
	});

	test("status flow, rejection, notes, optimistic versions and history", async () => {
		const { id, version } = await idOf(firstBody);
		await expect(
			updateAspirationStatus(db, hco, {
				aspirationId: id,
				expectedVersion: version,
				status: "SELESAI",
			}),
		).rejects.toThrow("ASPIRATION_TRANSITION_INVALID");
		const reviewed = await updateAspirationStatus(db, hco, {
			aspirationId: id,
			expectedVersion: version,
			status: "DITINJAU",
		});
		await expect(
			updateAspirationStatus(db, hco, {
				aspirationId: id,
				expectedVersion: version,
				status: "DITINDAKLANJUTI",
			}),
		).rejects.toThrow("ASPIRATION_VERSION_CONFLICT");
		const followed = await updateAspirationStatus(db, hco, {
			aspirationId: id,
			expectedVersion: reviewed.version,
			status: "DITINDAKLANJUTI",
		});
		await addAspirationNote(db, hco, {
			aspirationId: id,
			body: "Sudah dikoordinasikan dengan pengelola gedung.",
		});
		await updateAspirationStatus(db, superadmin, {
			aspirationId: id,
			expectedVersion: followed.version,
			status: "SELESAI",
		});
		const detail = await aspirationDetail(db, hco, id);
		expect(detail.status).toBe("SELESAI");
		expect(detail.notes).toHaveLength(1);
		expect(detail.notes[0]?.authorName).toContain("Synthetic HCO");
		expect(detail.history.map((entry) => entry.action)).toEqual([
			"SUBMITTED",
			"STATUS_CHANGED",
			"STATUS_CHANGED",
			"NOTE_ADDED",
			"STATUS_CHANGED",
		]);
		// Rejection with a reason.
		await resetQuota();
		await submitAspiration(db, SECRET, submitter, {
			...submission,
			body: `Pesan spam spam spam spam ${RUN}`,
		});
		const spam = await idOf(`Pesan spam spam spam spam ${RUN}`);
		const rejected = await updateAspirationStatus(db, hco, {
			aspirationId: spam.id,
			expectedVersion: spam.version,
			status: "DITOLAK",
			rejectionReason: "SPAM",
		});
		await expect(
			saveAspirationPublicDraft(db, hco, {
				aspirationId: spam.id,
				expectedVersion: rejected.version,
				publicTitle: null,
				publicBody: "Teks publik sintetis yang cukup panjang.",
			}),
		).rejects.toThrow("ASPIRATION_REJECTED");
	});

	test("publication: draft, publish, public read, sensitive guard, withdraw", async () => {
		await resetQuota();
		await submitAspiration(db, SECRET, submitter, {
			...submission,
			category: "APRESIASI",
			body: `Terima kasih untuk SR gedung yang membantu saat saya sakit, Budi 0812xxx. ${RUN}`,
		});
		const item = await idOf(
			`Terima kasih untuk SR gedung yang membantu saat saya sakit, Budi 0812xxx. ${RUN}`,
		);
		await expect(
			publishAspiration(db, hco, {
				aspirationId: item.id,
				expectedVersion: item.version,
			}),
		).rejects.toThrow("ASPIRATION_TRANSITION_INVALID");
		const draft = await saveAspirationPublicDraft(db, hco, {
			aspirationId: item.id,
			expectedVersion: item.version,
			publicTitle: "Apresiasi untuk SR",
			publicBody: "Terima kasih untuk SR gedung yang membantu saat sakit.",
		});
		expect(
			(await listPublishedAspirations(db, { limit: 50, offset: 0 })).items.find(
				(row) => row.id === item.id,
			),
		).toBeUndefined();
		// Maker-checker: the person who prepared the text cannot publish it.
		await expect(
			publishAspiration(db, hco, {
				aspirationId: item.id,
				expectedVersion: draft.version,
			}),
		).rejects.toThrow("ASPIRATION_SELF_PUBLISH");
		const published = await publishAspiration(db, superadmin, {
			aspirationId: item.id,
			expectedVersion: draft.version,
		});
		// Live text is never edited in place.
		await expect(
			saveAspirationPublicDraft(db, superadmin, {
				aspirationId: item.id,
				expectedVersion: published.version,
				publicTitle: null,
				publicBody: "Perubahan langsung tanpa pemeriksaan kedua.",
			}),
		).rejects.toThrow("ASPIRATION_WITHDRAW_FIRST");
		const publicList = await listPublishedAspirations(db, {
			limit: 50,
			offset: 0,
		});
		const publicItem = publicList.items.find((row) => row.id === item.id);
		expect(publicItem?.body).toBe(
			"Terima kasih untuk SR gedung yang membantu saat sakit.",
		);
		// Only moderated text: original body and internal fields never leak.
		expect(JSON.stringify(publicList)).not.toContain("0812");
		expect(Object.keys(publicItem ?? {}).sort()).toEqual(
			[
				"body",
				"category",
				"categoryLabel",
				"id",
				"publishedAt",
				"title",
			].sort(),
		);
		await expect(
			setAspirationSensitivity(db, hco, {
				aspirationId: item.id,
				expectedVersion: published.version,
				isSensitive: true,
				note: "Data kesehatan",
			}),
		).rejects.toThrow("ASPIRATION_WITHDRAW_FIRST");
		const withdrawn = await withdrawAspiration(db, hco, {
			aspirationId: item.id,
			expectedVersion: published.version,
			reason: "Koreksi privasi",
		});
		expect(
			(await listPublishedAspirations(db, { limit: 50, offset: 0 })).items.find(
				(row) => row.id === item.id,
			),
		).toBeUndefined();
		const sensitive = await setAspirationSensitivity(db, hco, {
			aspirationId: item.id,
			expectedVersion: withdrawn.version,
			isSensitive: true,
			note: "Data kesehatan",
		});
		await expect(
			publishAspiration(db, hco, {
				aspirationId: item.id,
				expectedVersion: sensitive.version,
			}),
		).rejects.toThrow("ASPIRATION_SENSITIVE");
		await discardAspirationPublicDraft(db, hco, {
			aspirationId: item.id,
			expectedVersion: sensitive.version,
		});
		const detail = await aspirationDetail(db, hco, item.id);
		expect(detail.publicationStatus).toBe("NONE");
		expect(detail.publicBody).toBeNull();
		// The DB constraint independently forbids a sensitive published row.
		await expect(
			(async () =>
				db
					.update(aspirations)
					.set({
						publicationStatus: "PUBLISHED",
						publicBody: "x",
						publishedAt: new Date(),
						publishedByUserId: hco.userId,
					})
					.where(eq(aspirations.id, item.id)))(),
		).rejects.toThrow();
	});

	test("summary returns aggregate counts only", async () => {
		const summary = await aspirationSummary(db, hco);
		const total = summary.cells.reduce((sum, cell) => sum + cell.count, 0);
		const list = await listAspirations(db, hco, { limit: 1, offset: 0 });
		expect(total).toBe(list.total);
		expect(summary.sensitive).toBeGreaterThanOrEqual(1);
		expect(JSON.stringify(summary)).not.toContain(submitter.userId);
	});
});
