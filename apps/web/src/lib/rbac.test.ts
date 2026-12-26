import { describe, expect, it } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { jabatanSr } from "./organisasi";
import {
	canAccessRoute,
	getBottomNavTabs,
	getQuickActions,
	getQuickMenuCandidates,
	getRailItems,
	getServiceHubGroups,
	hasPermission,
	resolveAccess,
	type SessionIdentity,
} from "./rbac";

function makeSession(
	overrides: Partial<SessionIdentity> & {
		actor: SessionIdentity["actor"];
	},
): SessionIdentity {
	const base = {
		userId: "user-1",
		name: "Pengguna Uji",
		mustChangePassword: false,
		requiresPasswordChange: false,
		departmentCode: null,
		positionCode: null,
		buildingId: null,
		buildingCode: null,
		dtMembership: null,
		canAccessPenilaianWorkspace: false,
		canManageEvaluationSetup: false,
		canManageInternalEvents: false,
		canManageBroadcast: false,
		canManageAnnouncement: false,
		canAccessRooms: false,
		canManageCleanPeriod: false,
		canManageCommittee: false,
		canManageCommitteePositions: false,
		canManageEventScoring: false,
		canReadAttendancePoints: false,
		canManageInternalAttendanceManually: false,
		canOperateGeneralActivity: false,
		dtMemberScope: null,
		canManageCms: false,
		canSubmitAspiration: false,
		canManageAspiration: false,
		canAccessDailyLog: false,
		canWriteDailyLog: false,
		isSuperadmin: false,
	};

	if (overrides.actor === "SYSTEM_ADMIN") {
		return {
			...base,
			username: "superadmin",
			...overrides,
			actor: "SYSTEM_ADMIN",
		};
	}

	return {
		...base,
		nim: "1202220001",
		...overrides,
		actor: overrides.actor,
	} as SessionIdentity;
}

const FIXTURES = {
	srDasar: makeSession({
		actor: "SR",
		departmentCode: "SOSIAL",
		positionCode: "ANGGOTA",
		dtMemberScope: "OWN_BUILDING",
		canSubmitAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	kadep: makeSession({
		actor: "SR",
		departmentCode: "SOSIAL",
		positionCode: "KADEP",
		dtMemberScope: "OWN_BUILDING",
		canAccessPenilaianWorkspace: true,
		canManageBroadcast: true,
		canSubmitAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	inti: makeSession({
		actor: "SR",
		departmentCode: "INTI",
		positionCode: "KETUM",
		dtMemberScope: "OWN_BUILDING",
		canAccessPenilaianWorkspace: true,
		canManageBroadcast: true,
		canSubmitAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	hco: makeSession({
		actor: "SR",
		departmentCode: "HCO",
		positionCode: "ANGGOTA",
		dtMemberScope: "OWN_BUILDING",
		canAccessPenilaianWorkspace: true,
		canManageInternalEvents: true,
		canManageCommittee: true,
		canReadAttendancePoints: true,
		canSubmitAspiration: true,
		canManageAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	adaptif: makeSession({
		actor: "SR",
		departmentCode: "ADAPTIF",
		positionCode: "ANGGOTA",
		canOperateGeneralActivity: true,
		dtMemberScope: "ALL",
		canSubmitAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	media: makeSession({
		actor: "SR",
		departmentCode: "MEDIA",
		positionCode: "ANGGOTA",
		dtMemberScope: "OWN_BUILDING",
		canManageCms: true,
		canSubmitAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	dt: makeSession({
		actor: "DT",
		canSubmitAspiration: true,
		canAccessDailyLog: true,
		canWriteDailyLog: true,
	}),
	ditmawa: makeSession({
		actor: "DITMAWA",
		canAccessDailyLog: true,
	}),
	superadmin: makeSession({
		actor: "SYSTEM_ADMIN",
		isSuperadmin: true,
		canAccessPenilaianWorkspace: true,
		canManageInternalEvents: true,
		canManageBroadcast: true,
		canManageCommittee: true,
		canManageEventScoring: true,
		canReadAttendancePoints: true,
		canManageInternalAttendanceManually: true,
		canOperateGeneralActivity: true,
		dtMemberScope: "ALL",
		canManageCms: true,
		canManageAspiration: true,
		canAccessDailyLog: true,
	}),
};

describe("RBAC single-source matrix", () => {
	it("enforces Menu cepat per role (Ditmawa & Superadmin have 0 quick actions)", () => {
		expect(
			getQuickActions(resolveAccess(FIXTURES.srDasar)).map((a) => a.id),
		).toEqual(["scan", "lapor-pelanggaran", "tulis-ba", "ajukan-izin"]);

		expect(
			getQuickActions(resolveAccess(FIXTURES.hco)).map((a) => a.id),
		).toContain("buat-kegiatan");

		expect(
			getQuickActions(resolveAccess(FIXTURES.adaptif)).map((a) => a.id),
		).toContain("buat-kegiatan-dt");

		expect(
			getQuickActions(resolveAccess(FIXTURES.kadep)).map((a) => a.id),
		).toContain("kirim-broadcast");

		expect(
			getQuickActions(resolveAccess(FIXTURES.dt)).map((a) => a.id),
		).toEqual(["scan", "tulis-ba", "kirim-aspirasi", "keanggotaan-dt"]);

		expect(getQuickActions(resolveAccess(FIXTURES.ditmawa))).toEqual([]);
		expect(getQuickActions(resolveAccess(FIXTURES.superadmin))).toEqual([]);
	});

	it("denies forbidden direct routes per role and SR position", () => {
		const sr = resolveAccess(FIXTURES.srDasar);
		expect(canAccessRoute(sr, "/beranda")).toBe(true);
		expect(canAccessRoute(sr, "/scan")).toBe(true);
		expect(canAccessRoute(sr, "/penilaian")).toBe(true);
		expect(canAccessRoute(sr, "/penilaian/kelola")).toBe(false);
		expect(canAccessRoute(sr, "/dt")).toBe(true);
		expect(canAccessRoute(sr, "/kegiatan/baru")).toBe(false);
		expect(canAccessRoute(sr, "/cms")).toBe(false);
		expect(canAccessRoute(sr, "/admin/akun")).toBe(false);
		expect(canAccessRoute(sr, "/ditmawa")).toBe(false);

		const hco = resolveAccess(FIXTURES.hco);
		expect(canAccessRoute(hco, "/penilaian/kelola")).toBe(true);
		expect(canAccessRoute(hco, "/penilaian/formulir")).toBe(true);
		expect(canAccessRoute(hco, "/dt")).toBe(true);
		expect(canAccessRoute(hco, "/cms")).toBe(false);

		const adaptif = resolveAccess(FIXTURES.adaptif);
		expect(canAccessRoute(adaptif, "/dt")).toBe(true);
		expect(canAccessRoute(adaptif, "/kegiatan/baru")).toBe(true);
		expect(canAccessRoute(adaptif, "/cms")).toBe(false);
		expect(canAccessRoute(adaptif, "/penilaian/kelola")).toBe(false);

		const media = resolveAccess(FIXTURES.media);
		expect(canAccessRoute(media, "/cms")).toBe(true);
		expect(canAccessRoute(media, "/dt")).toBe(true);

		const dt = resolveAccess(FIXTURES.dt);
		expect(canAccessRoute(dt, "/beranda")).toBe(true);
		expect(canAccessRoute(dt, "/scan")).toBe(true);
		expect(canAccessRoute(dt, "/penilaian")).toBe(false);
		expect(canAccessRoute(dt, "/layanan")).toBe(false);
		expect(canAccessRoute(dt, "/admin/akun")).toBe(false);

		const ditmawa = resolveAccess(FIXTURES.ditmawa);
		expect(canAccessRoute(ditmawa, "/ditmawa")).toBe(true);
		expect(canAccessRoute(ditmawa, "/saya")).toBe(true);
		expect(canAccessRoute(ditmawa, "/beranda")).toBe(false);
		expect(canAccessRoute(ditmawa, "/scan")).toBe(false);
		expect(canAccessRoute(ditmawa, "/admin/akun")).toBe(false);

		const sa = resolveAccess(FIXTURES.superadmin);
		expect(canAccessRoute(sa, "/admin/akun")).toBe(true);
		expect(canAccessRoute(sa, "/penilaian/kelola")).toBe(true);
		expect(canAccessRoute(sa, "/dt")).toBe(true);
		expect(canAccessRoute(sa, "/cms")).toBe(true);
		expect(canAccessRoute(sa, "/scan")).toBe(false);
		expect(canAccessRoute(sa, "/ditmawa")).toBe(false);
	});

	it("SR dan DT bisa mengajukan izin; Ditmawa dan superadmin tidak", () => {
		const boleh = (nama: keyof typeof FIXTURES) =>
			hasPermission(resolveAccess(FIXTURES[nama]), "excuse.submit");
		expect(boleh("srDasar")).toBe(true);
		expect(boleh("dt")).toBe(true);
		expect(boleh("ditmawa")).toBe(false);
		expect(boleh("superadmin")).toBe(false);
	});

	it("DT bisa menambah pintasan izin sendiri tanpa menggeser bawaannya", () => {
		const dt = resolveAccess(FIXTURES.dt);
		expect(getQuickMenuCandidates(dt).map((c) => c.id)).toContain(
			"ajukan-izin",
		);
		expect(getQuickActions(dt).map((a) => a.id)).not.toContain("ajukan-izin");
	});

	it("returns 4 bottom nav tabs for every account type and filters rail/hub", () => {
		for (const session of Object.values(FIXTURES)) {
			const access = resolveAccess(session);
			expect(getBottomNavTabs(access)).toHaveLength(4);
			expect(getRailItems(access).length).toBeGreaterThan(0);
		}
		expect(getServiceHubGroups(resolveAccess(FIXTURES.dt))).toEqual([]);
		expect(getServiceHubGroups(resolveAccess(FIXTURES.ditmawa))).toEqual([]);
	});

	it("shows one Penilaian rail entry whose flyout mirrors the page tabs", () => {
		const penilaian = (session: (typeof FIXTURES)[keyof typeof FIXTURES]) =>
			getRailItems(resolveAccess(session)).find((i) => i.id === "/penilaian");

		// SR biasa: satu klik langsung masuk, tanpa flyout.
		const sr = penilaian(FIXTURES.srDasar);
		expect(sr?.label).toBe("Penilaian");
		expect(sr?.href).toBe("/penilaian");
		expect(sr?.children).toBeUndefined();

		expect(penilaian(FIXTURES.kadep)?.children?.map((c) => c.label)).toEqual([
			"Tugas",
			"Nilai saya",
			"Rekap SR",
		]);
		expect(penilaian(FIXTURES.hco)?.children?.map((c) => c.label)).toEqual([
			"Tugas",
			"Nilai saya",
			"Rekap SR",
			"Kelola",
		]);
		// Superadmin bukan SR: tanpa Tugas/Nilai saya, tidak ada jalan buntu.
		expect(
			penilaian(FIXTURES.superadmin)?.children?.map((c) => c.label),
		).toEqual(["Rekap SR", "Kelola"]);
		expect(penilaian(FIXTURES.dt)).toBeUndefined();
	});

	it("SR gedung mendapat menu Dorm Team tanpa hak kegiatan dan absensinya", () => {
		const sr = resolveAccess(FIXTURES.srDasar);
		expect(getRailItems(sr).map((item) => item.label)).toContain("Dorm Team");
		expect(
			getServiceHubGroups(sr).flatMap((group) =>
				group.items.map((item) => item.id),
			),
		).toContain("/dt");
		expect(hasPermission(sr, "dt.members")).toBe(true);
		expect(hasPermission(sr, "dt.manage")).toBe(false);
		expect(hasPermission(sr, "events.manage")).toBe(false);
		const pic = resolveAccess(FIXTURES.adaptif);
		expect(hasPermission(pic, "dt.members")).toBe(true);
		expect(hasPermission(pic, "dt.manage")).toBe(true);
		expect(hasPermission(resolveAccess(FIXTURES.dt), "dt.members")).toBe(false);
	});

	it("leaderboard Dorm Team ada di menu semua SR dan DT, tidak untuk Ditmawa", () => {
		const diMenu = (nama: keyof typeof FIXTURES) =>
			getRailItems(resolveAccess(FIXTURES[nama]))
				.flatMap((item) => [item, ...(item.children ?? [])])
				.some((item) => item.href === "/leaderboard");
		for (const nama of [
			"srDasar",
			"kadep",
			"hco",
			"adaptif",
			"media",
			"dt",
			"superadmin",
		] as const) {
			expect(diMenu(nama)).toBe(true);
			expect(
				canAccessRoute(resolveAccess(FIXTURES[nama]), "/leaderboard"),
			).toBe(true);
		}
		expect(diMenu("ditmawa")).toBe(false);
		expect(
			canAccessRoute(resolveAccess(FIXTURES.ditmawa), "/leaderboard"),
		).toBe(false);
	});

	it("prevents scattered role/department/position checks in UI components", () => {
		const webSrc = fileURLToPath(new URL("../", import.meta.url));
		const dirs = ["app", "components"];
		const forbidden =
			/session\??\.(?:actor|departmentCode|positionCode|isSuperadmin)\b|===?\s*["'](?:SR|DT|DITMAWA|SYSTEM_ADMIN|KADEP|INTI|HCO|ADAPTIF|MEDIA)["']/;
		const violations: string[] = [];

		function walk(dir: string) {
			for (const entry of readdirSync(dir)) {
				const full = join(dir, entry);
				if (statSync(full).isDirectory()) {
					walk(full);
				} else if (full.endsWith(".tsx") || full.endsWith(".ts")) {
					const content = readFileSync(full, "utf8");
					if (forbidden.test(content)) {
						violations.push(full);
					}
				}
			}
		}

		for (const dir of dirs) {
			try {
				walk(join(webSrc, dir));
			} catch {
				// directory not created yet
			}
		}
		expect(violations).toEqual([]);
	});
});

describe("nama dan jabatan di header", () => {
	const akun = (name: string) => resolveAccess({ ...FIXTURES.hco, name });

	it("memakai dua kata nama tanpa Muhammad/Muhamad", () => {
		expect(akun("Muhammad Nabil Fikry Pratama").shortName).toBe("Nabil Fikry");
		expect(akun("Siti  Aisyah Putri").shortName).toBe("Siti Aisyah");
		expect(akun("MUHAMAD Rizki").shortName).toBe("Rizki");
		expect(akun("Muhammad").shortName).toBe("Muhammad");
		expect(akun("Muhammad Rizki").displayName).toBe("Muhammad Rizki");
	});

	it("menulis jabatan sebagai nama peran saja", () => {
		expect(resolveAccess(FIXTURES.hco).accountBadge).toBe("Senior Resident");
		expect(resolveAccess(FIXTURES.dt).accountBadge).toBe("Dorm Team");
	});
});

it("menulis jabatan SR dengan bahasa manusia", () => {
	expect(jabatanSr("KADEP", "RND")).toBe(
		"Kepala Departemen Research & Development",
	);
	expect(jabatanSr("SEKDEP", "HCO")).toBe(
		"Sekretaris Departemen Human Capital & Operation",
	);
	expect(jabatanSr("KETUM", "INTI")).toBe("Ketua Umum");
	expect(jabatanSr("ANGGOTA", "INTI")).toBe("Anggota Inti");
	expect(jabatanSr(null, "MEDIA")).toBeNull();
});
