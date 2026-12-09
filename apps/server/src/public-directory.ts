import { cmsPublicSeniorResidentQuerySchema } from "@resora/api/modules/cms/cms.contracts";
import {
	listPublicBuildings,
	listPublicSeniorResidents,
} from "@resora/api/modules/cms/cms.public";
import type { Database } from "@resora/db";
import express, { type Response } from "express";

function sendPublic(res: Response, body: unknown) {
	res.set("Cache-Control", "no-store");
	res.json(body);
}

function invalidQuery(res: Response) {
	res.set("Cache-Control", "no-store");
	res.status(400).json({ code: "INVALID_QUERY" });
}

function unavailable(res: Response) {
	res.set("Cache-Control", "no-store");
	res.status(503).json({ code: "PUBLIC_CONTENT_UNAVAILABLE" });
}

// Read-only public directory endpoints backed by Identity public interfaces (P03).
export function createPublicDirectoryRouter(services: { db: Database }) {
	const router = express.Router();
	const applyReadOnly = (
		req: express.Request,
		res: express.Response,
		next: express.NextFunction,
	) => {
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
	};

	router.all("/buildings", applyReadOnly, async (req, res) => {
		if (Object.keys(req.query).length > 0) {
			invalidQuery(res);
			return;
		}
		try {
			sendPublic(res, await listPublicBuildings(services.db));
		} catch {
			unavailable(res);
		}
	});

	router.all("/senior-residents", applyReadOnly, async (req, res) => {
		const parsed = cmsPublicSeniorResidentQuerySchema.safeParse(req.query);
		if (!parsed.success) {
			invalidQuery(res);
			return;
		}
		try {
			sendPublic(
				res,
				await listPublicSeniorResidents(services.db, parsed.data),
			);
		} catch {
			unavailable(res);
		}
	});

	return router;
}
