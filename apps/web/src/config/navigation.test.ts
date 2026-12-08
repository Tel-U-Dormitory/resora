import { expect, test } from "bun:test";
import {
	getAppItems,
	getPrimaryDestination,
	getSidebarGroups,
	getUpcomingAppItems,
	isSidebarLinkActive,
	type NavigationItem,
} from "./navigation";

const UPCOMING_SR_HREFS = [
	"#keluhan-fasilitas",
	"#manajemen-prestasi",
	"#berita-acara-harian",
	"#aspirasi-anonim",
	"#proyek-event",
] as const;

test("global, senior-resident, department and administration groups follow backend capabilities", () => {
	for (const isSr of [false, true]) {
		for (const canManageEvents of [false, true]) {
			for (const canAccessPenilaianWorkspace of [false, true]) {
				for (const isSuperadmin of [false, true]) {
					const groups = getSidebarGroups({
						isSr,
						departmentCode: isSr ? "RND" : null,
						canManageEvents,
						canAccessPenilaianWorkspace,
						isSuperadmin,
					});
					expect(groups[0]?.id).toBe("global");
					expect(groups[0]?.title).toBe("Umum");
					expect(groups[0]?.items.map((item) => item.href)).toEqual([
						"/dashboard",
						"/broadcasts",
					]);

					const srGroup = groups.find((group) => group.id === "sr");
					const hasSrGroup = isSr || isSuperadmin;
					expect(srGroup?.title).toBe(
						hasSrGroup ? "Senior Resident" : undefined,
					);
					expect(srGroup?.items.map((item) => item.href) ?? []).toEqual([
						...(isSr
							? ([
									"/events",
									"/scan",
									"/attendance/history",
									// Without workspace access the SR gets their own entry.
									canAccessPenilaianWorkspace ? "/penilaian/isi" : "/penilaian",
								] as const)
							: []),
						...(isSr || isSuperadmin ? (["/violations"] as const) : []),
						...(isSr
							? (["/kebersihan-kamar", "#pendaftaran-event"] as const)
							: isSuperadmin
								? (["/kebersihan-kamar/periode"] as const)
								: []),
						...(isSr || isSuperadmin ? UPCOMING_SR_HREFS : []),
					]);

					const hasDept = canManageEvents || canAccessPenilaianWorkspace;
					const deptGroup = groups.find((group) => group.id === "hco");
					expect(Boolean(deptGroup)).toBe(hasDept);
					if (deptGroup) {
						expect(deptGroup.title).toBe(
							isSr ? "Departemen · RND" : "Departemen · HCO",
						);
						expect(deptGroup.items.map((item) => item.href)).toEqual([
							...(canAccessPenilaianWorkspace ? (["/penilaian"] as const) : []),
							...(canManageEvents ? (["/events?view=manage"] as const) : []),
						]);
					}

					expect(
						groups
							.find((group) => group.id === "adaptif")
							?.items.map((item) => item.href) ?? [],
					).toEqual(isSuperadmin ? ["/dt"] : []);

					expect(groups.some((group) => group.id === "administration")).toBe(
						isSuperadmin,
					);
					expect(
						groups
							.find((group) => group.id === "administration")
							?.items.map((item) => item.href) ?? [],
					).toEqual(
						isSuperadmin ? ["/admin/users", "/admin/periods", "/cms"] : [],
					);
					expect(groups.every((group) => group.items.length > 0)).toBe(true);
				}
			}
		}
	}
});

test("penilaian and committee links follow department access without legacy /events/points", () => {
	for (const canAccessPenilaianWorkspace of [false, true]) {
		for (const canManageCommittee of [false, true]) {
			const items = getSidebarGroups({
				isSr: true,
				departmentCode: "HCO",
				canManageEvents: false,
				canManageCommittee,
				canAccessPenilaianWorkspace,
				isSuperadmin: false,
			}).flatMap<NavigationItem>((group) => group.items);
			expect(
				items.some((item) => (item.href as string) === "/events/points"),
			).toBe(false);
			// Every SR reaches /penilaian once: as "Penilaian Saya", or as the
			// department workspace plus the separate form entry.
			expect(items.filter((item) => item.href === "/penilaian")).toHaveLength(
				1,
			);
			expect(items.some((item) => item.href === "/penilaian/isi")).toBe(
				canAccessPenilaianWorkspace,
			);
			expect(items.some((item) => item.href === "/committees")).toBe(
				canManageCommittee,
			);
		}
	}
});

test("event management and global event links never highlight simultaneously", () => {
	for (const [path, managementView, manages] of [
		["/events", false, false],
		["/events", true, true],
		["/events/new", false, true],
		["/events/id/edit", false, true],
		["/events/id", false, false],
		["/profile", false, false],
	] as const) {
		const global = isSidebarLinkActive("/events", path, managementView);
		const management = isSidebarLinkActive(
			"/events?view=manage",
			path,
			managementView,
		);
		expect(global && management).toBe(false);
		expect(management).toBe(manages);
	}
	expect(isSidebarLinkActive("/admin/users", "/admin/users/new", false)).toBe(
		true,
	);
	expect(isSidebarLinkActive("/scan", "/attendance/history", false)).toBe(
		false,
	);
});

test("period settings and accounts highlight independently", () => {
	expect(isSidebarLinkActive("/admin/periods", "/admin/periods", false)).toBe(
		true,
	);
	expect(isSidebarLinkActive("/admin/users", "/admin/periods", false)).toBe(
		false,
	);
	expect(isSidebarLinkActive("/admin/periods", "/admin/users", false)).toBe(
		false,
	);
	expect(isSidebarLinkActive("/penilaian", "/penilaian/isi", false)).toBe(
		false,
	);
	expect(isSidebarLinkActive("/penilaian/isi", "/penilaian/isi", false)).toBe(
		true,
	);
});

test("Apps reuses sidebar capabilities and excludes primary destinations, disabled items, and QR", () => {
	const participant = getAppItems({
		isSr: true,
		departmentCode: "RND",
		canManageEvents: false,
		canAccessPenilaianWorkspace: false,
		isSuperadmin: false,
	});
	expect(participant.map((item) => item.href)).toEqual([
		"/events",
		"/attendance/history",
		"/penilaian",
		"/violations",
		"/kebersihan-kamar",
	]);
	const hcoMember = getAppItems({
		isSr: true,
		departmentCode: "HCO",
		canManageEvents: false,
		canAccessPenilaianWorkspace: true,
		isSuperadmin: false,
	});
	expect(hcoMember.map((item) => item.href)).toContain("/penilaian");
	const admin = getAppItems({
		isSr: false,
		canManageEvents: false,
		canAccessPenilaianWorkspace: true,
		isSuperadmin: true,
	});
	expect(admin.map((item) => item.href)).toEqual([
		"/violations",
		"/kebersihan-kamar/periode",
		"/dt",
		"/penilaian",
		"/admin/users",
		"/admin/periods",
		"/cms",
	]);
	const empty = getAppItems({
		isSr: false,
		canManageEvents: false,
		isSuperadmin: false,
	});
	expect(empty).toEqual([]);
	for (const items of [participant, hcoMember, admin]) {
		expect(
			items.some((item) =>
				["/dashboard", "/broadcasts", "/profile", "/scan"].includes(item.href),
			),
		).toBe(false);
		expect(items.some((item) => item.disabled)).toBe(false);
	}
	expect(
		getUpcomingAppItems({
			isSr: true,
			departmentCode: "HCO",
			canManageEvents: true,
			canAccessPenilaianWorkspace: true,
			isSuperadmin: false,
		}).map((item) => item.href),
	).toEqual(["#pendaftaran-event", ...UPCOMING_SR_HREFS]);
	expect(
		getUpcomingAppItems({
			isSr: true,
			departmentCode: "MEDIA",
			canManageEvents: false,
			isSuperadmin: false,
		}).map((item) => item.href),
	).toEqual(["#pendaftaran-event", ...UPCOMING_SR_HREFS]);
});

test("CMS Website link mirrors backend canManageCms, shown once for MEDIA superadmin", () => {
	const hrefs = (input: Parameters<typeof getSidebarGroups>[0]) =>
		getSidebarGroups(input)
			.flatMap<NavigationItem>((group) => group.items)
			.map((item) => item.href)
			.filter((href) => href.includes("cms"));
	const base = { isSr: true, departmentCode: "MEDIA", canManageEvents: false };
	expect(hrefs({ ...base, canManageCms: true, isSuperadmin: false })).toEqual([
		"/cms",
	]);
	expect(hrefs({ ...base, canManageCms: false, isSuperadmin: false })).toEqual(
		[],
	);
	expect(hrefs({ ...base, canManageCms: true, isSuperadmin: true })).toEqual([
		"/cms",
	]);
	expect(
		hrefs({
			...base,
			departmentCode: "HCO",
			canManageCms: false,
			isSuperadmin: false,
		}),
	).toEqual([]);
	expect(isSidebarLinkActive("/cms", "/cms/new", false)).toBe(true);
});

test("primary destinations include Inbox history and personal attendance under Profil", () => {
	expect(getPrimaryDestination("/dashboard")).toBe("/dashboard");
	expect(getPrimaryDestination("/broadcasts/history")).toBe("/broadcasts");
	expect(getPrimaryDestination("/attendance/history")).toBe("/profile");
	for (const route of [
		"/events/item",
		"/events/points",
		"/admin/users/new",
		"/scan",
	])
		expect(getPrimaryDestination(route)).toBeNull();
});

test("Aspirasi Anonim stays disabled in UI while Kelola aspirasi mirrors capability", () => {
	const hrefs = (input: Parameters<typeof getSidebarGroups>[0]) =>
		getSidebarGroups(input)
			.flatMap<NavigationItem>((group) => group.items)
			.map((item) => item.href)
			.filter((href) => href.includes("aspirasi"));
	const base = { isSr: true, canManageEvents: false, isSuperadmin: false };
	expect(
		hrefs({ ...base, departmentCode: "MEDIA", canSubmitAspiration: true }),
	).toEqual(["#aspirasi-anonim"]);
	expect(
		hrefs({ ...base, departmentCode: "MEDIA", canSubmitAspiration: false }),
	).toEqual(["#aspirasi-anonim"]);
	expect(
		hrefs({
			...base,
			departmentCode: "HCO",
			canSubmitAspiration: true,
			canManageAspiration: true,
		}),
	).toEqual(["#aspirasi-anonim", "/aspirasi/kelola"]);
	expect(
		hrefs({
			...base,
			departmentCode: "INTI",
			isSuperadmin: true,
			canSubmitAspiration: true,
			canManageAspiration: true,
		}),
	).toEqual(["#aspirasi-anonim", "/aspirasi/kelola"]);
	expect(
		hrefs({
			isSr: false,
			isDt: true,
			canManageEvents: false,
			isSuperadmin: false,
			canSubmitAspiration: true,
		}),
	).toEqual(["#aspirasi-anonim"]);
	expect(isSidebarLinkActive("/aspirasi", "/aspirasi/kelola", false)).toBe(
		false,
	);
	expect(
		isSidebarLinkActive("/aspirasi/kelola", "/aspirasi/kelola/x", false),
	).toBe(true);
});

test("Berita Acara Harian stays disabled in UI while prefix route remains active", () => {
	const hrefs = (input: Parameters<typeof getSidebarGroups>[0]) =>
		getSidebarGroups(input)
			.flatMap<NavigationItem>((group) => group.items)
			.map((item) => item.href)
			.filter((href) => href.includes("berita-acara"));
	const base = { isSr: true, canManageEvents: false, isSuperadmin: false };
	expect(hrefs({ ...base, canAccessDailyLog: true })).toEqual([
		"#berita-acara-harian",
	]);
	expect(hrefs({ ...base, canAccessDailyLog: false })).toEqual([
		"#berita-acara-harian",
	]);
	expect(
		hrefs({
			isSr: false,
			isDt: true,
			canManageEvents: false,
			isSuperadmin: false,
		}),
	).toEqual(["#berita-acara-harian"]);
	expect(isSidebarLinkActive("/berita-acara", "/berita-acara/abc", false)).toBe(
		true,
	);
});

test("Event registration items stay disabled in UI while URL prefixes remain active", () => {
	const kadepItems = getSidebarGroups({
		isSr: true,
		departmentCode: "RND",
		canManageEvents: false,
		canManageRegistration: true,
		isSuperadmin: false,
	}).flatMap<NavigationItem>((group) => group.items);
	expect(
		kadepItems.some(
			(item) => item.href === "#kelola-pendaftaran" && item.disabled === true,
		),
	).toBe(true);
	expect(
		kadepItems.some(
			(item) => item.href === "#pendaftaran-event" && item.disabled === true,
		),
	).toBe(true);
	expect(
		isSidebarLinkActive(
			"/events?view=registration",
			"/events",
			false,
			false,
			"manage",
		),
	).toBe(true);
	expect(
		isSidebarLinkActive("/events", "/events", false, false, "manage"),
	).toBe(false);
	expect(
		isSidebarLinkActive(
			"/events?view=registration-history",
			"/events",
			false,
			false,
			"history",
		),
	).toBe(true);
	expect(
		isSidebarLinkActive("/events", "/events", false, false, "history"),
	).toBe(false);
	expect(isSidebarLinkActive("/violations", "/violations/new", false)).toBe(
		true,
	);
	expect(isSidebarLinkActive("/violations", "/pelanggaran", false)).toBe(true);
});

test("mobile Apps launcher assigns distinct tones across all active SR/DT modules", () => {
	const { readFileSync } = require("node:fs");
	const navSource = readFileSync(
		new URL("../components/app-navigation.tsx", import.meta.url),
		"utf8",
	);
	const cssSource = readFileSync(
		new URL("../styles/native.css", import.meta.url),
		"utf8",
	);
	const srItems = getAppItems({
		isSr: true,
		departmentCode: "ADAPTIF",
		canManageEvents: false,
		canManageDt: true,
		canAccessDailyLog: true,
		canSubmitAspiration: true,
		isSuperadmin: false,
	});
	const tones = srItems.map((item) => {
		const match = navSource.match(new RegExp(`\\b${item.icon}:\\s*"([^"]+)"`));
		return match?.[1];
	});
	expect(tones.every(Boolean)).toBe(true);
	expect(new Set(tones).size).toBe(srItems.length);
	for (const tone of ["indigo", "orange", "emerald"]) {
		expect(cssSource).toContain(`.n-app-icon[data-tone="${tone}"]`);
		expect(cssSource).toContain(`:root.dark .n-app-icon[data-tone="${tone}"]`);
	}
});
