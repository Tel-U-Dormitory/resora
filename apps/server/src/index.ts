import { reconcileEventSessions } from "@resora/api/application/auto-session";
import { reconcileEvaluationPeriods } from "@resora/api/application/evaluation-schedule";
import {
	notifyBroadcasts,
	notifyEvents,
	notifyPersonal,
} from "@resora/api/application/notifications";
import { createApp } from "./app";
import { databaseBackup } from "./database-backup";
import { ENV } from "./env.server";
import { auth, db, push, storage } from "./services";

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
		push,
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

// Periode penilaian diingatkan, dikunci, dan dilanjutkan otomatis sesuai jadwal
// yang diatur HCO di Kelola penilaian (Pedoman §10.3).
let reconcilingPeriods = false;
const reconcilePeriods = async () => {
	if (reconcilingPeriods) return;
	reconcilingPeriods = true;
	try {
		const { errors } = await reconcileEvaluationPeriods(db, {
			appUrl: ENV.CORS_ORIGIN,
		});
		for (const error of errors)
			console.error("Jadwal kunci periode gagal", error);
	} catch (error) {
		console.error("reconcileEvaluationPeriods gagal", error);
	} finally {
		reconcilingPeriods = false;
	}
};
void reconcilePeriods();
setInterval(reconcilePeriods, 60_000).unref();

// Notifikasi perangkat. Putaran yang belum selesai tidak ditumpuk.
function repeat(name: string, every: number, work: () => Promise<unknown>) {
	let running = false;
	const run = async () => {
		if (running) return;
		running = true;
		try {
			await work();
		} catch (error) {
			console.error(`${name} gagal`, error);
		} finally {
			running = false;
		}
	};
	void run();
	setInterval(run, every).unref();
}
if (push) {
	const { send } = push;
	repeat("notifyBroadcasts", 15_000, () => notifyBroadcasts(db, send));
	repeat("notifyEvents", 60_000, () => notifyEvents(db, send));
	repeat("notifyPersonal", 10 * 60_000, () => notifyPersonal(db, send));
}
