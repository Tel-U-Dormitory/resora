import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const directory = resolve(import.meta.dir, "../.private/cms-container");
if (existsSync(resolve(directory, "server.env"))) {
	console.info("Container-test config exists; not overwritten");
} else {
	mkdirSync(directory, { recursive: true, mode: 0o700 });
	const password = randomBytes(32).toString("hex");
	const config = {
		NODE_ENV: "production",
		CMS_CONTAINER_TEST: "1",
		DATABASE_URL: `postgresql://postgres:${password}@postgres:5432/resora_cms_container_test`,
		BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
		AUTH_PROXY_SECRET: randomBytes(32).toString("hex"),
		BETTER_AUTH_URL: "http://127.0.0.1:3100",
		CORS_ORIGIN: "http://127.0.0.1:3101",
		AUTH_RATE_LIMIT_ENABLED: "true",
		AUTH_PERF_DIAGNOSTICS_ENABLED: "false",
		DATABASE_BACKUP_ENABLED: "false",
		PASSWORD_RESET_EMAIL_ENABLED: "false",
		DB_POOL_MAX: "3",
	};
	writeFileSync(resolve(directory, "postgres-password"), password, {
		mode: 0o600,
		flag: "wx",
	});
	writeFileSync(
		resolve(directory, "server.env"),
		`${Object.entries(config)
			.map(([key, value]) => `${key}=${value}`)
			.join("\n")}\n`,
		{ mode: 0o600, flag: "wx" },
	);
	console.info(
		"Created ignored local container-test credentials; R2/mail/remote DB disabled",
	);
}
