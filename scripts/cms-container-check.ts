// Local-only proof. No credentials, remote DB, R2 writes or production deployment.
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const compose = ["compose", "-f", "docker-compose.cms-container-test.yml"];
const results: Record<string, unknown> = {};
function docker(args: string[]) {
	const run = Bun.spawnSync(["docker", ...args], {
		cwd: root,
		stdout: "pipe",
		stderr: "pipe",
	});
	if (run.exitCode !== 0) throw new Error(`Container check failed: ${args[0]}`);
	return run.stdout.toString().trim();
}
function assert(value: unknown, label: string): asserts value {
	if (!value) throw new Error(label);
}
function probe(service: string, code: string) {
	return JSON.parse(
		docker([...compose, "exec", "-T", service, "node", "-e", code]),
	);
}
const mockName = "resora-cms-phase5-mock";
const probeName = "resora-cms-phase5-probe";
let mockCreated = false;
let probeCreated = false;
try {
	const api = probe(
		"landing",
		"fetch(process.env.CMS_API_BASE_URL+'/contents?categories=BERITA,DOKUMENTASI').then(async r=>console.log(JSON.stringify({status:r.status,cache:r.headers.get('cache-control'),body:await r.json()})))",
	);
	assert(
		api.status === 200 &&
			Array.isArray(api.body.items) &&
			api.cache.includes("no-store"),
		"NETWORK_API_FAILED",
	);
	results.networkAliasApi = "PASS";
	const user = docker([...compose, "exec", "-T", "landing", "id", "-u"]);
	assert(user !== "0", "ROOT_USER");
	const secrets = docker([
		...compose,
		"exec",
		"-T",
		"landing",
		"find",
		"/app",
		"-type",
		"f",
		"-name",
		".env*",
		"!",
		"-name",
		".env.schema",
	]);
	assert(secrets === "", "ENV_VALUES_IN_IMAGE");
	results.nonRootAndNoEnvValueFiles = "PASS";
	try {
		docker([...compose, "stop", "server"]);
		const stopped = probe(
			"landing",
			"(async()=>{const h=await fetch('http://127.0.0.1:3002/healthz'); const r=await fetch('http://127.0.0.1:3002/'); const t=await r.text();console.log(JSON.stringify({health:h.status,home:r.status,safe:t.includes('Konten belum dapat dimuat saat ini.')}))})()",
		);
		assert(
			stopped.health === 200 && stopped.home === 200 && stopped.safe,
			"UPSTREAM_FAILURE_CRASH",
		);
		results.backendStoppedLandingAlive = "PASS";
	} finally {
		docker([...compose, "start", "server"]);
	}
	const mock = `let scenario='503'; require('http').createServer((q,r)=>{if(q.url.startsWith('/control/')){scenario=q.url.split('/').pop();r.end('ok');return} if(scenario==='timeout'){setTimeout(()=>{r.writeHead(503);r.end('PRIVATE_TEST_MARKER')},7000);return}r.writeHead(Number(scenario));r.end('PRIVATE_TEST_MARKER')}).listen(8080,'0.0.0.0')`;
	docker([
		"run",
		"-d",
		"--rm",
		"--name",
		mockName,
		"--network",
		"resora-cms-container-test_default",
		"--network-alias",
		"cms-failure",
		"node:24-slim",
		"node",
		"-e",
		mock,
	]);
	mockCreated = true;
	docker([
		"run",
		"-d",
		"--rm",
		"--name",
		probeName,
		"--network",
		"resora-cms-container-test_default",
		"-e",
		"CMS_API_BASE_URL=http://cms-failure:8080/api/public/cms",
		"-e",
		"SITE_URL=https://staging.example.test",
		"resora-cms-landing:container-test",
	]);
	probeCreated = true;
	let ready = false;
	for (let i = 0; i < 40; i++) {
		try {
			docker([
				"exec",
				probeName,
				"node",
				"-e",
				"fetch('http://127.0.0.1:3002/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))",
			]);
			ready = true;
			break;
		} catch {
			await Bun.sleep(250);
		}
	}
	assert(ready, "START_WITHOUT_CMS_FAILED");
	results.sameImageDifferentRuntimeOriginAndUpstream = "PASS";
	for (const scenario of ["503", "500", "timeout"]) {
		docker([
			"exec",
			probeName,
			"node",
			"-e",
			`fetch('http://cms-failure:8080/control/${scenario}').then(r=>{if(!r.ok)process.exit(1)})`,
		]);
		const value = JSON.parse(
			docker([
				"exec",
				probeName,
				"node",
				"-e",
				"(async()=>{const start=Date.now();const r=await fetch('http://127.0.0.1:3002/berita');const t=await r.text(); const h=await fetch('http://127.0.0.1:3002/healthz');console.log(JSON.stringify({elapsed:Date.now()-start,health:h.status,boundary:r.status>=500||t.includes('data-dgst=')||t.includes('$RX('),leak:t.includes('PRIVATE_TEST_MARKER')}))})()",
			]),
		);
		assert(
			value.health === 200 && value.boundary && !value.leak,
			"FAILURE_HANDLING_FAILED",
		);
		if (scenario === "timeout")
			assert(value.elapsed >= 4500 && value.elapsed < 6800, "TIMEOUT_FAILED");
		results[scenario] = value;
	}
} finally {
	if (probeCreated) docker(["stop", probeName]);
	if (mockCreated) docker(["stop", mockName]);
	mkdirSync(resolve(root, ".private/cms-container"), { recursive: true });
	writeFileSync(
		resolve(root, ".private/cms-container/results.json"),
		JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2),
		{ mode: 0o600 },
	);
}
console.info(JSON.stringify(results, null, 2));
