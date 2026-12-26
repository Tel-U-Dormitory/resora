import type { AppRouter } from "@resora/api/routers/index";
import type { inferRouterOutputs } from "@trpc/server";
import { namaGedung } from "./gedung";
import { jabatanSr } from "./organisasi";

export type SessionIdentity = NonNullable<
	inferRouterOutputs<AppRouter>["identity"]["session"]
>;

export type PermissionKey =
	| "home.workspace"
	| "home.ditmawa"
	| "profile.view"
	| "identity_card.view"
	| "dt.portal"
	| "hub.layanan"
	| "quick_menu.enabled"
	| "attendance.scan"
	| "excuse.submit"
	| "excuse.review"
	| "events.view"
	| "events.manage"
	| "events.manage_internal"
	| "events.manual_attendance"
	| "events.scoring"
	| "announcement.read"
	| "announcement.manage"
	| "broadcast.read"
	| "broadcast.manage"
	| "penilaian.view"
	| "penilaian.self"
	| "penilaian.setup"
	| "penilaian.workspace"
	| "penilaian.manage"
	| "penilaian.forms_manage"
	| "penilaian.points_read"
	| "committee.manage"
	| "committee.positions_manage"
	| "daily_log.access"
	| "daily_log.write"
	| "rooms.view"
	| "rooms.manage"
	| "guests.view"
	| "violations.report"
	| "aspiration.submit"
	| "aspiration.manage"
	/** Mengurus anggota DT, minimal di gedung sendiri. */
	| "dt.members"
	/** Semua gedung, beserta kegiatan dan absensi DT. */
	| "dt.manage"
	/** Peringkat semua DT, untuk semua SR dan DT. */
	| "dt.leaderboard"
	| "cms.manage"
	| "admin.manage";

export type NavIconKey =
	| "house"
	| "calendar"
	| "scan"
	| "services"
	| "user"
	| "announcement"
	| "inbox"
	| "room"
	| "guest"
	| "assessment"
	| "form"
	| "violation"
	| "dailyLog"
	| "aspiration"
	| "dt"
	| "cms"
	| "admin"
	| "settings"
	| "dorm"
	| "medal";

export interface ResolvedAccess {
	session: SessionIdentity | null;
	authenticated: boolean;
	homePath: string;
	displayName: string;
	/** Dua kata nama untuk header dan sapaan. Nama lengkap tetap di Profil. */
	shortName: string;
	accountBadge: string;
	/** Peran lengkap dengan bahasa sehari-hari, untuk lembar akun. */
	roleDetail: string;
	permissions: ReadonlySet<PermissionKey>;
}

export interface ScreenDefinition {
	id: string;
	path: string;
	title: string;
	requiredAny: readonly PermissionKey[];
	breadcrumbs: readonly { label: string; href?: string }[];
}

export interface NavItemDefinition {
	id: string;
	label: string;
	href: string;
	icon: NavIconKey;
	requiredAny: readonly PermissionKey[];
	children?: readonly Omit<NavItemDefinition, "children">[];
	/**
	 * Flyout hanya ditampilkan bila akun punya salah satu izin ini; tanpa itu
	 * item tampil tunggal (label & href induk) supaya satu klik langsung masuk.
	 */
	flyoutRequiresAny?: readonly PermissionKey[];
}

export interface QuickActionDefinition {
	id: string;
	label: string;
	href: string;
	icon: NavIconKey;
	requiredAll: readonly PermissionKey[];
	excludedIf?: readonly PermissionKey[];
	priority: number;
}

export interface HomeSectionDefinition {
	id: string;
	eyebrow: string;
	title: string;
	description: string;
	href: string;
	actionLabel: string;
	requiredAny: readonly PermissionKey[];
}

export interface ServiceHubGroupDefinition {
	id: string;
	title: string;
	items: readonly NavItemDefinition[];
}

export interface QuickMenuCandidate {
	id: string;
	label: string;
	href: string;
	icon: NavIconKey;
	locked?: boolean;
}

/**
 * Derives the complete permission set purely from the backend session object.
 */
export function resolveAccess(
	session: SessionIdentity | null | undefined,
): ResolvedAccess {
	if (!session) {
		return {
			session: null,
			authenticated: false,
			homePath: "/masuk",
			displayName: "",
			shortName: "",
			accountBadge: "",
			roleDetail: "",
			permissions: new Set(),
		};
	}
	const perms = new Set<PermissionKey>(["profile.view", "announcement.read"]);
	const isSr = session.actor === "SR";
	const isDt = session.actor === "DT";
	const isDitmawa = session.actor === "DITMAWA";
	const isSystemAdmin = session.actor === "SYSTEM_ADMIN";
	const isSuperadmin = session.isSuperadmin;
	if (isDitmawa) {
		perms.add("home.ditmawa");
	} else {
		perms.add("home.workspace");
	}
	if (isSr || isDt) {
		perms.add("identity_card.view");
		perms.add("attendance.scan");
		perms.add("excuse.submit");
		perms.add("events.view");
		perms.add("quick_menu.enabled");
	}
	if (isSr || isDt || isSuperadmin) perms.add("dt.leaderboard");
	if (isDt) {
		perms.add("dt.portal");
	}
	if (isSr || isSuperadmin) {
		perms.add("hub.layanan");
		perms.add("broadcast.read");
		perms.add("penilaian.view");
		perms.add("events.view");
	}
	if (isSr) {
		perms.add("penilaian.self");
		perms.add("violations.report");
	}
	if (session.canManageInternalEvents) {
		perms.add("events.manage_internal");
		perms.add("events.manage");
		perms.add("excuse.review");
		perms.add("penilaian.manage");
		perms.add("penilaian.forms_manage");
	}
	if (session.canManageInternalAttendanceManually) {
		perms.add("events.manual_attendance");
		perms.add("events.manage");
		perms.add("excuse.review");
	}
	if (session.canManageEventScoring) {
		perms.add("events.scoring");
		perms.add("penilaian.manage");
	}
	if (session.canReadAttendancePoints) {
		perms.add("penilaian.points_read");
	}
	if (session.canAccessPenilaianWorkspace) {
		perms.add("penilaian.workspace");
	}
	if (session.canManageEvaluationSetup) {
		perms.add("penilaian.setup");
	}
	if (session.canManageAnnouncement) {
		perms.add("announcement.manage");
	}
	if (session.canManageBroadcast) {
		perms.add("broadcast.manage");
		perms.add("events.manage");
	}
	if (session.canManageCommittee) {
		perms.add("committee.manage");
	}
	if (session.canManageCommitteePositions) {
		perms.add("committee.positions_manage");
	}
	if (session.canAccessDailyLog) {
		perms.add("daily_log.access");
	}
	if (session.canWriteDailyLog) {
		perms.add("daily_log.write");
	}
	if (session.canSubmitAspiration) {
		perms.add("aspiration.submit");
	}
	if (session.canManageAspiration) {
		perms.add("aspiration.manage");
	}
	if (session.canAccessRooms) {
		perms.add("rooms.view");
		perms.add("guests.view");
	}
	if (session.canManageCleanPeriod) perms.add("rooms.manage");
	if (session.dtMemberScope) perms.add("dt.members");
	if (session.dtMemberScope === "ALL") {
		perms.add("dt.manage");
		perms.add("events.manage");
	}
	if (session.canManageCms) {
		perms.add("cms.manage");
	}
	if (isSuperadmin || isSystemAdmin) {
		perms.add("admin.manage");
		perms.add("events.manage");
		perms.add("excuse.review");
		perms.add("penilaian.manage");
		perms.add("penilaian.forms_manage");
	}
	const accountBadge = isSr
		? "Senior Resident"
		: isDt
			? "Dorm Team"
			: isDitmawa
				? "Ditmawa"
				: "Superadmin";
	const gedung = isDt && namaGedung(session.buildingCode);
	const roleDetail =
		(isSr && jabatanSr(session.positionCode, session.departmentCode)) ||
		(gedung ? `${accountBadge} ${gedung}` : accountBadge);
	return {
		session,
		authenticated: true,
		homePath: isDitmawa ? "/ditmawa" : "/beranda",
		displayName: session.name,
		shortName: namaSingkat(session.name),
		accountBadge,
		roleDetail,
		permissions: perms,
	};
}

/** "Muhammad Nabil Fikry Pratama" → "Nabil Fikry". */
function namaSingkat(nama: string): string {
	const kata = nama.trim().split(/\s+/);
	const tanpa = kata.filter((k) => !/^muham(m)?ad$/i.test(k));
	return (tanpa.length ? tanpa : kata).slice(0, 2).join(" ");
}

export function hasPermission(
	access: ResolvedAccess,
	key: PermissionKey,
): boolean {
	return access.permissions.has(key);
}

export function hasAnyPermission(
	access: ResolvedAccess,
	keys: readonly PermissionKey[],
): boolean {
	if (keys.length === 0) return true;
	return keys.some((key) => access.permissions.has(key));
}

export function hasAllPermissions(
	access: ResolvedAccess,
	keys: readonly PermissionKey[],
): boolean {
	return keys.every((key) => access.permissions.has(key));
}

/**
 * Route/screen authorization registry (single source for RouteGuard & breadcrumbs).
 */
export const SCREEN_MATRIX: readonly ScreenDefinition[] = [
	{
		id: "BRD-01",
		path: "/beranda",
		title: "Beranda",
		requiredAny: ["home.workspace"],
		breadcrumbs: [{ label: "Beranda" }],
	},
	{
		id: "DTM-01",
		path: "/ditmawa",
		title: "Ringkasan",
		requiredAny: ["home.ditmawa"],
		breadcrumbs: [{ label: "Ringkasan" }],
	},
	{
		id: "KGT-01",
		path: "/kegiatan",
		title: "Kegiatan",
		requiredAny: ["events.view"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Kegiatan" },
		],
	},
	{
		id: "KGT-02",
		path: "/kegiatan/baru",
		title: "Buat kegiatan",
		requiredAny: ["events.manage_internal", "dt.manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Kegiatan", href: "/kegiatan" },
			{ label: "Buat kegiatan" },
		],
	},
	{
		id: "ABS-01",
		path: "/scan",
		title: "Scan",
		requiredAny: ["attendance.scan"],
		breadcrumbs: [{ label: "Beranda", href: "/beranda" }, { label: "Scan" }],
	},
	{
		id: "SHL-HUB",
		path: "/layanan",
		title: "Layanan",
		requiredAny: ["hub.layanan"],
		breadcrumbs: [{ label: "Beranda", href: "/beranda" }, { label: "Layanan" }],
	},
	{
		id: "PNL-01",
		path: "/penilaian",
		title: "Penilaian",
		requiredAny: ["penilaian.view"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Penilaian" },
		],
	},
	{
		id: "PNL-09",
		path: "/penilaian/kelola",
		title: "Kelola penilaian",
		requiredAny: ["penilaian.manage", "penilaian.setup", "penilaian.workspace"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Penilaian", href: "/penilaian?tab=kelola" },
			{ label: "Kelola" },
		],
	},
	{
		id: "ABS-12",
		path: "/penilaian/poin",
		title: "Poin kehadiran SR",
		requiredAny: ["penilaian.points_read"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Penilaian", href: "/penilaian?tab=kelola" },
			{ label: "Poin kehadiran SR" },
		],
	},
	{
		id: "FRM-01",
		path: "/penilaian/formulir",
		title: "Formulir penilaian",
		requiredAny: ["penilaian.forms_manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Penilaian", href: "/penilaian?tab=kelola" },
			{ label: "Formulir penilaian" },
		],
	},
	{
		id: "INB-01",
		path: "/inbox",
		title: "Inbox",
		requiredAny: ["broadcast.read"],
		breadcrumbs: [{ label: "Beranda", href: "/beranda" }, { label: "Inbox" }],
	},
	{
		id: "PNG-01",
		path: "/pengumuman",
		title: "Pengumuman",
		requiredAny: ["announcement.read"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Pengumuman" },
		],
	},
	{
		id: "BA-01",
		path: "/berita-acara",
		title: "inDorm",
		requiredAny: ["daily_log.access"],
		breadcrumbs: [{ label: "Beranda", href: "/beranda" }, { label: "inDorm" }],
	},
	{
		id: "PLG-01",
		path: "/pelanggaran",
		title: "Pelanggaran",
		requiredAny: ["violations.report", "admin.manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Pelanggaran" },
		],
	},
	{
		id: "ASP-01",
		path: "/aspirasi",
		title: "Aspirasi",
		requiredAny: ["aspiration.submit", "aspiration.manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Aspirasi" },
		],
	},
	{
		id: "DT-01",
		path: "/dt",
		title: "Dorm Team",
		requiredAny: ["dt.members", "dt.portal"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Dorm Team" },
		],
	},
	{
		id: "DT-03",
		path: "/leaderboard",
		title: "Leaderboard Dorm Team",
		requiredAny: ["dt.leaderboard"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Leaderboard Dorm Team" },
		],
	},
	{
		id: "KMR-01",
		path: "/kebersihan",
		title: "Kebersihan kamar",
		requiredAny: ["rooms.view"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Kebersihan kamar" },
		],
	},
	{
		id: "TMU-01",
		path: "/peserta-luar",
		title: "Peserta luar",
		requiredAny: ["guests.view"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Peserta luar" },
		],
	},
	{
		id: "CMS-01",
		path: "/cms",
		title: "Website asrama",
		requiredAny: ["cms.manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Website asrama" },
		],
	},
	{
		id: "KEL-01",
		path: "/kelola/kepanitiaan",
		title: "Kepanitiaan",
		requiredAny: ["committee.manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Kepanitiaan" },
		],
	},
	{
		id: "AKN-10",
		path: "/admin/akun",
		title: "Administrasi akun",
		requiredAny: ["admin.manage"],
		breadcrumbs: [
			{ label: "Beranda", href: "/beranda" },
			{ label: "Administrasi akun" },
		],
	},
	{
		id: "AKN-05",
		path: "/saya",
		title: "Profil",
		requiredAny: ["profile.view"],
		breadcrumbs: [{ label: "Beranda", href: "/beranda" }, { label: "Profil" }],
	},
];

export function findScreenByPath(pathname: string): ScreenDefinition | null {
	const normalized = pathname.replace(/\/+$/, "") || "/";
	const exact = SCREEN_MATRIX.find((screen) => screen.path === normalized);
	if (exact) return exact;
	const prefixed = [...SCREEN_MATRIX]
		.sort((a, b) => b.path.length - a.path.length)
		.find((screen) => normalized.startsWith(`${screen.path}/`));
	return prefixed ?? null;
}

export function canAccessRoute(
	access: ResolvedAccess,
	pathname: string,
): boolean {
	if (!access.authenticated) return false;
	const screen = findScreenByPath(pathname);
	if (!screen) return true;
	return hasAnyPermission(access, screen.requiredAny);
}

/**
 * Mobile 4-tab bottom navigation per account profile.
 */
export interface TabBawah {
	id: string;
	label: string;
	icon: NavIconKey;
}

/** Tab bawah HP: hanya tujuan yang sering dibuka. Profil ada di pil akun, layanan lain di tombol menu. */
const TAB = {
	beranda: {
		id: "/beranda",
		label: "Beranda",
		icon: "house",
		izin: "home.workspace",
	},
	kegiatan: {
		id: "/kegiatan",
		label: "Kegiatan",
		icon: "calendar",
		izin: "events.view",
	},
	inbox: {
		id: "/inbox",
		label: "Inbox",
		icon: "inbox",
		izin: "broadcast.read",
	},
	penilaian: {
		id: "/penilaian",
		label: "Penilaian",
		icon: "assessment",
		izin: "penilaian.view",
	},
	aspirasi: {
		id: "/aspirasi",
		label: "Aspirasi",
		icon: "aspiration",
		izin: "aspiration.submit",
	},
	akun: {
		id: "/admin/akun",
		label: "Akun",
		icon: "admin",
		izin: "admin.manage",
	},
	ringkasan: {
		id: "/ditmawa",
		label: "Ringkasan",
		icon: "house",
		izin: "home.ditmawa",
	},
	kegiatanDitmawa: {
		id: "/ditmawa?bagian=kegiatan",
		label: "Kegiatan",
		icon: "calendar",
		izin: "home.ditmawa",
	},
	momen: {
		id: "/berita-acara",
		label: "inDorm",
		icon: "dailyLog",
		izin: "daily_log.access",
	},
	penilaianDitmawa: {
		id: "/ditmawa?bagian=penilaian",
		label: "Penilaian",
		icon: "assessment",
		izin: "home.ditmawa",
	},
} satisfies Record<
	string,
	{ id: string; label: string; icon: NavIconKey; izin: PermissionKey }
>;

export function getBottomNavTabs(access: ResolvedAccess): TabBawah[] {
	const susunan = hasPermission(access, "home.ditmawa")
		? [TAB.ringkasan, TAB.kegiatanDitmawa, TAB.momen, TAB.penilaianDitmawa]
		: hasPermission(access, "dt.portal")
			? [TAB.beranda, TAB.kegiatan, TAB.momen, TAB.aspirasi]
			: hasPermission(access, "admin.manage") &&
					!hasPermission(access, "attendance.scan")
				? [TAB.beranda, TAB.kegiatan, TAB.inbox, TAB.akun]
				: [TAB.beranda, TAB.kegiatan, TAB.inbox, TAB.penilaian];
	return susunan.filter((tab) => hasPermission(access, tab.izin));
}

const RAIL_MATRIX: readonly NavItemDefinition[] = [
	{
		id: "/beranda",
		label: "Beranda",
		href: "/beranda",
		icon: "house",
		requiredAny: ["home.workspace"],
	},
	{
		id: "/ditmawa",
		label: "Ringkasan",
		href: "/ditmawa",
		icon: "house",
		requiredAny: ["home.ditmawa"],
	},
	{
		id: "/kegiatan",
		label: "Kegiatan",
		href: "/kegiatan",
		icon: "calendar",
		requiredAny: ["events.view", "attendance.scan"],
		children: [
			{
				id: "/kegiatan",
				label: "Agenda kegiatan",
				href: "/kegiatan",
				icon: "calendar",
				requiredAny: ["events.view"],
			},
			{
				id: "/scan",
				label: "Scan kehadiran",
				href: "/scan",
				icon: "scan",
				requiredAny: ["attendance.scan"],
			},
			{
				id: "/kegiatan?segmen=riwayat",
				label: "Riwayat kehadiran",
				href: "/kegiatan?segmen=riwayat",
				icon: "form",
				requiredAny: ["events.view"],
			},
		],
	},
	{
		// Satu pintu Penilaian. Flyout = cermin tab
		// halaman, hanya untuk akun pengelola; SR biasa langsung masuk.
		id: "/penilaian",
		label: "Penilaian",
		href: "/penilaian",
		icon: "assessment",
		requiredAny: ["penilaian.view"],
		flyoutRequiresAny: [
			"penilaian.workspace",
			"penilaian.forms_manage",
			"penilaian.points_read",
			"penilaian.setup",
		],
		children: [
			{
				id: "/penilaian?tab=tugas",
				label: "Tugas",
				href: "/penilaian?tab=tugas",
				icon: "form",
				requiredAny: ["penilaian.self"],
			},
			{
				id: "/penilaian?tab=saya",
				label: "Nilai saya",
				href: "/penilaian?tab=saya",
				icon: "user",
				requiredAny: ["penilaian.self"],
			},
			{
				id: "/penilaian?tab=rekap-sr",
				label: "Rekap SR",
				href: "/penilaian?tab=rekap-sr",
				icon: "assessment",
				requiredAny: ["penilaian.workspace"],
			},
			{
				id: "/penilaian?tab=kelola",
				label: "Kelola",
				href: "/penilaian?tab=kelola",
				icon: "settings",
				requiredAny: [
					"penilaian.forms_manage",
					"penilaian.points_read",
					"penilaian.setup",
				],
			},
		],
	},
	{
		id: "/berita-acara",
		label: "Asrama",
		href: "/berita-acara",
		icon: "dorm",
		requiredAny: [
			"daily_log.access",
			"violations.report",
			"aspiration.submit",
			"aspiration.manage",
			"dt.leaderboard",
		],
		children: [
			{
				id: "/berita-acara",
				label: "inDorm",
				href: "/berita-acara",
				icon: "dailyLog",
				requiredAny: ["daily_log.access"],
			},
			{
				id: "/pelanggaran",
				label: "Pelanggaran",
				href: "/pelanggaran",
				icon: "violation",
				requiredAny: ["violations.report", "admin.manage"],
			},
			{
				id: "/aspirasi",
				label: "Aspirasi",
				href: "/aspirasi",
				icon: "aspiration",
				requiredAny: ["aspiration.submit", "aspiration.manage"],
			},
			{
				id: "/kebersihan",
				label: "Kebersihan kamar",
				href: "/kebersihan",
				icon: "room",
				requiredAny: ["rooms.view"],
			},
			{
				id: "/leaderboard",
				label: "Leaderboard DT",
				href: "/leaderboard",
				icon: "medal",
				requiredAny: ["dt.leaderboard"],
			},
			{
				id: "/peserta-luar",
				label: "Peserta luar",
				href: "/peserta-luar",
				icon: "guest",
				requiredAny: ["guests.view"],
			},
		],
	},
	{
		id: "/inbox",
		label: "Kabar",
		href: "/inbox",
		icon: "inbox",
		requiredAny: ["announcement.read"],
		children: [
			{
				id: "/inbox",
				label: "Inbox",
				href: "/inbox",
				icon: "inbox",
				requiredAny: ["broadcast.read"],
			},
			{
				id: "/pengumuman",
				label: "Pengumuman",
				href: "/pengumuman",
				icon: "announcement",
				requiredAny: ["announcement.read"],
			},
		],
	},
	{
		id: "/dt",
		label: "Keanggotaan",
		href: "/dt",
		icon: "dt",
		requiredAny: ["dt.portal"],
	},
	{
		id: "/kelola",
		label: "Kelola",
		href: "/dt",
		icon: "services",
		requiredAny: [
			"dt.members",
			"cms.manage",
			"admin.manage",
			"committee.manage",
		],
		children: [
			{
				id: "/kelola/kepanitiaan",
				label: "Kepanitiaan",
				href: "/kelola/kepanitiaan",
				icon: "dt",
				requiredAny: ["committee.manage"],
			},
			{
				id: "/dt",
				label: "Dorm Team",
				href: "/dt",
				icon: "dt",
				requiredAny: ["dt.members"],
			},
			{
				id: "/cms",
				label: "Website asrama",
				href: "/cms",
				icon: "cms",
				requiredAny: ["cms.manage"],
			},
			{
				id: "/admin/akun",
				label: "Administrasi akun",
				href: "/admin/akun",
				icon: "admin",
				requiredAny: ["admin.manage"],
			},
		],
	},
];

export function getRailItems(access: ResolvedAccess): NavItemDefinition[] {
	const result: NavItemDefinition[] = [];
	for (const item of RAIL_MATRIX) {
		if (!hasAnyPermission(access, item.requiredAny)) continue;
		if (
			item.children &&
			item.flyoutRequiresAny &&
			!hasAnyPermission(access, item.flyoutRequiresAny)
		) {
			result.push({ ...item, children: undefined });
			continue;
		}
		if (item.children) {
			const visibleChildren = item.children.filter((child) =>
				hasAnyPermission(access, child.requiredAny),
			);
			if (visibleChildren.length === 0) continue;
			if (visibleChildren.length === 1) {
				const only = visibleChildren[0];
				if (only) {
					result.push({
						...only,
						children: undefined,
					});
				}
			} else {
				result.push({
					...item,
					href: visibleChildren[0]?.href ?? item.href,
					children: visibleChildren,
				});
			}
		} else {
			result.push(item);
		}
	}
	return result;
}

/**
 * Menu cepat items.
 * Ditmawa & SYSTEM_ADMIN do not have `quick_menu.enabled` -> returns [] -> no round button.
 */
const QUICK_MENU_MATRIX: readonly QuickActionDefinition[] = [
	{
		id: "scan",
		label: "Scan",
		href: "/scan",
		icon: "scan",
		requiredAll: ["quick_menu.enabled", "attendance.scan"],
		priority: 1,
	},
	{
		id: "buat-kegiatan",
		label: "Buat kegiatan",
		href: "/kegiatan/baru",
		icon: "calendar",
		requiredAll: ["quick_menu.enabled", "events.manage_internal"],
		priority: 2,
	},
	{
		id: "buat-kegiatan-dt",
		label: "Buat kegiatan",
		href: "/kegiatan/baru?cakupan=dt",
		icon: "calendar",
		requiredAll: ["quick_menu.enabled", "dt.manage"],
		excludedIf: ["events.manage_internal"],
		priority: 2,
	},
	{
		id: "lapor-pelanggaran",
		label: "Lapor pelanggaran",
		href: "/pelanggaran?aksi=baru",
		icon: "violation",
		requiredAll: ["quick_menu.enabled", "violations.report"],
		excludedIf: ["events.manage_internal", "dt.manage"],
		priority: 3,
	},
	{
		id: "tulis-ba",
		label: "Buat postingan",
		href: "/berita-acara?aksi=baru",
		icon: "dailyLog",
		requiredAll: ["quick_menu.enabled", "daily_log.write"],
		priority: 4,
	},
	{
		id: "kirim-broadcast",
		label: "Kirim broadcast",
		href: "/inbox?aksi=baru",
		icon: "inbox",
		requiredAll: ["quick_menu.enabled", "broadcast.manage"],
		priority: 5,
	},
	{
		id: "ajukan-izin",
		label: "Ajukan izin",
		href: "/kegiatan?aksi=izin",
		icon: "calendar",
		requiredAll: ["quick_menu.enabled", "excuse.submit"],
		excludedIf: ["broadcast.manage", "dt.portal"],
		priority: 6,
	},
	{
		id: "kirim-aspirasi",
		label: "Kirim aspirasi",
		href: "/aspirasi?aksi=baru",
		icon: "aspiration",
		requiredAll: ["quick_menu.enabled", "dt.portal", "aspiration.submit"],
		priority: 7,
	},
	{
		id: "keanggotaan-dt",
		label: "Keanggotaan",
		href: "/dt",
		icon: "dt",
		requiredAll: ["quick_menu.enabled", "dt.portal"],
		priority: 8,
	},
];

export function getQuickActions(
	access: ResolvedAccess,
): QuickActionDefinition[] {
	return QUICK_MENU_MATRIX.filter((item) => {
		if (!hasAllPermissions(access, item.requiredAll)) return false;
		if (item.excludedIf?.some((key) => hasPermission(access, key))) {
			return false;
		}
		return true;
	})
		.sort((a, b) => a.priority - b.priority)
		.slice(0, 4);
}

const EXTRA_QUICK_MENU_POOL: readonly {
	id: string;
	label: string;
	href: string;
	icon: NavIconKey;
	requiredAll: readonly PermissionKey[];
}[] = [
	{
		id: "riwayat-kehadiran",
		label: "Riwayat kehadiran",
		href: "/kegiatan?segmen=riwayat",
		icon: "calendar",
		requiredAll: ["quick_menu.enabled", "events.view"],
	},
	{
		id: "penilaian-saya",
		label: "Penilaian",
		href: "/penilaian",
		icon: "assessment",
		requiredAll: ["quick_menu.enabled", "penilaian.view"],
	},
	{
		id: "poin-kehadiran",
		label: "Poin kehadiran SR",
		href: "/penilaian/poin",
		icon: "assessment",
		requiredAll: ["quick_menu.enabled", "penilaian.points_read"],
	},
	{
		id: "formulir-penilaian",
		label: "Formulir penilaian",
		href: "/penilaian/formulir",
		icon: "form",
		requiredAll: ["quick_menu.enabled", "penilaian.forms_manage"],
	},
	{
		id: "inbox-baca",
		label: "Inbox",
		href: "/inbox",
		icon: "inbox",
		requiredAll: ["quick_menu.enabled", "broadcast.read"],
	},
	{
		id: "pengumuman-baca",
		label: "Pengumuman",
		href: "/pengumuman",
		icon: "announcement",
		requiredAll: ["quick_menu.enabled", "announcement.read"],
	},
	{
		id: "buat-pengumuman",
		label: "Buat pengumuman",
		href: "/pengumuman?aksi=baru",
		icon: "announcement",
		requiredAll: ["quick_menu.enabled", "announcement.manage"],
	},
	{
		id: "kepanitiaan-kelola",
		label: "Kepanitiaan",
		href: "/kelola/kepanitiaan",
		icon: "dt",
		requiredAll: ["quick_menu.enabled", "committee.manage"],
	},
	{
		id: "berita-acara-baca",
		label: "inDorm",
		href: "/berita-acara",
		icon: "dailyLog",
		requiredAll: ["quick_menu.enabled", "daily_log.access"],
	},
	{
		id: "aspirasi-kirim",
		label: "Aspirasi",
		href: "/aspirasi",
		icon: "aspiration",
		requiredAll: ["quick_menu.enabled", "aspiration.submit"],
	},
	{
		id: "kebersihan-cepat",
		label: "Periksa kamar",
		href: "/kebersihan",
		icon: "room",
		requiredAll: ["quick_menu.enabled", "rooms.view"],
	},
	{
		id: "peserta-luar-cepat",
		label: "Peserta luar",
		href: "/peserta-luar",
		icon: "guest",
		requiredAll: ["quick_menu.enabled", "guests.view"],
	},
	{
		id: "leaderboard-dt",
		label: "Leaderboard DT",
		href: "/leaderboard",
		icon: "medal",
		requiredAll: ["quick_menu.enabled", "dt.leaderboard"],
	},
	{
		id: "kelola-dt-cepat",
		label: "Dorm Team",
		href: "/dt",
		icon: "dt",
		requiredAll: ["quick_menu.enabled", "dt.members"],
	},
	{
		id: "kelola-cms-cepat",
		label: "Website asrama",
		href: "/cms",
		icon: "cms",
		requiredAll: ["quick_menu.enabled", "cms.manage"],
	},
];

/**
 * Full RBAC-permitted candidate pool for the EISD "Atur menu" customizer sheet.
 * Scan stays locked at slot #1 whenever the user holds `attendance.scan`.
 */
export function getQuickMenuCandidates(
	access: ResolvedAccess,
): QuickMenuCandidate[] {
	if (!hasPermission(access, "quick_menu.enabled")) return [];
	const seen = new Set();
	const tabs = getBottomNavTabs(access).map((tab) => tab.id);
	const candidates: QuickMenuCandidate[] = [];
	for (const item of QUICK_MENU_MATRIX) {
		if (!hasAllPermissions(access, item.requiredAll)) continue;
		if (seen.has(item.id)) continue;
		seen.add(item.id);
		candidates.push({
			id: item.id,
			label: item.label,
			href: item.href,
			icon: item.icon,
			locked: item.id === "scan",
		});
	}
	for (const extra of EXTRA_QUICK_MENU_POOL) {
		if (
			tabs.includes(extra.href) ||
			!hasAllPermissions(access, extra.requiredAll)
		)
			continue;
		if (seen.has(extra.id)) continue;
		seen.add(extra.id);
		candidates.push({
			id: extra.id,
			label: extra.label,
			href: extra.href,
			icon: extra.icon,
		});
	}
	return candidates;
}

export function resolveCustomQuickActions(
	access: ResolvedAccess,
	customIds: readonly string[] | null,
): QuickMenuCandidate[] {
	const candidates = getQuickMenuCandidates(access);
	if (candidates.length === 0) return [];
	if (!customIds || customIds.length === 0) {
		return getQuickActions(access).map((item) => ({
			id: item.id,
			label: item.label,
			href: item.href,
			icon: item.icon,
			locked: item.id === "scan",
		}));
	}

	const byId = new Map(candidates.map((c) => [c.id, c]));
	const picked: QuickMenuCandidate[] = [];
	const lockedItems = candidates.filter((c) => c.locked);
	for (const locked of lockedItems) {
		picked.push(locked);
	}
	for (const id of customIds) {
		if (picked.length >= 4) break;
		const match = byId.get(id);
		if (!match || picked.some((p) => p.id === match.id)) continue;
		picked.push(match);
	}
	return picked.slice(0, 4);
}

const HOME_SECTION_MATRIX: readonly HomeSectionDefinition[] = [
	{
		id: "perlu-tindakan",
		eyebrow: "PERLU TINDAKAN",
		title: "Tugas yang menunggu kamu",
		description: "Semua yang lagi nungguin kamu, kumpul di sini.",
		href: "/kegiatan",
		actionLabel: "Buka kegiatan",
		requiredAny: ["home.workspace"],
	},
	{
		id: "ringkasan-penilaian",
		eyebrow: "PENILAIAN",
		title: "Penilaian dan formulir",
		description:
			"Pantau progres penilaian periode berjalan serta tugas pengisian formulir.",
		href: "/penilaian",
		actionLabel: "Buka penilaian",
		requiredAny: ["penilaian.view"],
	},
	{
		id: "ringkasan-manajemen",
		eyebrow: "RINGKASAN MANAJEMEN",
		title: "Pengawasan dan persetujuan",
		description:
			"Kelola broadcast dan analitik kinerja sesuai kewenangan jabatan.",
		href: "/penilaian?tab=rekap-sr",
		actionLabel: "Buka rekap SR",
		requiredAny: ["penilaian.manage", "penilaian.workspace"],
	},
	{
		id: "pengawasan-departemen",
		eyebrow: "PENGAWASAN",
		title: "Broadcast",
		description: "Kabari seluruh SR sekaligus.",
		href: "/inbox",
		actionLabel: "Buka Inbox",
		requiredAny: ["broadcast.manage"],
	},
	{
		id: "kelola-dt",
		eyebrow: "DORM TEAM",
		title: "Kelola anggota Dorm Team",
		description:
			"Kelola rekrutmen, penugasan gedung, dan kegiatan khusus Dorm Team.",
		href: "/dt",
		actionLabel: "Buka Dorm Team",
		requiredAny: ["dt.manage"],
	},
	{
		id: "kelola-cms",
		eyebrow: "WEBSITE",
		title: "Kelola konten website asrama",
		description:
			"Perbarui halaman profil asrama, galeri, dan publikasi kegiatan.",
		href: "/cms",
		actionLabel: "Buka website",
		requiredAny: ["cms.manage"],
	},
	{
		id: "portal-dt",
		eyebrow: "PORTAL DORM TEAM",
		title: "Keanggotaan kamu",
		description: "Lihat masa berlaku, gedung penempatan, dan partisipasimu.",
		href: "/dt",
		actionLabel: "Buka keanggotaan",
		requiredAny: ["dt.portal"],
	},
	{
		id: "administrasi-sistem",
		eyebrow: "ADMINISTRASI",
		title: "Akun, periode, dan hak akses",
		description:
			"Kelola akun Senior Resident, Dorm Team, Ditmawa, serta periode menjabat.",
		href: "/admin/akun",
		actionLabel: "Buka administrasi",
		requiredAny: ["admin.manage"],
	},
];

export function getHomeSections(
	access: ResolvedAccess,
): HomeSectionDefinition[] {
	return HOME_SECTION_MATRIX.filter((section) =>
		hasAnyPermission(access, section.requiredAny),
	);
}

const SERVICE_HUB_GROUPS: readonly ServiceHubGroupDefinition[] = [
	{
		id: "aktivitas-saya",
		title: "Aktivitas saya",
		items: [
			{
				id: "/penilaian",
				label: "Penilaian",
				href: "/penilaian",
				icon: "assessment",
				requiredAny: ["penilaian.view"],
			},
			{
				id: "/inbox",
				label: "Inbox",
				href: "/inbox",
				icon: "inbox",
				requiredAny: ["broadcast.read"],
			},
			{
				id: "/pengumuman",
				label: "Pengumuman",
				href: "/pengumuman",
				icon: "announcement",
				requiredAny: ["announcement.read"],
			},
		],
	},
	{
		id: "asrama",
		title: "Asrama",
		items: [
			{
				id: "/berita-acara",
				label: "inDorm",
				href: "/berita-acara",
				icon: "dailyLog",
				requiredAny: ["daily_log.access"],
			},
			{
				id: "/pelanggaran",
				label: "Pelanggaran",
				href: "/pelanggaran",
				icon: "violation",
				requiredAny: ["violations.report", "admin.manage"],
			},
			{
				id: "/aspirasi",
				label: "Aspirasi",
				href: "/aspirasi",
				icon: "aspiration",
				requiredAny: ["aspiration.submit", "aspiration.manage"],
			},
			{
				id: "/kebersihan",
				label: "Kebersihan kamar",
				href: "/kebersihan",
				icon: "room",
				requiredAny: ["rooms.view"],
			},
			{
				id: "/leaderboard",
				label: "Leaderboard DT",
				href: "/leaderboard",
				icon: "medal",
				requiredAny: ["dt.leaderboard"],
			},
			{
				id: "/peserta-luar",
				label: "Peserta luar",
				href: "/peserta-luar",
				icon: "guest",
				requiredAny: ["guests.view"],
			},
		],
	},
	{
		id: "kelola",
		title: "Kelola",
		items: [
			{
				id: "/penilaian?tab=kelola",
				label: "Kelola penilaian",
				href: "/penilaian?tab=kelola",
				icon: "assessment",
				requiredAny: [
					"penilaian.forms_manage",
					"penilaian.points_read",
					"penilaian.setup",
				],
			},
			{
				id: "/penilaian/formulir",
				label: "Formulir penilaian",
				href: "/penilaian/formulir",
				icon: "form",
				requiredAny: ["penilaian.forms_manage"],
			},
			{
				id: "/kelola/kepanitiaan",
				label: "Kepanitiaan",
				href: "/kelola/kepanitiaan",
				icon: "dt",
				requiredAny: ["committee.manage"],
			},
			{
				id: "/dt",
				label: "Dorm Team",
				href: "/dt",
				icon: "dt",
				requiredAny: ["dt.members"],
			},
			{
				id: "/cms",
				label: "Website",
				href: "/cms",
				icon: "cms",
				requiredAny: ["cms.manage"],
			},
		],
	},
	{
		id: "administrasi",
		title: "Administrasi",
		items: [
			{
				id: "/admin/akun",
				label: "Administrasi akun",
				href: "/admin/akun",
				icon: "admin",
				requiredAny: ["admin.manage"],
			},
		],
	},
];

export function getServiceHubGroups(
	access: ResolvedAccess,
): ServiceHubGroupDefinition[] {
	if (!hasPermission(access, "hub.layanan")) return [];
	return SERVICE_HUB_GROUPS.map((group) => ({
		...group,
		items: group.items.filter((item) =>
			hasAnyPermission(access, item.requiredAny),
		),
	})).filter((group) => group.items.length > 0);
}
