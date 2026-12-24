import { timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import type { Context as ApiContext } from "@resora/api/context";
import { hasSuperadminPrivilege } from "@resora/api/modules/identity/identity.public";
import { appRouter } from "@resora/api/routers/index";
import type { Auth, AuthConfig } from "@resora/auth";
import { handlePasswordChangeRequest } from "@resora/auth/password-change-request";
import { getActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import type { ObjectStorage } from "@resora/storage";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, { type Request as ExpressRequest } from "express";

import { createContext } from "./context";
import { DatabaseBackupError, type DownloadBackup } from "./database-backup";
import { createPublicAspirationRouter } from "./public-aspiration";
import { createPublicCmsRouter } from "./public-cms";
import { createPublicDirectoryRouter } from "./public-directory";
import { createPublicOpenApiRouter } from "./public-openapi";

export function resolveClientIp(
	remoteAddress: string | undefined,
	vercelForwardedFor: string | string[] | undefined,
	isVercel: boolean,
) {
	// Only genuine Vercel ingress may supply the platform header. Elsewhere,
	// ignore every forwarded header. Invalid/missing values share one bucket.
	const candidate = isVercel ? vercelForwardedFor : remoteAddress;
	return typeof candidate === "string" && isIP(candidate)
		? candidate
		: "127.0.0.1";
}

// Only the configured ingress may authenticate a visitor IP. Never use XFF.
export function resolveProxyClientIp(
	ip: string | string[] | undefined,
	token: string | string[] | undefined,
	secret: string,
) {
	if (typeof ip !== "string" || !isIP(ip) || ip.includes("%")) return;
	if (typeof token !== "string") return;
	const supplied = Buffer.from(token);
	const expected = Buffer.from(secret);
	if (
		supplied.length !== expected.length ||
		!timingSafeEqual(supplied, expected)
	)
		return;
	return ip;
}

function takeProxyToken(req: ExpressRequest) {
	const token = req.headers["x-resora-proxy-token"];
	delete req.headers["x-resora-proxy-token"];
	let count = 0;
	for (let i = req.rawHeaders.length - 2; i >= 0; i -= 2) {
		if (req.rawHeaders[i]?.toLowerCase() !== "x-resora-proxy-token") continue;
		req.rawHeaders.splice(i, 2);
		count++;
	}
	return count === 1 ? token : undefined;
}

function cloudflareVisitorIp(req: ExpressRequest) {
	let count = 0;
	for (let i = 0; i < req.rawHeaders.length; i += 2) {
		if (req.rawHeaders[i]?.toLowerCase() === "cf-connecting-ip") count++;
	}
	return count === 1 ? req.headers["cf-connecting-ip"] : undefined;
}

export function createApp(
	services: {
		db: Database;
		storage?: ObjectStorage;
		push?: ApiContext["push"];
		auth: Auth;
		authConfig?: AuthConfig;
		authProxySecret?: string;
		cloudflareIngress?: {
			internalSessionPort: number;
			checkReadiness?: () => Promise<void>;
		};
		authPerfDiagnosticsEnabled?: boolean;
		backup?: (signal: AbortSignal) => Promise<DownloadBackup>;
	},
	origin: string,
) {
	const app = express();
	const proxySecret = services.authProxySecret;
	const cloudflare = services.cloudflareIngress;
	if (
		(cloudflare || proxySecret !== undefined) &&
		(proxySecret?.length ?? 0) < 32
	)
		throw new Error("AUTH_PROXY_SECRET must contain at least 32 characters");
	const perfDiagnostics = services.authPerfDiagnosticsEnabled === true;
	const isVercel = process.env.VERCEL === "1";
	const trustedOrigin = new URL(origin).origin;
	const authHandler = toNodeHandler(async (request) => {
		const passwordChange =
			request.method === "POST" &&
			new URL(request.url).pathname === "/api/auth/change-password";
		if (passwordChange && !services.authConfig)
			return Response.json(
				{
					code: "AUTH_UNAVAILABLE",
					message: "Authentication service unavailable",
				},
				{ status: 503 },
			);
		const response =
			passwordChange && services.authConfig
				? await handlePasswordChangeRequest(
						services.authConfig,
						services.db,
						request,
					)
				: await services.auth.handler(request);
		// Better Auth can return an internal-error response instead of throwing.
		return response.status >= 500
			? Response.json(
					{
						code: "AUTH_UNAVAILABLE",
						message: "Authentication service unavailable",
					},
					{ status: 503 },
				)
			: response;
	});
	app.disable("x-powered-by");
	app.set("trust proxy", false);
	if (cloudflare && proxySecret) {
		app.use(async (req, res, next) => {
			const token = takeProxyToken(req);
			delete req.headers["x-resora-client-ip"];
			// Only the private listener admits this exact, read-only SSR request.
			if (req.socket.localPort === cloudflare.internalSessionPort) {
				if (req.method === "GET" && req.path === "/trpc/identity.session") {
					next();
				} else if (
					req.method === "GET" &&
					req.path === "/deployment-ready" &&
					cloudflare.checkReadiness
				) {
					res.set("Cache-Control", "no-store");
					try {
						await cloudflare.checkReadiness();
						res.sendStatus(204);
					} catch {
						res.sendStatus(503);
					}
				} else res.sendStatus(404);
				return;
			}
			if (
				req.method === "GET" &&
				req.path === "/" &&
				["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
					req.socket.remoteAddress ?? "",
				)
			) {
				res.status(200).send("OK");
				return;
			}
			const ip = resolveProxyClientIp(
				cloudflareVisitorIp(req),
				token,
				proxySecret,
			);
			if (!ip) {
				res.status(403).json({ code: "UNTRUSTED_AUTH_PROXY" });
				return;
			}
			req.headers["x-resora-client-ip"] = ip;
			res.locals.clientIp = ip;
			next();
		});
	}
	// Observe the final HTTP status, including failures before a tRPC resolver runs.
	app.use((req, res, next) => {
		const authMutation =
			req.method === "POST" &&
			(req.path === "/api/auth/sign-in/username" ||
				req.path === "/api/auth/change-password");
		const operation = authMutation
			? req.path === "/api/auth/sign-in/username"
				? "LOGIN"
				: "PASSWORD_CHANGE"
			: req.path === "/api/auth/get-session"
				? "AUTH_SESSION"
				: req.path === "/trpc/identity.session"
					? "IDENTITY_SESSION"
					: req.path === "/trpc" || req.path.startsWith("/trpc/")
						? "TRPC"
						: null;
		// Browser tRPC queries may be batched. Emit at most two fixed operation
		// records with shared HTTP timing/status; never log raw procedure paths/inputs.
		const procedures =
			perfDiagnostics && req.path.startsWith("/trpc/")
				? req.path.slice("/trpc/".length).split(",")
				: [];
		const diagnosticOperations = [
			...(procedures.includes("identity.session") ? ["IDENTITY_SESSION"] : []),
			...(procedures.includes("dashboard.highlights")
				? ["DASHBOARD_DATA"]
				: []),
		];
		const operations = diagnosticOperations.length
			? diagnosticOperations
			: [operation];
		if (operation) {
			const started = Date.now();
			res.once("finish", () => {
				const status =
					res.locals.procedureFailed && res.statusCode < 500
						? 500
						: res.statusCode;
				if (
					!authMutation &&
					status < 500 &&
					!(
						perfDiagnostics &&
						(operation === "AUTH_SESSION" || diagnosticOperations.length)
					)
				)
					return;
				const durationMs = Date.now() - started;
				const pool = services.db.$client;
				for (const measuredOperation of operations)
					console.info("AUTH_REQUEST_RESULT", {
						operation: measuredOperation,
						status,
						outcome:
							status === 503
								? "UNAVAILABLE"
								: status >= 500
									? "ERROR"
									: status === 429
										? "RATE_LIMITED"
										: status >= 200 && status < 300
											? "SUCCESS"
											: "REJECTED",
						durationMs,
						...(perfDiagnostics &&
						diagnosticOperations.length &&
						typeof res.locals.authSessionDurationMs === "number"
							? { sessionLookupDurationMs: res.locals.authSessionDurationMs }
							: {}),
						...(perfDiagnostics && procedures.length > 1
							? { batched: true }
							: {}),
						...((status >= 500 || perfDiagnostics) && pool
							? {
									poolTotal: pool.totalCount,
									poolIdle: pool.idleCount,
									poolWaiting: pool.waitingCount,
								}
							: {}),
					});
			});
		}
		next();
	});
	app.use((_req, res, next) => {
		res.set({
			"X-Content-Type-Options": "nosniff",
			"X-Frame-Options": "DENY",
			"Referrer-Policy": "strict-origin-when-cross-origin",
		});
		next();
	});
	// Public landing-page delivery: mounted before the credentialed CORS policy.
	// Canonical versioned prefix per PM rule: /api/v1/public/cms/*
	const publicCmsRouter = createPublicCmsRouter(services);
	app.use("/api/v1/public/cms", createPublicDirectoryRouter(services));
	app.use("/api/v1/public/cms", createPublicOpenApiRouter());
	app.use("/api/v1/public/cms", publicCmsRouter);
	// Legacy unversioned alias retained temporarily for backward compatibility.
	app.use("/api/public/cms", publicCmsRouter);
	app.use("/api/public/aspirasi", createPublicAspirationRouter(services));
	app.use("/trpc", (_req, res, next) => {
		// A streamed response can fail after it has started (for example when
		// Varlock blocks a leaked secret). Without a listener Node turns that
		// into an uncaught error and the whole API process exits.
		res.on("error", () => {
			res.locals.procedureFailed = true;
			console.info("TRPC_RESPONSE_STREAM_ERROR");
		});
		next();
	});
	app.use(["/api/auth", "/trpc", "/api/admin"], (_req, res, next) => {
		// `no-transform` on streamed batches stops the Next.js proxy from gzipping
		// them, which held every result back until the slowest one finished.
		res.set(
			"Cache-Control",
			_req.get("trpc-accept") === "application/jsonl"
				? "no-store, no-transform"
				: "no-store",
		);
		next();
	});
	app.use(["/trpc", "/api/admin"], (req, res, next) => {
		const requestOrigin = req.get("origin");
		const unsafeMethod = !["GET", "HEAD", "OPTIONS"].includes(req.method);
		// CORS limits browser reads; independently reject cookie-authenticated cross-origin writes.
		// Originless server-side queries remain available to the Next.js SSR session check.
		if (
			(requestOrigin && requestOrigin !== trustedOrigin) ||
			(unsafeMethod && !requestOrigin)
		) {
			res.status(403).json({ error: "Request origin is not allowed" });
			return;
		}
		next();
	});
	app.use(
		cors({
			origin: (requestOrigin, done) =>
				done(null, requestOrigin === trustedOrigin),
			methods: ["GET", "POST", "OPTIONS"],
			// `trpc-accept` is sent by the streaming batch link.
			allowedHeaders: ["Content-Type", "Authorization", "trpc-accept"],
			exposedHeaders: ["Content-Disposition"],
			credentials: true,
		}),
	);
	app.post("/api/admin/database-backup", async (req, res) => {
		const abort = new AbortController();
		const disconnected = () => {
			if (!res.writableFinished) abort.abort();
		};
		res.once("close", disconnected);
		const started = Date.now();
		let file: DownloadBackup | undefined;
		let outcome = "REJECTED";
		const authorize = async () => {
			const context = await createContext(services, { req, res });
			const identity = context.session
				? await getActiveIdentity(services.db, context.session.user.id)
				: null;
			if (!identity) {
				res.status(401).json({ code: "AUTHENTICATION_REQUIRED" });
				return false;
			}
			if (!hasSuperadminPrivilege(identity)) {
				res.status(403).json({ code: "SUPERADMIN_REQUIRED" });
				return false;
			}
			return true;
		};
		try {
			if (!(await authorize())) return;
			if (!services.backup) throw new DatabaseBackupError("BACKUP_UNAVAILABLE");
			file = await services.backup(abort.signal);
			// Reload both session and live privilege after the potentially long dump.
			if (abort.signal.aborted || !(await authorize())) return;
			res.setTimeout(120_000, () => res.destroy());
			const download = file;
			await new Promise<void>((resolve, reject) =>
				res.download(
					download.path,
					download.filename,
					{
						cacheControl: false,
						acceptRanges: false,
						headers: {
							"Cache-Control": "no-store",
							"Content-Type": "application/octet-stream",
						},
					},
					(error) => (error ? reject(error) : resolve()),
				),
			);
			outcome = "TRANSFERRED";
		} catch (error) {
			outcome = abort.signal.aborted ? "INTERRUPTED" : "FAILED";
			if (!res.headersSent && !res.destroyed) {
				const busy =
					error instanceof DatabaseBackupError && error.code === "BACKUP_BUSY";
				res
					.status(busy ? 409 : 503)
					.json({ code: busy ? "BACKUP_BUSY" : "BACKUP_UNAVAILABLE" });
			} else if (!res.destroyed) res.destroy();
		} finally {
			res.off("close", disconnected);
			try {
				await file?.cleanup();
			} catch {
				outcome = "CLEANUP_FAILED";
			}
			console.info("DATABASE_BACKUP_RESULT", {
				outcome,
				durationMs: Date.now() - started,
			});
		}
	});
	app.all("/api/auth{/*path}", async (req, res) => {
		if (!cloudflare) {
			const token = takeProxyToken(req);
			const proxyIp = proxySecret
				? resolveProxyClientIp(
						req.headers["x-resora-client-ip"],
						token,
						proxySecret,
					)
				: undefined;
			if (proxySecret && !proxyIp) {
				res.status(403).json({ code: "UNTRUSTED_AUTH_PROXY" });
				return;
			}
			req.headers["x-resora-client-ip"] =
				proxyIp ??
				resolveClientIp(
					req.socket.remoteAddress,
					req.headers["x-vercel-forwarded-for"],
					isVercel,
				);
		}
		try {
			await authHandler(req, res);
		} catch {
			// Storage/migration outages must fail closed without Express logging a raw error.
			if (!res.headersSent) {
				res.status(503).json({
					code: "AUTH_UNAVAILABLE",
					message: "Authentication service unavailable",
				});
			} else {
				res.end();
			}
		}
	});
	app.use(
		"/trpc",
		createExpressMiddleware({
			router: appRouter,
			// Streamed batches send HTTP 200 before procedures finish; flag failures
			// so the request log above still records them.
			onError: ({ error, req }) => {
				const res = (req as express.Request).res;
				if (error.code === "INTERNAL_SERVER_ERROR" && res)
					res.locals.procedureFailed = true;
			},
			createContext: async (opts) => ({
				...(await createContext(services, opts)),
				// Same selection as the auth limiter; used by public form rate limits.
				clientIp: cloudflare
					? (opts.res.locals.clientIp as string | undefined)
					: resolveClientIp(
							opts.req.socket.remoteAddress,
							opts.req.headers["x-vercel-forwarded-for"],
							isVercel,
						),
			}),
		}),
	);
	app.get("/", (_req, res) => res.status(200).send("OK"));
	return app;
}
