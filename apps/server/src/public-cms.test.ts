import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Database } from "@resora/db";
import express from "express";
import { createPublicCmsRouter } from "./public-cms";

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
	app.use("/api/public/cms", createPublicCmsRouter({ db }));
	server = app.listen(0, "127.0.0.1");
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/public/cms`;
});
afterAll(() => server.close());

test("public CMS API: open read-only CORS without credentials", async () => {
	const preflight = await fetch(`${base}/contents`, {
		method: "OPTIONS",
		headers: { Origin: "https://landing.example" },
	});
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
	expect(preflight.headers.get("access-control-allow-credentials")).toBeNull();
	expect(preflight.headers.get("access-control-allow-methods")).toBe(
		"GET, OPTIONS",
	);
	const write = await fetch(`${base}/contents`, { method: "POST" });
	expect(write.status).toBe(405);
});

test("public CMS API: taxonomy is cacheable; invalid input never reads the DB", async () => {
	const taxonomy = await fetch(`${base}/taxonomy`);
	expect(taxonomy.status).toBe(200);
	expect(taxonomy.headers.get("cache-control")).toContain("public");
	const body = (await taxonomy.json()) as { categories: { code: string }[] };
	expect(body.categories.map((item) => item.code)).toContain("BERITA");

	for (const path of [
		"/contents?status=DRAFT",
		"/contents?pageSize=999",
		"/contents?section=RAHASIA",
		"/contents/Bad_Slug",
		"/contents?category=BERITA&categories=DOKUMENTASI",
		"/contents?categories=BERITA&categories=DOKUMENTASI",
		"/contents?categories=BERITA,",
	])
		expect([400, 404]).toContain((await fetch(`${base}${path}`)).status);
	expect(reads).toBe(0);
});

test("missing detail never creates a negative cache entry", async () => {
	const response = await fetch(`${base}/contents/Bad_Slug`);
	expect(response.status).toBe(404);
	expect(response.headers.get("cache-control")).toBe("no-store");
	expect(await response.json()).toEqual({ code: "NOT_FOUND" });
});

test("public CMS API: database failure is a sanitized, uncached 503", async () => {
	const response = await fetch(`${base}/contents`);
	expect(response.status).toBe(503);
	expect(response.headers.get("cache-control")).toBe("no-store");
	expect(await response.text()).not.toContain("synthetic-db-unavailable");
});
