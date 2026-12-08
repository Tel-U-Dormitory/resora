import { afterAll, beforeAll, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import { createDb } from "@resora/db";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { enforcePublicFormLimit } from "./public-rate-limit";

const databaseUrl = process.env.PUBLIC_FORM_LIMIT_TEST_DATABASE_URL;

if (!databaseUrl) {
	test.skip("requires a disposable public-form PostgreSQL database", () => {});
} else {
	const target = new URL(databaseUrl);
	if (
		target.protocol !== "postgresql:" ||
		target.hostname !== "127.0.0.1" ||
		target.pathname !== "/resora_public_form_limit_test" ||
		target.search
	)
		throw new Error(
			"Expected the dedicated loopback public-form test database",
		);

	const first = createDb({ DATABASE_URL: databaseUrl, DB_POOL_MAX: 1 });
	const second = createDb({ DATABASE_URL: databaseUrl, DB_POOL_MAX: 1 });
	beforeAll(async () => {
		await migrate(first, {
			migrationsFolder: fileURLToPath(
				new URL("../../../../../db/src/migrations/", import.meta.url),
			),
		});
	}, 30_000);
	afterAll(async () => {
		await Promise.all([first.$client.end(), second.$client.end()]);
	});

	test("independent pools enforce one canonical IPv6 quota and allow expired buckets again", async () => {
		const results = await Promise.allSettled(
			Array.from({ length: 28 }, (_, index) =>
				enforcePublicFormLimit(
					index % 2 ? first : second,
					"submit",
					index % 2 ? "2001:db8::1" : "2001:0db8:0:0:0:0:0:1",
				),
			),
		);
		expect(
			results.filter((result) => result.status === "fulfilled"),
		).toHaveLength(20);
		for (const result of results) {
			if (result.status === "rejected")
				expect(result.reason.code).toBe("TOO_MANY_REQUESTS");
		}
		await enforcePublicFormLimit(second, "read", "2001:db8::1");
		await enforcePublicFormLimit(second, "submit", "192.0.2.1");
		await first.execute(
			sql`UPDATE public_form_rate_limits SET expires_at = now() - interval '1 second' WHERE kind = 'submit'`,
		);
		await enforcePublicFormLimit(second, "submit", "2001:db8::1");
		const actual = await first.execute(
			sql`SELECT client_key, count FROM public_form_rate_limits WHERE kind = 'submit'`,
		);
		expect(actual.rows).toEqual([{ client_key: "2001:db8::1", count: 1 }]);
	});

	test("bounded admission preserves existing buckets and reclaims expired space", async () => {
		await first.execute(sql`
			INSERT INTO public_form_rate_limits (kind, client_key, count, expires_at)
			SELECT 'read', index::text, 1, now() + interval '1 minute'
			FROM generate_series(1, 9999) AS index
		`);
		await expect(
			enforcePublicFormLimit(second, "read", "192.0.2.2"),
		).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
		await enforcePublicFormLimit(second, "read", "2001:db8::1");
		await first.execute(
			sql`UPDATE public_form_rate_limits SET expires_at = now() - interval '1 second' WHERE kind = 'read' AND client_key = '1'`,
		);
		await enforcePublicFormLimit(second, "read", "192.0.2.2");
		expect(
			(
				await first.execute(
					sql`SELECT count(*)::int AS total FROM public_form_rate_limits WHERE kind = 'read'`,
				)
			).rows,
		).toEqual([{ total: 10_000 }]);
	});
}
