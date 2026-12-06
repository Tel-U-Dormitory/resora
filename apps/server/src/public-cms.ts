import {
	cmsPublicListSchema,
	cmsPublicSlugSchema,
} from "@resora/api/modules/cms/cms.contracts";
import {
	cmsPublicTaxonomy,
	getPublishedCmsContent,
	listPublishedCmsContents,
} from "@resora/api/modules/cms/cms.public";
import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import express, { type Response } from "express";

// Read-only, cookie-less delivery API for the separately hosted landing page.
// Content is uncached so withdrawal is visible on the next origin request.
// Taxonomy changes independently and may retain its short shared cache.
const taxonomyCache = "public, max-age=60, stale-while-revalidate=60";

function sendPublic(res: Response, body: unknown) {
	res.set("Cache-Control", "no-store");
	res.json(body);
}

function unavailable(res: Response) {
	res.set("Cache-Control", "no-store");
	res.status(503).json({ code: "CMS_UNAVAILABLE" });
}

export function createPublicCmsRouter(services: {
	db: Database;
	storage?: ObjectStorage;
}) {
	const router = express.Router();
	router.use((req, res, next) => {
		// Public data only: any origin may read, never with credentials.
		res.set({
			"Access-Control-Allow-Origin": "*",
			"Access-Control-Allow-Methods": "GET, OPTIONS",
			"Access-Control-Allow-Headers": "Content-Type",
			"Access-Control-Max-Age": "600",
		});
		if (req.method === "OPTIONS") {
			res.status(204).end();
			return;
		}
		if (req.method !== "GET" && req.method !== "HEAD") {
			res.set("Cache-Control", "no-store");
			res.status(405).json({ code: "METHOD_NOT_ALLOWED" });
			return;
		}
		next();
	});
	router.get("/taxonomy", (_req, res) => {
		res.set("Cache-Control", taxonomyCache).json(cmsPublicTaxonomy());
	});
	router.get("/contents", async (req, res) => {
		const parsed = cmsPublicListSchema.safeParse(req.query);
		if (!parsed.success) {
			res.set("Cache-Control", "no-store");
			res.status(400).json({ code: "INVALID_QUERY" });
			return;
		}
		try {
			sendPublic(
				res,
				await listPublishedCmsContents(
					services.db,
					services.storage,
					parsed.data,
				),
			);
		} catch {
			unavailable(res);
		}
	});
	router.get("/contents/:slug", async (req, res) => {
		const slug = cmsPublicSlugSchema.safeParse(req.params.slug);
		try {
			const content = slug.success
				? await getPublishedCmsContent(services.db, services.storage, slug.data)
				: null;
			if (!content) {
				// Unpublished and draft content are indistinguishable from missing.
				res.set("Cache-Control", "no-store");
				res.status(404).json({ code: "NOT_FOUND" });
				return;
			}
			sendPublic(res, content);
		} catch {
			unavailable(res);
		}
	});
	router.use((_req, res) => {
		res.set("Cache-Control", "no-store");
		res.status(404).json({ code: "NOT_FOUND" });
	});
	return router;
}
