import { aspirationPublicListSchema } from "@resora/api/modules/aspiration/aspiration.contracts";
import {
	aspirationPublicTaxonomy,
	listPublishedAspirations,
} from "@resora/api/modules/aspiration/aspiration.public";
import type { Database } from "@resora/db";
import express, { type Response } from "express";

// Read-only, cookie-less delivery of moderated aspirations for the separately
// hosted landing page (FR-ASP-016). Withdrawals disappear within the cache window.
const publicCache = "public, max-age=60, stale-while-revalidate=60";

function sendPublic(res: Response, body: unknown) {
	res.set("Cache-Control", publicCache);
	res.json(body);
}

export function createPublicAspirationRouter(services: { db: Database }) {
	const router = express.Router();
	router.use((req, res, next) => {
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
	router.get("/taxonomy", (_req, res) =>
		sendPublic(res, aspirationPublicTaxonomy()),
	);
	router.get("/items", async (req, res) => {
		const parsed = aspirationPublicListSchema.safeParse(req.query);
		if (!parsed.success) {
			res.set("Cache-Control", "no-store");
			res.status(400).json({ code: "INVALID_QUERY" });
			return;
		}
		try {
			sendPublic(res, await listPublishedAspirations(services.db, parsed.data));
		} catch {
			res.set("Cache-Control", "no-store");
			res.status(503).json({ code: "ASPIRATION_UNAVAILABLE" });
		}
	});
	router.use((_req, res) => {
		res.set("Cache-Control", "no-store");
		res.status(404).json({ code: "NOT_FOUND" });
	});
	return router;
}
