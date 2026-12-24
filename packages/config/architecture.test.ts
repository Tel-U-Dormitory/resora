import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { repositorySources, violations } from "./src/architecture";

const modulePath = (name: string, file: string) =>
	`packages/api/src/modules/${name}/${file}.ts`;
test("public contracts pass; private relative/alias imports, dynamic imports and cycles fail", () => {
	const a = modulePath("broadcast", "broadcast.service");
	const b = modulePath("identity", "identity.public");
	expect(
		violations(
			new Map([
				[a, 'import { x } from "../identity/identity.public";'],
				[b, "export const x = 1;"],
			]),
		),
	).toEqual([]);
	for (const source of [
		'import "../identity/identity-policy";',
		'import "@resora/api/modules/identity/identity-policy";',
		'import("../identity/identity-policy");',
	]) {
		expect(
			violations(
				new Map([
					[a, source],
					[modulePath("identity", "identity-policy"), ""],
				]),
			).join(),
		).toContain("private module import");
	}
	expect(
		violations(
			new Map([
				[a, 'import "../identity/identity.public";'],
				[b, 'import "../broadcast/broadcast.public";'],
				[modulePath("broadcast", "broadcast.public"), ""],
			]),
		).join(),
	).toContain("cycle:");
});
test("foreign tables, application SQL imports and transitive browser/server leaks fail", () => {
	const table = "packages/db/src/schema/identity.ts";
	expect(
		violations(
			new Map([
				[
					modulePath("broadcast", "broadcast.service"),
					'import { userProfiles } from "@resora/db/schema/identity";',
				],
				[table, ""],
			]),
		).join(),
	).toContain("foreign table access");
	expect(
		violations(
			new Map([
				[
					"packages/api/src/application/workflow.ts",
					'import "@resora/db/schema/identity";',
				],
				[table, ""],
			]),
		).join(),
	).toContain("application persistence access");
	expect(
		violations(
			new Map([
				[
					"apps/web/src/features/broadcast/view.tsx",
					'"use client"; import "./helper";',
				],
				["apps/web/src/features/broadcast/helper.ts", 'import "node:crypto";'],
			]),
		).join(),
	).toContain("server dependency in browser");
});
test("type-only references are safe and frontend feature boundaries reject private access", () => {
	expect(
		violations(
			new Map([
				[
					"apps/web/src/features/broadcast/view.tsx",
					'"use client"; import type { X } from "node:crypto";',
				],
			]),
		),
	).toEqual([]);
	expect(
		violations(
			new Map([
				[
					"apps/web/src/features/broadcast/view.tsx",
					'import "../identity/auth/login-form";',
				],
				["apps/web/src/features/identity/auth/login-form.tsx", ""],
			]),
		).join(),
	).toContain("private feature import");
});

test("raw SQL, relational queries, external private consumers and client/server entries are guarded", () => {
	for (const code of [
		"db.execute(sql`select * from events`)",
		"db.query.events.findMany()",
		"db.execute(sql`select * from activity_registration_configs`)",
		"db.query.activityRegistrationConfigs.findMany()",
		"db.execute(sql`select * from activity_registrations`)",
		"db.query.activityRegistrations.findMany()",
		"db.execute(sql`select * from clean_dorm_room_targets`)",
		"db.query.cleanDormPeriods.findMany()",
	]) {
		expect(
			violations(new Map([[modulePath("broadcast", "service"), code]])).join(),
		).toContain("foreign SQL table access");
	}
	expect(
		violations(
			new Map([
				[
					"apps/server/src/job.ts",
					'import "@resora/api/modules/broadcast/broadcast.service";',
				],
				[modulePath("broadcast", "broadcast.service"), ""],
			]),
		).join(),
	).toContain("private module import");
	expect(
		violations(
			new Map([
				[
					"apps/web/src/features/identity/view.tsx",
					'"use client"; import "./server";',
				],
				["apps/web/src/features/identity/server.ts", ""],
			]),
		).join(),
	).toContain("server dependency in browser");
});

test("routers are mounted only by the composition root", () => {
	const router = modulePath("cms", "cms.router");
	expect(
		violations(
			new Map([
				[
					"packages/api/src/routers/index.ts",
					'import "../modules/cms/cms.router";',
				],
				[router, ""],
			]),
		),
	).toEqual([]);
	expect(
		violations(
			new Map([
				[
					modulePath("daily-log", "daily-log.service"),
					'import "../cms/cms.router";',
				],
				[router, ""],
			]),
		).join(),
	).toContain("private module import");
});

test("a dependency cycle through browser-safe contracts is still a cycle", () => {
	expect(
		violations(
			new Map([
				[
					modulePath("events", "roster"),
					'import "../committee/committee.contracts";',
				],
				[
					modulePath("committee", "committee.contracts"),
					'import "../events/events.public";',
				],
				[modulePath("events", "events.public"), ""],
			]),
		).join(),
	).toContain("cycle:");
});

test("ownerless code cannot touch tables; owners, scripts and auth infrastructure are scoped", () => {
	const violationsTable = "packages/db/src/schema/violations.ts";
	for (const path of [
		"packages/api/src/transport/x.router.ts",
		"packages/api/src/utils/helper.ts",
		"apps/server/src/public-x.ts",
		"apps/web/src/features/x/view.tsx",
	])
		expect(
			violations(
				new Map([
					[
						path,
						'import { violationsReports } from "@resora/db/schema/violations";',
					],
					[violationsTable, ""],
				]),
			).join(),
		).toContain("ownerless persistence access");
	expect(
		violations(
			new Map([
				[
					"apps/server/src/scripts/seed.ts",
					'import "@resora/db/schema/violations";',
				],
				[violationsTable, ""],
			]),
		),
	).toEqual([]);
	expect(
		violations(
			new Map([
				[
					"packages/auth/src/index.ts",
					'import { violationsReports } from "@resora/db/schema/violations";',
				],
				[violationsTable, ""],
			]),
		).join(),
	).toContain("foreign table access");
	expect(
		violations(
			new Map([
				[
					"packages/auth/src/sr-access.ts",
					'import { dtMemberships } from "@resora/db/schema/dt";',
				],
				["packages/db/src/schema/dt.ts", ""],
			]),
		),
	).toEqual([]);
	expect(
		violations(
			new Map([
				[
					modulePath("violations", "service"),
					"db.execute(sql`delete from rate_limit`)",
				],
			]),
		).join(),
	).toContain("foreign SQL table access");
});

test("events tables belong to Events, not to the Attendance module", () => {
	const schema = "packages/db/src/schema/events.ts";
	expect(
		violations(
			new Map([
				[
					modulePath("events", "event-queries"),
					'import { events } from "@resora/db/schema/events";',
				],
				[schema, ""],
			]),
		),
	).toEqual([]);
	expect(
		violations(
			new Map([
				[
					modulePath("attendance", "reporting"),
					'import { events } from "@resora/db/schema/events";',
				],
				[schema, ""],
			]),
		).join(),
	).toContain("foreign table access");
});

test("the repository has no production boundary exceptions", () => {
	const root = fileURLToPath(new URL("../../", import.meta.url));
	expect(violations(repositorySources(root))).toEqual([]);
	// Membaca seluruh kode; di CI bisa lewat dari batas bawaan 5 detik.
}, 30_000);

test("root verification scripts reference existing files after module moves", () => {
	const root = fileURLToPath(new URL("../../", import.meta.url));
	const manifest = JSON.parse(
		readFileSync(resolve(root, "package.json"), "utf8"),
	);
	for (const command of Object.values(manifest.scripts) as string[]) {
		for (const match of command.matchAll(
			/\b(?:apps|packages|scripts|tests)\/[^\s]+\.(?:tsx?|mjs)\b/g,
		)) {
			expect(existsSync(resolve(root, match[0]))).toBe(true);
		}
	}
});

test("test fixtures may cross owners but production cannot import test code", () => {
	const fixture =
		"packages/api/src/application/internal-events/tests/fixtures/event-workflow.ts";
	const sources = new Map([
		[fixture, 'import "@resora/db/schema/attendance";'],
		["packages/db/src/schema/attendance.ts", ""],
	]);
	expect(violations(sources)).toEqual([]);
	for (const specifier of [
		"../tests/fixtures/event-workflow",
		"../tests/sample.test",
	]) {
		const target = specifier.endsWith(".test")
			? "packages/api/src/application/internal-events/tests/sample.test.ts"
			: fixture;
		const check = new Map([
			...sources,
			[target, ""],
			[
				"packages/api/src/application/internal-events/live/run.ts",
				`import "${specifier}";`,
			],
		]);
		expect(violations(check).join()).toContain(
			"production import of test support",
		);
	}
});
