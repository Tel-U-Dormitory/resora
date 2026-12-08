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
