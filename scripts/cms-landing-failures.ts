// Production HTTP failure proof with a loopback synthetic upstream. No browser,
// database, credentials or R2 access. Requires the landing production build.
import { closeSync, openSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const directory = resolve(root, ".private/cms-local");
const results: Record<string, unknown> = {};
let scenario = "http500";
const privateMarker = "PRIVATE_UPSTREAM_DETAIL_MUST_NOT_REACH_VISITOR";
const mock = Bun.serve({
	hostname: "127.0.0.1",
	port: 0,
	async fetch() {
		if (scenario === "timeout") await Bun.sleep(6_000);
		if (scenario === "invalid-json") return new Response("not JSON");
		if (scenario === "invalid-shape")
			return Response.json({
				items: [{ private: privateMarker }],
				page: 1,
				pageSize: 12,
				total: 1,
			});
		return new Response(privateMarker, {
			status: scenario === "http503" ? 503 : 500,
		});
	},
});
const logFd = openSync(
	resolve(directory, "phase4-production-server.log"),
	"w",
	0o600,
);
const child = Bun.spawn(
	[
		process.execPath,
		resolve(root, "apps/landing/node_modules/next/dist/bin/next"),
		"start",
		"--hostname",
		"127.0.0.1",
		"--port",
		"3103",
	],
	{
		cwd: resolve(root, "apps/landing"),
		env: {
			...process.env,
			NODE_ENV: "production",
			CMS_API_BASE_URL: `http://127.0.0.1:${mock.port}/api/public/cms`,
			NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3103",
			SITE_URL: "http://127.0.0.1:3103",
			PUBLIC_CONTENT_FIXTURES: "0",
		},
		stdout: logFd,
		stderr: logFd,
	},
);
function assert(value: unknown): asserts value {
	if (!value) throw new Error("FAILURE_CHECK_FAILED");
}
async function check(label: string) {
	const home = await fetch("http://127.0.0.1:3103/", {
		signal: AbortSignal.timeout(15_000),
	});
	const homeHtml = await home.text();
	assert(
		home.status === 200 &&
			homeHtml.includes("Kabar asrama") &&
			homeHtml.includes("Konten belum dapat dimuat saat ini."),
	);
	const list = await fetch("http://127.0.0.1:3103/berita", {
		signal: AbortSignal.timeout(15_000),
	});
	const listHtml = await list.text();
	writeFileSync(resolve(directory, `phase4-${label}-list.html`), listHtml, {
		mode: 0o600,
	});
	assert(
		list.status !== 404 &&
			(list.status >= 500 ||
				listHtml.includes("data-dgst=") ||
				listHtml.includes("$RX(")),
	);
	for (const html of [homeHtml, listHtml])
		assert(
			!html.includes(privateMarker) &&
				!html.includes("cms-client.ts") &&
				!html.includes("CmsSourceError:"),
		);
	results[label] = {
		status: "PASS",
		homepageHttp: home.status,
		listHttp: list.status,
		errorBoundary: "server error/digest; not 404",
		upstreamDetailsExposed: false,
	};
}
try {
	let ready = false;
	for (let count = 0; count < 100; count++) {
		try {
			const response = await fetch("http://127.0.0.1:3103/pengumuman", {
				redirect: "manual",
				signal: AbortSignal.timeout(500),
			});
			if (response.status === 307) {
				ready = true;
				break;
			}
		} catch {
			/* Wait only for this child listener; never another service. */
		}
		if (child.exitCode !== null) break;
		await Bun.sleep(100);
	}
	assert(ready);
	for (const value of [
		"http500",
		"http503",
		"invalid-json",
		"invalid-shape",
		"timeout",
	]) {
		scenario = value;
		await check(value);
	}
	await mock.stop(true);
	await check("upstream-stopped");
} catch {
	results[scenario] = {
		status: "FAIL",
		reason: "Inspect private production test log; no credentials printed",
	};
	process.exitCode = 1;
} finally {
	await mock.stop(true);
	child.kill("SIGTERM");
	await child.exited;
	closeSync(logFd);
	writeFileSync(
		resolve(directory, "phase4-failures.json"),
		JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2),
		{ mode: 0o600 },
	);
	console.info(JSON.stringify(results, null, 2));
}
