// Only the dedicated local container-test Compose may use this migration entry.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createDb } from "../packages/db/src/index";

try {
	const url = new URL(process.env.DATABASE_URL ?? "");
	if (
		url.protocol !== "postgresql:" ||
		url.hostname !== "postgres" ||
		url.port !== "5432" ||
		url.pathname !== "/resora_cms_container_test" ||
		url.search ||
		url.hash ||
		process.env.CMS_CONTAINER_TEST !== "1"
	)
		throw new Error("TEST_TARGET_REQUIRED");
	const db = createDb({ DATABASE_URL: url.href });
	try {
		const result = await db.$client.query(
			"SELECT current_database() AS name, inet_server_port() AS port",
		);
		if (
			result.rows[0]?.name !== "resora_cms_container_test" ||
			result.rows[0]?.port !== 5432
		)
			throw new Error("CONNECTED_TARGET_MISMATCH");
		const root = resolve(import.meta.dir, "..");
		const { migrate } = createRequire(
			resolve(root, "packages/db/package.json"),
		)("drizzle-orm/node-postgres/migrator");
		await migrate(db, {
			migrationsFolder: resolve(root, "packages/db/src/migrations"),
		});
		console.info("Dedicated local container-test migrations: PASS");
	} finally {
		await db.$client.end();
	}
} catch {
	console.error("CMS_CONTAINER_TEST_MIGRATION_FAILED; no remote fallback");
	process.exitCode = 1;
}
