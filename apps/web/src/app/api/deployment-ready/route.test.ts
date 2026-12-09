import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { createHmac, randomBytes } from "node:crypto";
import { GET } from "./route";

const key = "10".repeat(32);
let nonce: string;
const challengeAt = (offset: number) =>
	`${Math.floor(Date.now() / 1_000) + offset}.${randomBytes(32).toString("hex")}`;
const sha = "a".repeat(40);
const web = `sha256:${"c".repeat(64)}`;
const server = `sha256:${"d".repeat(64)}`;
const environment = {
	RESORA_RELEASE_PROBE_KEY: key,
	RESORA_RELEASE_SHA: sha,
	RESORA_RELEASE_WEB_DIGEST: web,
	RESORA_RELEASE_SERVER_DIGEST: server,
	SERVER_URL: "http://server:3002",
};
const previous: Record<string, string | undefined> = {};
const sign = (text: string) =>
	createHmac("sha256", Buffer.from(key, "hex")).update(text).digest("hex");

beforeEach(() => {
	nonce = challengeAt(0);
	for (const [name, value] of Object.entries(environment)) {
		previous[name] = process.env[name];
		process.env[name] = value;
	}
});
afterEach(() => {
	for (const [name, value] of Object.entries(previous)) {
		if (value === undefined) delete process.env[name];
		else process.env[name] = value;
	}
});

function probe(proof?: string, extra = "") {
	return new Request(
		`https://resora.example.test/api/deployment-ready?nonce=${nonce}${extra}`,
		{
			headers: proof ? { "x-resora-release-proof": proof } : undefined,
		},
	);
}

test("only the authenticated fresh challenge receives a private non-cacheable reply bound to both digests", async () => {
	const fetch = spyOn(globalThis, "fetch").mockResolvedValue(
		new Response(null, { status: 204 }),
	);
	try {
		expect((await GET(probe())).status).toBe(404);
		expect((await GET(probe(sign("check:another-nonce")))).status).toBe(404);
		expect(
			(await GET(probe(sign(`check:${nonce}`), "&nonce=duplicate"))).status,
		).toBe(404);
		expect(fetch).not.toHaveBeenCalled();
		const response = await GET(probe(sign(`check:${nonce}`)));
		expect(response.status).toBe(200);
		expect(response.headers.get("cache-control")).toBe("private, no-store");
		expect(await response.text()).toBe(
			sign(["ready", nonce, sha, web, server].join(":")),
		);
		expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(404);
		expect(fetch).toHaveBeenCalledWith("http://server:3002/deployment-ready", {
			cache: "no-store",
			redirect: "error",
			signal: expect.any(AbortSignal),
		});
		expect(fetch).toHaveBeenCalledTimes(1);
	} finally {
		fetch.mockRestore();
	}
});

test("expired, future and oversized challenges fail before contacting Express", async () => {
	const fetch = spyOn(globalThis, "fetch");
	try {
		for (const offset of [-60, 60]) {
			nonce = challengeAt(offset);
			expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(404);
		}
		nonce = challengeAt(0);
		expect(
			(await GET(probe(sign(`check:${nonce}`), `&x=${"x".repeat(600)}`)))
				.status,
		).toBe(404);
		expect(fetch).not.toHaveBeenCalled();
	} finally {
		fetch.mockRestore();
	}
});

test("a challenge is consumed before the readiness request finishes", async () => {
	const backend = Promise.withResolvers<Response>();
	const fetch = spyOn(globalThis, "fetch").mockReturnValue(backend.promise);
	try {
		const proof = sign(`check:${nonce}`);
		const pending = Promise.all([
			GET(probe(proof)),
			GET(probe(proof)),
			GET(probe(proof)),
		]);
		expect(fetch).toHaveBeenCalledTimes(1);
		backend.resolve(new Response(null, { status: 204 }));
		expect((await pending).map((response) => response.status)).toEqual([
			200, 404, 404,
		]);
		expect((await GET(probe(proof))).status).toBe(404);
		expect(fetch).toHaveBeenCalledTimes(1);
	} finally {
		backend.resolve(new Response(null, { status: 503 }));
		fetch.mockRestore();
	}
});

test("a full replay cache fails closed and expires consumed entries without accepting expired proofs", async () => {
	let now = Date.now() + 120_000;
	const clock = spyOn(Date, "now").mockImplementation(() => now);
	const fetch = spyOn(globalThis, "fetch").mockResolvedValue(
		new Response(null, { status: 204 }),
	);
	try {
		for (let index = 0; index < 128; index++) {
			nonce = challengeAt(-29);
			expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(200);
		}
		const expiredNonce = nonce;
		nonce = challengeAt(0);
		const overflow = nonce;
		expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(404);
		expect(fetch).toHaveBeenCalledTimes(128);
		now += 1_000;
		nonce = expiredNonce;
		expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(404);
		nonce = overflow;
		expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(200);
		expect(fetch).toHaveBeenCalledTimes(129);
	} finally {
		fetch.mockRestore();
		clock.mockRestore();
	}
});

test("the backend timeout fails closed and discards sensitive error details", async () => {
	const proof = sign(`check:${nonce}`);
	const deadline = AbortSignal.abort(
		new DOMException(
			`synthetic backend details ${key} ${proof}`,
			"TimeoutError",
		),
	);
	const timeout = spyOn(AbortSignal, "timeout").mockReturnValue(deadline);
	const fetch = spyOn(globalThis, "fetch").mockRejectedValue(deadline.reason);
	const logs = (["error", "warn", "info", "log", "debug"] as const).map(
		(level) => spyOn(console, level).mockImplementation(() => {}),
	);
	try {
		const response = await GET(probe(proof));
		expect(response.status).toBe(503);
		expect(response.headers.get("cache-control")).toBe("private, no-store");
		expect(await response.text()).toBe("");
		expect(JSON.stringify([...response.headers])).not.toContain(key);
		expect(JSON.stringify([...response.headers])).not.toContain(proof);
		expect(timeout).toHaveBeenCalledWith(5_000);
		expect(fetch).toHaveBeenCalledWith(
			"http://server:3002/deployment-ready",
			expect.objectContaining({ signal: deadline }),
		);
		expect((await GET(probe(proof))).status).toBe(404);
		expect(fetch).toHaveBeenCalledTimes(1);
		for (const log of logs) expect(log).not.toHaveBeenCalled();
	} finally {
		for (const log of logs) log.mockRestore();
		fetch.mockRestore();
		timeout.mockRestore();
	}
});

test("backend readiness failure and an unset Vercel/development probe key fail closed", async () => {
	const fetch = spyOn(globalThis, "fetch").mockResolvedValue(
		new Response("driver details", { status: 503 }),
	);
	try {
		const response = await GET(probe(sign(`check:${nonce}`)));
		expect(response.status).toBe(503);
		expect(await response.text()).toBe("");
		delete process.env.RESORA_RELEASE_PROBE_KEY;
		expect((await GET(probe(sign(`check:${nonce}`)))).status).toBe(404);
		expect(fetch).toHaveBeenCalledTimes(1);
	} finally {
		fetch.mockRestore();
	}
});
