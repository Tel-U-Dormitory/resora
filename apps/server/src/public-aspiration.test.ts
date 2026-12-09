import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Auth } from "@resora/auth";
import type { Database } from "@resora/db";
import express from "express";
import { createApp } from "./app";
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

test("authenticated ingress serves public aspiration taxonomy and the moderated item projection", async () => {
	const secret = "synthetic-aspiration-proxy-secret-000000";
	const headers = {
		"cf-connecting-ip": "192.0.2.1",
		"x-resora-proxy-token": secret,
		origin: "https://landing.example.test",
	};
	const row = {
		id: "00000000-0000-4000-8000-000000000001",
		category: "SARAN",
		title: "Published title",
		body: "Moderated public text",
		publishedAt: new Date("2026-01-01T00:00:00Z"),
		sensitiveNote: "Private fixture never exposed",
	};
	let selects = 0;
	const publishedDb = {
		select(fields: Record<string, unknown>) {
			selects++;
			return {
				from: () => ({
					where: () =>
						"value" in fields
							? [{ value: 1 }]
							: { orderBy: () => ({ limit: () => ({ offset: () => [row] }) }) },
				}),
			};
		},
	} as unknown as Database;
	const listener = createApp(
		{
			db: publishedDb,
			auth: {} as Auth,
			authProxySecret: secret,
			cloudflareIngress: { internalSessionPort: 3002 },
		},
		"https://resora.example.test",
	).listen(0, "127.0.0.1");
	await new Promise<void>((resolve) => listener.once("listening", resolve));
	const upstream = `http://127.0.0.1:${(listener.address() as AddressInfo).port}/api/public/aspirasi`;
	try {
		const taxonomy = await fetch(`${upstream}/taxonomy`, { headers });
		expect(taxonomy.status).toBe(200);
		const taxonomyBody = (await taxonomy.json()) as { categories: unknown[] };
		expect(taxonomyBody.categories).toHaveLength(4);
		expect(taxonomy.headers.get("cache-control")).toBe(
			"public, max-age=60, stale-while-revalidate=60",
		);
		expect((await fetch(`${upstream}/items`)).status).toBe(403);
		expect(selects).toBe(0);
		const items = await fetch(`${upstream}/items?category=SARAN`, { headers });
		expect(items.status).toBe(200);
		expect(items.headers.get("access-control-allow-origin")).toBe("*");
		expect(items.headers.get("access-control-allow-credentials")).toBeNull();
		expect(items.headers.get("cache-control")).toBe(
			"public, max-age=60, stale-while-revalidate=60",
		);
		expect(await items.json()).toEqual({
			items: [
				{
					id: row.id,
					category: row.category,
					categoryLabel: "Saran",
					title: row.title,
					body: row.body,
					publishedAt: row.publishedAt.toISOString(),
				},
			],
			total: 1,
		});
		expect(selects).toBe(2);
	} finally {
		await new Promise<void>((resolve) => listener.close(() => resolve()));
	}
});
