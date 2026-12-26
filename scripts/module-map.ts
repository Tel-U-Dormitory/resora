/**
 * Peta dokumen modul ke kodenya. Dipakai `scripts/context` untuk mengisi bagian
 * otomatis `docs/modules/<modul>/implementasi.md` dan menolak kode yang belum masuk
 * modul mana pun. Modul, fitur, router, atau rute baru didaftarkan di sini.
 */
export type DocModule = {
	/** Folder atau berkas milik modul, tanpa ekstensi, supaya tesnya ikut terbawa. */
	code: string[];
	/** Pemilik tabel di `tableOwners`, `packages/config/src/architecture`. */
	tables: string[];
	/** Nama router tRPC tingkat atas. */
	routers: string[];
	/** Rute web beserta semua turunannya. */
	routes: string[];
};

const api = "packages/api/src";
const web = "apps/web/src/features";
const server = "apps/server/src";

export const docModules: Record<string, DocModule> = {
	identitas: {
		code: [
			`${api}/modules/identity`,
			`${api}/application/accounts`,
			`${api}/transport/account.router`,
			"packages/auth/src",
			`${web}/auth`,
			`${web}/accounts`,
			`${web}/profile`,
		],
		tables: ["identity"],
		routers: ["identity"],
		routes: [
			"/login",
			"/masuk",
			"/lupa-password",
			"/reset-password",
			"/saya",
			"/admin/akun",
			"/verifikasi",
			"/tidak-berhak",
		],
	},
	"kegiatan-absensi": {
		code: [
			`${api}/modules/events`,
			`${api}/modules/attendance`,
			`${api}/application/internal-events`,
			`${api}/contracts/attendance`,
			`${api}/transport/attendance.router`,
			`${web}/events`,
			`${web}/attendance`,
			`${web}/scan`,
		],
		tables: ["events", "attendance"],
		routers: ["attendance"],
		routes: ["/kegiatan", "/scan"],
	},
	kepanitiaan: {
		code: [
			`${api}/modules/committee`,
			`${api}/transport/committee-bonus.router`,
			`${web}/committee`,
		],
		tables: ["committee"],
		routers: ["committee"],
		routes: ["/kelola/kepanitiaan"],
	},
	penilaian: {
		code: [
			`${api}/modules/penilaian`,
			`${api}/application/evaluation-schedule`,
			`${web}/penilaian`,
			`${web}/penilaian-forms`,
			`${web}/penilaian-hub`,
			`${web}/penilaian-kelola`,
		],
		tables: ["penilaian"],
		routers: ["penilaian", "penilaianPublicForm"],
		routes: ["/penilaian", "/f"],
	},
	"peserta-luar": {
		code: [
			`${api}/modules/guest-event`,
			`${api}/modules/activity`,
			`${api}/application/activity-participants`,
			`${api}/application/activity-registration`,
			`${api}/transport/activity.router`,
			`${web}/activity`,
		],
		tables: ["guest-event", "activity"],
		routers: ["guestEvent", "activity"],
		routes: ["/peserta-luar", "/daftar", "/tiket"],
	},
	kabar: {
		code: [`${api}/modules/broadcast`, `${web}/broadcast`],
		tables: ["broadcast"],
		routers: ["broadcast"],
		routes: ["/inbox", "/pengumuman"],
	},
	notifikasi: {
		code: [
			`${api}/modules/notification`,
			`${api}/application/notifications`,
			"apps/web/src/components/notifikasi",
			"apps/web/src/lib/notifikasi",
			"apps/web/src/lib/nada",
		],
		tables: ["notification"],
		routers: ["notification"],
		routes: [],
	},
	indorm: {
		code: [`${api}/modules/daily-log`, `${web}/daily-log`],
		tables: ["daily-log"],
		routers: ["dailyLog"],
		routes: ["/berita-acara"],
	},
	aspirasi: {
		code: [
			`${api}/modules/aspiration`,
			`${server}/public-aspiration`,
			`${web}/aspiration`,
		],
		tables: ["aspiration"],
		routers: ["aspiration"],
		routes: ["/aspirasi"],
	},
	pelanggaran: {
		code: [`${api}/modules/violations`, `${web}/violations`],
		tables: ["violations"],
		routers: ["violations"],
		routes: ["/pelanggaran"],
	},
	kebersihan: {
		code: [`${api}/modules/clean-dorm`, `${web}/clean-dorm`],
		tables: ["clean-dorm"],
		routers: ["cleanDorm"],
		routes: ["/kebersihan"],
	},
	"dorm-team": {
		code: [
			`${api}/modules/dt`,
			`${api}/application/dt`,
			`${api}/transport/dt.router`,
			`${web}/dt`,
		],
		tables: ["dt"],
		routers: ["dt"],
		routes: ["/dt", "/leaderboard"],
	},
	"website-asrama": {
		code: [
			`${api}/modules/cms`,
			`${server}/public-cms`,
			`${server}/public-directory`,
			`${server}/public-openapi`,
			`${web}/cms`,
		],
		tables: ["cms"],
		routers: ["cms"],
		routes: ["/cms"],
	},
	beranda: {
		code: [`${api}/modules/dashboard`, `${web}/dashboard`],
		tables: [],
		routers: ["dashboard"],
		routes: ["/", "/beranda", "/layanan", "/ditmawa", "/pemeliharaan"],
	},
};

/** Prosedur teknis yang bukan milik modul mana pun. */
export const technicalRouters = ["healthCheck"];
