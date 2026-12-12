import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
	cmsPublicTaxonomy,
	publicCmsOpenApiSpec,
} from "@resora/api/modules/cms/cms.public";
import type { Database } from "@resora/db";
import express from "express";
import { createPublicCmsRouter } from "./public-cms";
import { createPublicOpenApiRouter } from "./public-openapi";

let server: Server;
let base = "";

beforeAll(() => {
	const app = express();
	const db = {} as Database;
	app.use("/api/v1/public/cms", createPublicOpenApiRouter());
	app.use("/api/v1/public/cms", createPublicCmsRouter({ db }));
	server = app.listen(0, "127.0.0.1");
	base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => server.close());

test("canonical OpenAPI 3.1 spec is valid, complete, and distinguishes operational vs planned", () => {
	expect(publicCmsOpenApiSpec.openapi).toBe("3.1.0");
	expect(publicCmsOpenApiSpec.security).toEqual([]);

	const paths = publicCmsOpenApiSpec.paths as Record<
		string,
		{
			get?: {
				security?: unknown[];
				"x-implementation-status"?: string;
				"x-target-phase"?: string;
				responses?: Record<string, unknown>;
			};
		}
	>;

	const expectedOperational = [
		"/api/v1/public/cms/taxonomy",
		"/api/v1/public/cms/contents",
		"/api/v1/public/cms/contents/{slug}",
		"/api/v1/public/cms/buildings",
		"/api/v1/public/cms/senior-residents",
		"/api/v1/public/cms/pages/{slug}",
		"/api/v1/public/cms/photo-tours/asrama",
		"/api/v1/public/cms/events",
		"/api/v1/public/cms/events/{slug}",
	];
	const expectedPlanned: string[] = [];

	expect(Object.keys(paths).sort()).toEqual(
		[...expectedOperational, ...expectedPlanned].sort(),
	);

	for (const path of expectedOperational) {
		const op = paths[path]?.get;
		expect(op).toBeDefined();
		expect(op?.security).toEqual([]);
		expect(op?.["x-implementation-status"]).toBe("operational");
	}
	for (const path of expectedPlanned) {
		const op = paths[path]?.get;
		expect(op).toBeDefined();
		expect(op?.security).toEqual([]);
		expect(op?.["x-implementation-status"]).toBe("planned");
	}

	// Verify no dangling $ref targets inside components.
	const components = publicCmsOpenApiSpec.components as Record<
		string,
		Record<string, unknown>
	>;
	const serialized = JSON.stringify(publicCmsOpenApiSpec);
	for (const match of serialized.matchAll(
		/"\$ref":"#\/components\/([^"/]+)\/([^"/]+)"/g,
	)) {
		const [, section, name] = match;
		expect(section && name && name in (components[section] ?? {})).toBe(true);
	}

	// Every object schema in components.schemas must enforce additionalProperties: false.
	for (const [name, schema] of Object.entries(components.schemas ?? {})) {
		const record = schema as {
			type?: string;
			additionalProperties?: unknown;
		};
		if (record.type === "object") {
			expect(record.additionalProperties, `schema ${name}`).toBe(false);
		}
	}
});

test("OpenAPI JSON and Swagger UI endpoints serve canonical contract read-only", async () => {
	const specRes = await fetch(`${base}/api/v1/public/cms/openapi.json`);
	expect(specRes.status).toBe(200);
	expect(specRes.headers.get("cache-control")).toBe("no-store");
	expect(specRes.headers.get("access-control-allow-origin")).toBe("*");
	expect(await specRes.json()).toEqual(publicCmsOpenApiSpec);

	const docsRes = await fetch(`${base}/api/v1/public/cms/docs`);
	expect(docsRes.status).toBe(200);
	expect(docsRes.headers.get("cache-control")).toBe("no-store");
	expect(docsRes.headers.get("content-type")).toContain("text/html");
	const html = await docsRes.text();
	expect(html).toContain("/api/v1/public/cms/openapi.json");
	expect(html).toContain("SwaggerUIBundle");

	const postRes = await fetch(`${base}/api/v1/public/cms/openapi.json`, {
		method: "POST",
	});
	expect(postRes.status).toBe(405);
	expect(await postRes.json()).toEqual({ code: "METHOD_NOT_ALLOWED" });
});

test("operational taxonomy route matches canonical OpenAPI schema without drift", async () => {
	const res = await fetch(`${base}/api/v1/public/cms/taxonomy`);
	expect(res.status).toBe(200);
	expect(res.headers.get("cache-control")).toBe(
		"public, max-age=60, stale-while-revalidate=60",
	);
	const body = (await res.json()) as {
		sections: { code: string; label: string }[];
		categories: { code: string; label: string }[];
	};
	expect(body).toEqual(cmsPublicTaxonomy());
	expect(Object.keys(body).sort()).toEqual(["categories", "sections"]);
	for (const item of [...body.sections, ...body.categories]) {
		expect(Object.keys(item).sort()).toEqual(["code", "label"]);
	}
});
