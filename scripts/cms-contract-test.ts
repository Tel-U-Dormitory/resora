import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";
import { verifyLocalProvisioningDatabase } from "../packages/api/src/modules/identity/provisioning/sr-provisioning";
import { createDb } from "../packages/db/src/index";

// Dedicated local scratch DB per run. No R2/network storage or remote env import.
const root = resolve(import.meta.dir, "..");
try {
	const config = parseEnv(
		readFileSync(resolve(root, ".private/cms-local/server.env"), "utf8"),
	);
	const url = new URL(config.DATABASE_URL ?? "");
	if (
		url.hostname !== "127.0.0.1" ||
		url.port !== "55432" ||
		url.pathname !== "/resora_identity_test_cms_local"
	)
		throw new Error("LOCAL_TARGET_REQUIRED");
	const db = createDb({ DATABASE_URL: url.href });
	try {
		await verifyLocalProvisioningDatabase(db, url.href);
		const name = `resora_identity_test_cms_contract_${randomBytes(6).toString("hex")}`;
		await db.$client.query(`CREATE DATABASE "${name}"`);
		url.pathname = `/${name}`;
		console.info(
			`Isolated CMS contract database: ${name} (:55432); fake storage only`,
		);
		const child = Bun.spawn(
			[
				process.execPath,
				"--no-env-file",
				"test",
				"packages/api/src/modules/cms/tests/integration/cms.integration.test.ts",
			],
			{
				cwd: root,
				env: { ...process.env, CMS_TEST_DATABASE_URL: url.href },
				stdout: "inherit",
				stderr: "inherit",
			},
		);
		process.exitCode = await child.exited;
		console.info(
			"Scratch database retained for inspection; no database drop/reset performed",
		);
	} finally {
		await db.$client.end();
	}
} catch {
	console.error(
		"CMS_CONTRACT_TEST_FAILED: verify local prerequisites privately",
	);
	process.exitCode = 1;
}
