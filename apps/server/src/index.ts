import { reconcileEventSessions } from "@resora/api/application/auto-session";
import { createApp } from "./app";
import { databaseBackup } from "./database-backup";
import { ENV } from "./env.server";
import { auth, db, storage } from "./services";

// Persistent production ingress must be authenticated. Development and
// the separate Vercel entrypoint retain their existing socket/platform policy.
if (ENV.NODE_ENV === "production" && !ENV.AUTH_PROXY_SECRET)
	throw new Error(
		"AUTH_PROXY_SECRET is required for persistent production ingress",
	);

const internalSessionPort = 3002;
const cloudflareIngress = ENV.AUTH_PROXY_MODE === "cloudflare";
const app = createApp(
	{
		auth,
		db,
		storage,
		authConfig: ENV,
		authProxySecret: ENV.AUTH_PROXY_SECRET,
		cloudflareIngress: cloudflareIngress
			? {
					internalSessionPort,
					checkReadiness: async () => {
						const probe = { text: "SELECT 1", query_timeout: 2_000 };
						await db.$client.query(probe);
					},
				}
			: undefined,
		backup:
			ENV.DATABASE_BACKUP_ENABLED === "true"
				? databaseBackup(db, ENV)
				: undefined,
		authPerfDiagnosticsEnabled: ENV.AUTH_PERF_DIAGNOSTICS_ENABLED === "true",
	},
	ENV.CORS_ORIGIN,
);

app.listen(3000, () => {
	console.log("Server is running on http://localhost:3000");
});
if (cloudflareIngress) app.listen(internalSessionPort);

// Sesi kehadiran dimulai & ditutup otomatis oleh sistem (24 jam setelah jam
// selesai kegiatan); tidak ada tombol manual.
const reconcileSessions = () =>
	reconcileEventSessions(db).catch((error) =>
		console.error("reconcileEventSessions gagal", error),
	);
void reconcileSessions();
setInterval(reconcileSessions, 60_000).unref();
