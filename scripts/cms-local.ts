// Development orchestration only. No application code imports this script.
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const root = resolve(import.meta.dir, "..");
const directory = resolve(root, ".private/cms-local");
const configFile = resolve(directory, "server.env");
const databaseName = "resora_identity_test_cms_local";
const r2Keys = [
	"R2_ACCOUNT_ID",
	"R2_ACCESS_KEY_ID",
	"R2_SECRET_ACCESS_KEY",
	"R2_PRIVATE_BUCKET",
	"R2_PUBLIC_BUCKET",
	"R2_PUBLIC_BASE_URL",
] as const;

function configuration() {
	const config = parseEnv(readFileSync(configFile, "utf8"));
	const url = new URL(config.DATABASE_URL ?? "");
	if (
		config.NODE_ENV !== "development" ||
		url.protocol !== "postgresql:" ||
		url.hostname !== "127.0.0.1" ||
		url.port !== "55432" ||
		url.pathname !== `/${databaseName}` ||
		url.search ||
		url.hash ||
		!url.password
	)
		throw new Error("CMS_LOCAL_TARGET_MISMATCH");
	return config;
}

async function database() {
	const { createDb } = await import("../packages/db/src/index");
	const db = createDb({ DATABASE_URL: configuration().DATABASE_URL ?? "" });
	const identity = await db.$client.query(
		"SELECT current_database() AS name, inet_server_port() AS port, host(inet_server_addr()) AS host",
	);
	const row = identity.rows[0];
	if (
		row?.name !== databaseName ||
		row.port !== 55432 ||
		row.host !== "127.0.0.1"
	) {
		await db.$client.end();
		throw new Error("CMS_LOCAL_CONNECTED_TARGET_MISMATCH");
	}
	return db;
}

async function main() {
	const command = process.argv[2];
	if (command === "prepare") {
		if (existsSync(configFile)) {
			configuration();
			console.info("CMS local config exists; not overwritten");
			return;
		}
		mkdirSync(directory, { recursive: true, mode: 0o700 });
		const source = parseEnv(
			readFileSync(resolve(root, "apps/server/.env"), "utf8"),
		);
		if (!r2Keys.every((key) => source[key]))
			throw new Error("CMS_LOCAL_TEST_R2_CONFIG_REQUIRED");
		const password = randomBytes(32).toString("hex");
		const config: Record<string, string> = {
			NODE_ENV: "development",
			DATABASE_URL: `postgresql://postgres:${password}@127.0.0.1:55432/${databaseName}`,
			DIRECT_DB_URL: "",
			DB_SSL_CA: "",
			DB_POOL_MAX: "3",
			DB_POOL_IDLE_TIMEOUT_MS: "10000",
			BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
			BETTER_AUTH_URL: "http://127.0.0.1:3100",
			CORS_ORIGIN: "http://127.0.0.1:3101",
			AUTH_PROXY_SECRET: "",
			AUTH_RATE_LIMIT_ENABLED: "true",
			AUTH_PERF_DIAGNOSTICS_ENABLED: "false",
			PASSWORD_RESET_EMAIL_ENABLED: "false",
			DATABASE_BACKUP_ENABLED: "false",
			SMTP_USER: "",
			SMTP_PASS: "",
			SMTP_PORT: "465",
		};
		for (const key of r2Keys) config[key] = source[key] ?? "";
		writeFileSync(resolve(directory, "postgres-password"), password, {
			mode: 0o600,
			flag: "wx",
		});
		writeFileSync(
			configFile,
			`${Object.entries(config)
				.map(([key, value]) => `${key}=${JSON.stringify(value)}`)
				.join("\n")}\n`,
			{ mode: 0o600, flag: "wx" },
		);
		console.info(
			"Created ignored CMS local config; copied test R2 settings only. No credentials printed.",
		);
		return;
	}
	if (command === "migrate") {
		const db = await database();
		try {
			const requireDb = createRequire(
				resolve(root, "packages/db/package.json"),
			);
			const { migrate } = requireDb("drizzle-orm/node-postgres/migrator");
			console.info(`Verified loopback database ${databaseName}:55432`);
			await migrate(db, {
				migrationsFolder: resolve(root, "packages/db/src/migrations"),
			});
			const result = await db.$client.query(
				"SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations",
			);
			console.info(`Local migrations applied: ${result.rows[0].count}`);
		} finally {
			await db.$client.end();
		}
		return;
	}
	if (command === "seed") {
		const db = await database();
		try {
			const { bootstrapSystemAdmin } = await import(
				"../packages/api/src/modules/identity/provisioning/system-admin-bootstrap"
			);
			const config = configuration();
			const existing = await db.$client.query(
				"SELECT u.id FROM public.\"user\" u JOIN user_profiles p ON p.user_id=u.id WHERE u.username=$1 AND p.actor='SYSTEM_ADMIN'",
				["cms.local.editor"],
			);
			if (existing.rowCount) {
				console.info(
					"Synthetic editor already exists; no password reset performed",
				);
				return;
			}
			const result = await bootstrapSystemAdmin({
				db,
				target: {
					mode: "local",
					url: config.DATABASE_URL ?? "",
					database: databaseName,
				},
				projectRoot: root,
				input: {
					username: "cms.local.editor",
					name: "SIMULASI — CMS Local Editor",
					email: "cms-local-editor@example.invalid",
				},
				mode: "apply",
				authConfig: {
					NODE_ENV: "development",
					BETTER_AUTH_URL: "http://127.0.0.1:3100",
					CORS_ORIGIN: "http://127.0.0.1:3101",
					BETTER_AUTH_SECRET: config.BETTER_AUTH_SECRET ?? "",
				},
			});
			console.info(
				`Synthetic editor created; initial password change required. Private credentials: ${result.credentialsFile}`,
			);
		} finally {
			await db.$client.end();
		}
		return;
	}
	if (command === "server") {
		const config = configuration();
		Object.assign(process.env, config);
		process.chdir(resolve(root, "apps/server"));
		const { ENV } = await import("../apps/server/src/env.server");
		if (
			ENV.DATABASE_URL !== config.DATABASE_URL ||
			ENV.NODE_ENV !== "development" ||
			ENV.DB_SSL_CA
		)
			throw new Error("CMS_LOCAL_RUNTIME_ENV_MISMATCH");
		const db = await database();
		await db.$client.end();
		const { createApp } = await import("../apps/server/src/app");
		const services = await import("../apps/server/src/services");
		// Native development listener, not production ingress: no proxy credential.
		const server = createApp(
			{
				auth: services.auth,
				db: services.db,
				storage: services.storage,
				authConfig: ENV,
			},
			ENV.CORS_ORIGIN,
		).listen(3100, "127.0.0.1", () =>
			console.info(
				"CMS local backend: http://127.0.0.1:3100 (isolated DB :55432)",
			),
		);
		await new Promise<void>((done, reject) => {
			server.once("close", done);
			server.once("error", reject);
			for (const signal of ["SIGINT", "SIGTERM"] as const)
				process.once(signal, () =>
					server.close(() => void services.db.$client.end()),
				);
		});
		return;
	}
	if (command === "web" || command === "landing" || command === "probe") {
		const landing = command !== "web";
		const cwd = landing
			? resolve(
					process.env.LANDING_REPO_PATH ??
						resolve(root, "../landing-page-asrama"),
				)
			: resolve(root, "apps/web");
		if (landing && !existsSync(resolve(cwd, "package.json")))
			throw new Error("CMS_LOCAL_LANDING_REPOSITORY_REQUIRED");
		const env = {
			...process.env,
			NODE_ENV: "development",
			RESORA_CMS_LOCAL: "1",
			NEXT_PUBLIC_SERVER_URL: "http://127.0.0.1:3100",
			SERVER_URL: "http://127.0.0.1:3100",
			API_UPSTREAM_URL: "http://127.0.0.1:3100",
			RESORA_EVALUATOR_MODE: "false",
			RESORA_EVALUATOR_ACCOUNTS: "",
			CMS_API_BASE_URL: "http://127.0.0.1:3100/api/public/cms",
			NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3002",
			SITE_URL: "http://127.0.0.1:3002",
			PUBLIC_CONTENT_FIXTURES: "0",
		};
		if (command === "probe") {
			const probe = Bun.spawn(
				[
					process.execPath,
					"--no-env-file",
					"-e",
					'if(process.env.PUBLIC_CONTENT_FIXTURES!=="0") throw new Error("FIXTURES_ENABLED"); const r=await fetch(process.env.CMS_API_BASE_URL+"/contents",{signal:AbortSignal.timeout(5000),cache:"no-store"});const b=await r.json();if(!r.ok||!Array.isArray(b.items))throw new Error("UPSTREAM_INVALID");console.log("PASS: server-side CMS reachability from landing cwd; fixture flag=0; HTTP",r.status);',
				],
				{ cwd, env, stdout: "inherit", stderr: "inherit" },
			);
			process.exitCode = await probe.exited;
			return;
		}
		const child = Bun.spawn(
			[
				process.execPath,
				resolve(cwd, "node_modules/next/dist/bin/next"),
				"dev",
				"--hostname",
				"127.0.0.1",
				"--port",
				landing ? "3002" : "3101",
			],
			{ cwd, env, stdout: "inherit", stderr: "inherit" },
		);
		for (const signal of ["SIGINT", "SIGTERM"] as const)
			process.on(signal, () => child.kill(signal));
		process.exitCode = await child.exited;
		return;
	}
	throw new Error(
		"Usage: bun --no-env-file scripts/cms-local.ts prepare|migrate|seed|server|web|landing|probe",
	);
}

try {
	await main();
} catch (error) {
	if (error instanceof Error && /^CMS_LOCAL_[A-Z_]+$/.test(error.message))
		console.error(error.message);
	else if (error instanceof Error) console.error(`Failure type: ${error.name}`);
	console.error(
		"CMS_LOCAL_FAILED: inspect local prerequisites/configuration privately; no secrets logged",
	);
	process.exitCode = 1;
}
