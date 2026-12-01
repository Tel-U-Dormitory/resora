import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { PoolClient } from "pg";
import { ENV } from "../src/env";
import {
	assertLocalPgEnvironment,
	LocalDatabaseError,
	localMigrationTarget,
	withLocalConnection,
} from "../src/local-development";
import { inspectMigrationHistory, migrationFailure } from "./migrate";
import {
	type LocalMigrations,
	localMigrations,
	MigrationError,
} from "./migration-target";

export { localMigrationTarget } from "../src/local-development";

async function localPreflight(client: PoolClient, local: LocalMigrations) {
	await client.query("BEGIN READ ONLY");
	try {
		const pending = await inspectMigrationHistory(client, local);
		if (!pending.length) return pending;
		// The current Drizzle migrator would rewrite rows in legacy history tables.
		const { rows } = await client.query<{ legacy: boolean }>(`
			SELECT to_regclass('drizzle.__drizzle_migrations') IS NOT NULL AND
				(SELECT count(*) FROM pg_attribute
				 WHERE attrelid = to_regclass('drizzle.__drizzle_migrations')
				 AND attname IN ('name', 'applied_at') AND NOT attisdropped) <> 2 AS legacy
		`);
		if (rows[0]?.legacy !== false)
			throw new MigrationError(
				"LOCAL_MIGRATION_LEGACY_HISTORY_REQUIRES_REVIEW",
			);
		return pending;
	} finally {
		await client.query("ROLLBACK");
	}
}

async function main(args: string[]) {
	if (args.length !== 1 || !["--check", "--apply"].includes(args[0] ?? ""))
		throw new MigrationError("LOCAL_MIGRATION_USE_CHECK_OR_APPLY");
	assertLocalPgEnvironment();
	await import("varlock/auto-load");
	const { runtime, credentials, key } = localMigrationTarget(ENV);
	const root = resolve(import.meta.dir, "../../..");
	const local = localMigrations(root);
	const apply = args[0] === "--apply";
	if (key === "DIRECT_DB_URL")
		await withLocalConnection(runtime, async () => {});
	await withLocalConnection(credentials, async (client) => {
		if (apply) {
			const { rows } = await client.query<{ locked: boolean }>(
				"SELECT pg_try_advisory_lock(hashtext('resora:local-migration')) AS locked",
			);
			if (!rows[0]?.locked)
				throw new MigrationError("LOCAL_MIGRATION_ALREADY_RUNNING");
		}
		const pending = await localPreflight(client, local);
		console.info(
			`Verified local target: ${credentials.host}:${credentials.port}/${credentials.database} (${key})`,
		);
		console.info(`Pending migrations: ${pending.length}/${local.length}`);
		for (const migration of pending) console.info(migration.name);
		if (!apply) return;
		if (pending.length === 0) {
			console.info("Local migration: already up to date");
			return;
		}
		await migrate(drizzle({ client }), {
			migrationsFolder: resolve(root, "packages/db/src/migrations"),
		});
		if ((await localPreflight(client, local)).length)
			throw new MigrationError("POST_MIGRATION_HISTORY_INCOMPLETE");
		console.info("Local migration: PASS");
	});
}

if (import.meta.main) {
	try {
		await main(process.argv.slice(2));
	} catch (error) {
		const failure =
			error instanceof LocalDatabaseError
				? error.message
				: migrationFailure(error);
		console.error(
			failure ===
				"MIGRATION_FAILED_CHECK_PRIVATE_CONFIG_TLS_PERMISSIONS_AND_HISTORY"
				? "LOCAL_MIGRATION_FAILED_CHECK_CONFIG_PERMISSIONS_AND_HISTORY"
				: failure,
		);
		process.exitCode = 1;
	}
}
