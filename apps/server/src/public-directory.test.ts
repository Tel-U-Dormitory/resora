import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Database } from "@resora/db";
import express from "express";
import { createPublicDirectoryRouter } from "./public-directory";

let server: Server;
let base = "";
let reads = 0;

const failingDb = new Proxy(
	{},
	{
		get() {
			reads++;
			throw new Error("synthetic-identity-unavailable");
		},
	},
) as Database;

beforeAll(() => {
	const app = express();
	app.use("/api/v1/public/cms", createPublicDirectoryRouter({ db: failingDb }));
	server = app.listen(0, "127.0.0.1");
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/public/cms`;
});

afterAll(() => server.close());

test("public directory endpoints enforce read-only CORS and reject writes with 405", async () => {
	const preflight = await fetch(`${base}/buildings`, {
		method: "OPTIONS",
		headers: { Origin: "https://landing.example" },
	});
	expect(preflight.status).toBe(204);
	expect(preflight.headers.get("access-control-allow-origin")).toBe("*");
	expect(preflight.headers.get("access-control-allow-credentials")).toBeNull();

	for (const path of ["/buildings", "/senior-residents"]) {
		const res = await fetch(`${base}${path}`, { method: "POST" });
		expect(res.status).toBe(405);
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(await res.json()).toEqual({ code: "METHOD_NOT_ALLOWED" });
	}
	expect(reads).toBe(0);
});

test("invalid or unknown query params fail with 400 INVALID_QUERY without hitting DB", async () => {
	for (const path of [
		"/buildings?page=1",
		"/senior-residents?building=Bad_Slug",
		"/senior-residents?building=gedung-a&building=gedung-b",
		"/senior-residents?nim=12345",
	]) {
		const res = await fetch(`${base}${path}`);
		expect(res.status).toBe(400);
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(await res.json()).toEqual({ code: "INVALID_QUERY" });
	}
	expect(reads).toBe(0);
});

test("Identity/DB failure returns sanitized uncached 503 PUBLIC_CONTENT_UNAVAILABLE", async () => {
	for (const path of ["/buildings", "/senior-residents?building=gedung-a"]) {
		const res = await fetch(`${base}${path}`);
		expect(res.status).toBe(503);
		expect(res.headers.get("cache-control")).toBe("no-store");
		const text = await res.text();
		expect(text).toBe('{"code":"PUBLIC_CONTENT_UNAVAILABLE"}');
		expect(text).not.toContain("synthetic-identity-unavailable");
	}
});
