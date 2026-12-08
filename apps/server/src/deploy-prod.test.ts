import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

test("production release engine passes the offline POSIX deployment scenarios", () => {
	const suite = fileURLToPath(
		new URL("../../../tests/deployment/test_release.py", import.meta.url),
	);
	const result = spawnSync("python3", ["-I", suite], {
		encoding: "utf8",
		timeout: 350_000,
	});
	expect(result.status, result.error?.message ?? result.stderr).toBe(0);
}, 360_000);
