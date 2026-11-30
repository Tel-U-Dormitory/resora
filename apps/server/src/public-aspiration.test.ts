import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Database } from "@resora/db";
import express from "express";
import { createPublicAspirationRouter } from "./public-aspiration";

let server: Server;
let base = "";
let reads = 0;
// Any DB access fails: rejected requests must never reach persistence.
const db = new Proxy(
	{},
	{
		get() {
			reads++;
			throw new Error("synthetic-db-unavailable");
		},
	},
) as Database;

beforeAll(() => {
	const app = express();
	app.use("/api/public/aspirasi", createPublicAspirationRouter({ db }));
	server = app.listen(0, "127.0.0.1");
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/public/aspirasi`;
});
afterAll(() => server.close());

test("public aspiration API: read-only CORS without credentials", async () => {
	const preflight = await fetch(`${base}/items`, { method: "OPTIONS" });
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
	expect(preflight.headers.get("access-control-allow-credentials")).toBeNull();
	const post = await fetch(`${base}/items`, { method: "POST" });
	expect(post.status).toBe(405);
});

test("taxonomy is static; invalid queries never touch the database", async () => {
	const taxonomy = await fetch(`${base}/taxonomy`);
	expect(taxonomy.status).toBe(200);
	const body = (await taxonomy.json()) as { categories: unknown[] };
	expect(body.categories).toHaveLength(4);
	const before = reads;
	for (const query of ["status=MASUK", "limit=999", "category=LAINNYA"]) {
		const response = await fetch(`${base}/items?${query}`);
		expect(response.status).toBe(400);
	}
	expect(reads).toBe(before);
});

test("database failure is a sanitized, uncached 503", async () => {
	const response = await fetch(`${base}/items`);
	expect(response.status).toBe(503);
	expect(response.headers.get("cache-control")).toBe("no-store");
	expect(await response.json()).toEqual({ code: "ASPIRATION_UNAVAILABLE" });
	expect((await fetch(`${base}/unknown`)).status).toBe(404);
});
