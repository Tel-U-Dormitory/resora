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
	app.use("/api/v1/public/cms", createPublicCmsRouter({ db }));
	server = app.listen(0, "127.0.0.1");
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/public/cms`;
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

test("public photo tour rejects unexpected query params with 400 and returns 404 when storage unavailable", async () => {
	const bad = await fetch(`${base}/photo-tours/asrama?group=aerial`);
	expect(bad.status).toBe(400);
	expect(bad.headers.get("cache-control")).toBe("no-store");
	expect(await bad.json()).toEqual({ code: "INVALID_QUERY" });

	const missing = await fetch(`${base}/photo-tours/asrama`);
	expect(missing.status).toBe(404);
	expect(missing.headers.get("cache-control")).toBe("no-store");
	expect(await missing.json()).toEqual({ code: "NOT_FOUND" });
});

test("public structured pages reject unsupported slugs with 404, bad queries with 400, and DB errors with 503", async () => {
	const beforeReads = reads;
	const badQuery = await fetch(`${base}/pages/asrama?extra=1`);
	expect(badQuery.status).toBe(400);
	expect(badQuery.headers.get("cache-control")).toBe("no-store");
	expect(await badQuery.json()).toEqual({ code: "INVALID_QUERY" });

	const unsupported = await fetch(`${base}/pages/custom-builder`);
	expect(unsupported.status).toBe(404);
	expect(unsupported.headers.get("cache-control")).toBe("no-store");
	expect(await unsupported.json()).toEqual({ code: "NOT_FOUND" });
	expect(reads).toBe(beforeReads);

	const unavailableRes = await fetch(`${base}/pages/asrama`);
	expect(unavailableRes.status).toBe(503);
	expect(unavailableRes.headers.get("cache-control")).toBe("no-store");
	expect(await unavailableRes.json()).toEqual({
		code: "PUBLIC_CONTENT_UNAVAILABLE",
	});
});

test("public CMS events reject invalid queries/slugs without DB access and sanitize 503", async () => {
	const beforeReads = reads;
	const badList = await fetch(`${base}/events?pageSize=999`);
	expect(badList.status).toBe(400);
	expect(badList.headers.get("cache-control")).toBe("no-store");
	expect(await badList.json()).toEqual({ code: "INVALID_QUERY" });

	const badSlug = await fetch(`${base}/events/Bad_Slug`);
	expect(badSlug.status).toBe(404);
	expect(badSlug.headers.get("cache-control")).toBe("no-store");
	expect(await badSlug.json()).toEqual({ code: "NOT_FOUND" });
	expect(reads).toBe(beforeReads);

	const dbDown = await fetch(`${base}/events?page=1&pageSize=3`);
	expect(dbDown.status).toBe(503);
	expect(dbDown.headers.get("cache-control")).toBe("no-store");
	expect(await dbDown.json()).toEqual({ code: "PUBLIC_CONTENT_UNAVAILABLE" });
});
