import { beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { getActiveIdentity } from "@resora/auth/sr-access";
import { createDb } from "@resora/db";
import { seedOrganization } from "@resora/db/organization";
import { user } from "@resora/db/schema/auth";
import { srPeriods, userProfiles } from "@resora/db/schema/identity";
import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { canAccessDitmawaDashboard } from "../../../identity/identity-policy";
import { createDitmawaDashboard } from "../../dashboard.service";
import { databaseSources } from "../../dashboard.sources";

const TEST_DB_URL = process.env.DASHBOARD_TEST_DATABASE_URL;
const RUN = randomUUID().slice(0, 8);

// Runs every source query against a real PostgreSQL schema (synthetic data only).
describe.skipIf(!TEST_DB_URL)("Ditmawa dashboard (integration)", () => {
	const db = createDb({ DATABASE_URL: TEST_DB_URL ?? "" });
	const userId = `ditmawa-${RUN}`;
	let periodId = "";

	beforeAll(async () => {
		await migrate(db, {
			migrationsFolder: resolve(
				import.meta.dir,
				"../../../../../../db/src/migrations",
			),
		});
		await seedOrganization(db);
		await db.insert(user).values({
			id: userId,
			name: "Synthetic Ditmawa",
			email: `${userId}@example.invalid`,
			username: `dit${RUN}`,
		});
		await db.insert(userProfiles).values({
			userId,
			actor: "DITMAWA",
			mustChangePassword: false,
		});
		const [period] = await db
			.insert(srPeriods)
			.values({
				name: `Dashboard ${RUN}`,
				startsOn: "2026-01-01",
				endsOn: "2026-12-31",
			})
			.returning({ id: srPeriods.id });
		periodId = period?.id ?? "";
	});

	test("resolves an active Ditmawa identity that passes the policy", async () => {
		const identity = await getActiveIdentity(db, userId);
		expect(identity?.actor).toBe("DITMAWA");
		expect(canAccessDitmawaDashboard(identity)).toBe(true);
	});

	test("an inactive Ditmawa account has no identity", async () => {
		await db
			.update(userProfiles)
			.set({ isActive: false })
			.where(eq(userProfiles.userId, userId));
		expect(await getActiveIdentity(db, userId)).toBeNull();
		await db
			.update(userProfiles)
			.set({ isActive: true })
			.where(eq(userProfiles.userId, userId));
	});

	test("every real source query executes and no section errors", async () => {
		const dashboard = createDitmawaDashboard(databaseSources(db));
		const overview = await dashboard.overview({ periodId });
		for (const [name, section] of Object.entries(overview.sections))
			expect([name, section.state === "error"]).toEqual([name, false]);
		// Synthetic database has no events/violations/logs: empty, never zero KPIs.
		expect(overview.sections.activities.state).toBe("empty");
		expect(overview.sections.violations.state).toBe("empty");
		expect(overview.sections.dailyMinutes.state).toBe("empty");
		expect(overview.sections.cleanliness.state).toBe("empty");
		expect(overview.sections.organization.state).toBe("ready");
	});
});
