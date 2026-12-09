import { randomBytes } from "node:crypto";
import { mkdir, realpath } from "node:fs/promises";
import { relative, resolve } from "node:path";
import {
	ProvisioningError,
	parseSrCsv,
	provisionSrAccounts,
} from "@resora/api/modules/identity/identity-provisioning.public";
import { createDb, type Database } from "@resora/db";
import {
	assertLocalPgEnvironment,
	LocalDatabaseError,
	localMigrationTarget,
	verifyLocalConnection,
	withLocalConnection,
} from "@resora/db/local-development";
import {
	OrganizationConflictError,
	seedOrganization,
} from "@resora/db/organization";
import { ENV } from "../env.server";

const csv = `nim,name,email,department,position,building,is_active
uat.clean.a,UAT Clean-Dorm SR A,uat.clean.a@example.invalid,HCO,ANGGOTA,A,true
uat.clean.b,UAT Clean-Dorm SR B,uat.clean.b@example.invalid,HCO,ANGGOTA,B,true
uat.clean.kadep,UAT Clean-Dorm Kadep Adaptif,uat.clean.kadep@example.invalid,ADAPTIF,KADEP,A,true`;
const buildings = ["A", "B"];
const floors = ["UAT Clean-Dorm Lantai 1", "UAT Clean-Dorm Lantai 2"];
const tenureName = "UAT Clean-Dorm Foundation";
const roomLabel = "'UAT-' || b.code || right(f.label, 1) || '0' || n";

class FixtureError extends Error {}

async function checkFixtureInputs(db: Database) {
	const {
		rows: [status],
	} = await db.$client.query<{
		inventory_conflict: boolean;
		tenure_conflict: boolean;
		public_tables: number;
	}>(
		`
		SELECT EXISTS (
			SELECT 1 FROM clean_dorm_floors f JOIN buildings b ON b.id = f.building_id
			LEFT JOIN clean_dorm_rooms r ON r.floor_id = f.id
			WHERE b.code = ANY($1::text[]) AND (
				NOT (f.label = ANY($2::text[])) OR
				(r.id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM generate_series(1, 3) AS n WHERE r.label = ${roomLabel}))
			)
		) AS inventory_conflict,
		EXISTS (
			SELECT 1 FROM sr_periods WHERE name = $3
			AND (statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date NOT BETWEEN starts_on AND ends_on
		) AS tenure_conflict,
		(SELECT count(*)::int FROM pg_tables WHERE schemaname = 'public') AS public_tables
	`,
		[buildings, floors, tenureName],
	);
	if (!status || status.inventory_conflict || status.tenure_conflict)
		throw new FixtureError("CLEAN_DORM_FIXTURE_INVENTORY_OR_TENURE_CONFLICT");
	return status.public_tables;
}

async function prepareInventoryAndTenure(db: Database, usernames: string[]) {
	const client = await db.$client.connect();
	try {
		await client.query("BEGIN");
		await client.query(
			`INSERT INTO clean_dorm_floors (building_id, label)
			SELECT b.id, label FROM buildings b CROSS JOIN unnest($2::text[]) AS label
			WHERE b.code = ANY($1::text[]) AND b.is_active
			ON CONFLICT (building_id, label) DO NOTHING`,
			[buildings, floors],
		);
		await client.query(
			`INSERT INTO clean_dorm_rooms (floor_id, label)
			SELECT f.id, ${roomLabel} FROM clean_dorm_floors f
			JOIN buildings b ON b.id = f.building_id CROSS JOIN generate_series(1, 3) AS n
			WHERE b.code = ANY($1::text[]) AND b.is_active AND f.label = ANY($2::text[])
			ON CONFLICT (floor_id, label) DO NOTHING`,
			[buildings, floors],
		);
		await client.query(
			`INSERT INTO sr_periods (name, starts_on, ends_on)
			SELECT $1, today - 1, today + 30 FROM (SELECT (statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date AS today) AS jakarta
			ON CONFLICT (name) DO NOTHING`,
			[tenureName],
		);
		await client.query(
			`INSERT INTO sr_period_memberships (user_id, period_id)
			SELECT u.id, p.id FROM "user" u JOIN sr_profiles s ON s.user_id = u.id
			CROSS JOIN sr_periods p WHERE u.username = ANY($1::text[]) AND p.name = $2
			ON CONFLICT (user_id, period_id) DO NOTHING`,
			[usernames, tenureName],
		);
		await client.query("COMMIT");
	} catch (error) {
		await client.query("ROLLBACK");
		throw error;
	} finally {
		client.release();
	}
}

async function main() {
	const args = process.argv.slice(2);
	if (args.length !== 1 || !["--check", "--apply"].includes(args[0] ?? ""))
		throw new FixtureError("CLEAN_DORM_FIXTURE_USE_CHECK_OR_APPLY");
	assertLocalPgEnvironment();
	const target = localMigrationTarget(ENV);
	if (
		ENV.DB_SSL_CA ||
		ENV.BETTER_AUTH_URL !== "http://localhost:3000" ||
		ENV.CORS_ORIGIN !== "http://localhost:3001"
	)
		throw new FixtureError(
			"CLEAN_DORM_FIXTURE_REQUIRES_LOCAL_AUTH_AND_DATABASE_SETTINGS",
		);
	if (target.key === "DIRECT_DB_URL")
		await withLocalConnection(target.credentials, async () => {});
	const db = createDb({ DATABASE_URL: ENV.DATABASE_URL, DB_POOL_MAX: 1 });
	try {
		const client = await db.$client.connect();
		try {
			await verifyLocalConnection(client, target.runtime.user);
		} finally {
			client.release();
		}
		const publicTables = await checkFixtureInputs(db);
		const refs = await seedOrganization(db, false);
		const repositoryRoot = await realpath(
			resolve(import.meta.dir, "../../../.."),
		);
		const projectRoot = resolve(repositoryRoot, "tmp/clean-dorm-uat");
		const usernames = parseSrCsv(csv).map((row) => row.nim);
		const options = {
			db,
			csv,
			projectRoot,
			authConfig: {
				BETTER_AUTH_URL: ENV.BETTER_AUTH_URL,
				CORS_ORIGIN: ENV.CORS_ORIGIN,
				BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
			},
		};
		console.info(
			`Verified local target: 127.0.0.1:5432/resora (${publicTables} public tables)`,
		);
		console.info(`Missing dictionary entries: ${JSON.stringify(refs)}`);
		console.info(
			`Fixture: buildings A and B, 4 floors, 12 rooms, ${usernames.length} synthetic SR accounts, 1 SR tenure period`,
		);
		if (args[0] === "--check") {
			if (Object.values(refs).every((count) => count === 0)) {
				const result = await provisionSrAccounts({
					...options,
					mode: "dry-run",
				});
				console.info(
					`Account preview: would create ${result.created}, already present ${result.unchanged}`,
				);
			} else
				console.info(
					"Account preview requires the canonical dictionaries to be seeded first.",
				);
			return;
		}
		// Give the existing exporter its own private directory without changing workspace ACLs.
		await mkdir(projectRoot, { recursive: true });
		if ((await realpath(projectRoot)) !== projectRoot)
			throw new FixtureError("CLEAN_DORM_FIXTURE_EXPORT_DIRECTORY_REDIRECTED");
		await seedOrganization(db);
		const result = await provisionSrAccounts({ ...options, mode: "apply" });
		if (result.credentialsFile)
			console.info(
				`Private credentials: ${relative(repositoryRoot, result.credentialsFile)} (check adjacent status.json)`,
			);
		await prepareInventoryAndTenure(db, usernames);
		console.info(
			`Fixture ready. SR accounts created: ${result.created}, already present: ${result.unchanged}.`,
		);
	} finally {
		await db.$client.end();
	}
}

try {
	await main();
} catch (error) {
	console.error(
		error instanceof FixtureError ||
			error instanceof LocalDatabaseError ||
			error instanceof ProvisioningError ||
			error instanceof OrganizationConflictError
			? error.message
			: "CLEAN_DORM_FIXTURE_FAILED_CHECK_LOCAL_CONFIG_AND_SCHEMA",
	);
	process.exitCode = 1;
}
