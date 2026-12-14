// Presentational links only. Protected pages and Express enforce access.
export const MAIN_NAVIGATION = [
	{ title: "Beranda", href: "/dashboard", icon: "dashboard" },
	{ title: "Inbox", href: "/broadcasts", icon: "inbox" },
	{ title: "Profil", href: "/profile", icon: "profile" },
	{ title: "Event internal", href: "/events", icon: "events" },
	{ title: "Scan QR", href: "/scan", icon: "scan" },
	{ title: "Riwayat kehadiran", href: "/attendance/history", icon: "history" },
] as const;

export const HCO_NAVIGATION = [
	{ title: "Kelola event", href: "/events?view=manage", icon: "manage" },
] as const;

export const ADMIN_NAVIGATION = [
	{
		title: "Kelola akun",
		href: "/admin/users",
		icon: "accounts",
		children: [
			{ title: "Akun SR", href: "/admin/users" },
			{ title: "Akun Ditmawa", href: "/admin/users/ditmawa" },
		],
	},
	{ title: "Periode menjabat", href: "/admin/periods", icon: "periods" },
] as const;

export type SidebarNavHref =
	| "/dashboard"
	| "/broadcasts"
	| "/profile"
	| "/events"
	| "/scan"
	| "/attendance/history"
	| "/kebersihan-kamar"
	| "/kebersihan-kamar/periode"
	| "/events?view=manage"
	| "/committees"
	| "/penilaian"
	| "/penilaian/isi"
	| "/pelanggaran"
	| "/violations"
	| "/events?view=registration"
	| "/events?view=registration-history"
	| "/dt"
	| "/cms"
	| "/aspirasi"
	| "/aspirasi/kelola"
	| "/berita-acara"
	| "/admin/users"
	| "/admin/periods"
	| DitmawaHref;

/** Ditmawa oversight pages (read-only, aggregate). */
export const DITMAWA_PAGES = {
	organisasi: "/ditmawa/organisasi",
	kegiatan: "/ditmawa/kegiatan",
	kehadiran: "/ditmawa/kehadiran",
	kinerja: "/ditmawa/kinerja",
	pelanggaran: "/ditmawa/pelanggaran",
	kebersihan: "/ditmawa/kebersihan",
	"berita-acara": "/ditmawa/berita-acara",
} as const;
export type DitmawaPage = keyof typeof DITMAWA_PAGES;
export type DitmawaHref = (typeof DITMAWA_PAGES)[DitmawaPage];

export type SidebarNavIcon =
	| "dashboard"
	| "inbox"
	| "profile"
	| "dt"
	| "events"
	| "scan"
	| "history"
	| "manage"
	| "accounts"
	| "committees"
	| "periods"
	| "points"
	| "violations"
	| "cleanliness"
	| "facilities"
	| "achievements"
	| "registration"
	| "peerReview"
	| "dailyLog"
	| "aspiration"
	| "projects"
	| "mabaSurvey"
	| "cms";

export type SidebarNavItem =
	| {
			title: string;
			href: SidebarNavHref;
			icon: SidebarNavIcon;
			disabled?: false;
			badge?: undefined;
			/** Desktop sub-navigation shown under the item while it is active. */
			children?: Array<{ title: string; href: string }>;
	  }
	| {
			title: string;
			href: `#${string}`;
			icon: SidebarNavIcon;
			disabled: true;
			badge: string;
	  };

export function getSidebarGroups({
	isSr,
	isDt = false,
	isDitmawa = false,
	departmentCode = null,
	canManageEvents,
	canManageRegistration = false,
	canManageCommittee = false,
	canReadAttendancePoints = false,
	canAccessPenilaianWorkspace = false,
	canManageDt = false,
	canManageCms = false,
	canSubmitAspiration = false,
	canManageAspiration = false,
	canAccessDailyLog = false,
	isSuperadmin,
}: {
	isSr: boolean;
	isDt?: boolean;
	isDitmawa?: boolean;
	departmentCode?: string | null;
	canManageEvents: boolean;
	canManageRegistration?: boolean;
	canManageCommittee?: boolean;
	canReadAttendancePoints?: boolean;
	canAccessPenilaianWorkspace?: boolean;
	canManageDt?: boolean;
	canManageCms?: boolean;
	canSubmitAspiration?: boolean;
	canManageAspiration?: boolean;
	canAccessDailyLog?: boolean;
	isSuperadmin: boolean;
}) {
	void canReadAttendancePoints;
	// Ditmawa is an external read-only reviewer: oversight pages grouped by
	// category; upcoming features sit in the category they will belong to.
	if (isDitmawa)
		return [
			{
				id: "ditmawa-umum",
				title: "Umum",
				items: [
					{ title: "Beranda", href: "/dashboard", icon: "dashboard" },
				] satisfies SidebarNavItem[],
			},
			{
				id: "ditmawa-organisasi",
				title: "Organisasi SR",
				items: [
					{
						title: "Struktur organisasi",
						href: DITMAWA_PAGES.organisasi,
						icon: "accounts",
					},
					{
						title: "Kegiatan SR",
						href: DITMAWA_PAGES.kegiatan,
						icon: "events",
					},
					{
						title: "Kehadiran & poin",
						href: DITMAWA_PAGES.kehadiran,
						icon: "points",
					},
					{
						title: "Kinerja SR",
						href: DITMAWA_PAGES.kinerja,
						icon: "achievements",
					},
					{
						title: "Timeline kegiatan",
						href: "#ditmawa-timeline",
						icon: "periods",
						disabled: true,
						badge: "Segera",
					},
					{
						title: "Evaluasi eksternal",
						href: "#ditmawa-evaluasi",
						icon: "peerReview",
						disabled: true,
						badge: "Segera",
					},
				] satisfies SidebarNavItem[],
			},
			{
				id: "ditmawa-kemahasiswaan",
				title: "Kemahasiswaan & Asrama",
				items: [
					{
						title: "Pelanggaran MABA",
						href: DITMAWA_PAGES.pelanggaran,
						icon: "violations",
					},
					{
						title: "Kebersihan kamar",
						href: DITMAWA_PAGES.kebersihan,
						icon: "cleanliness",
					},
					{
						title: "Berita acara harian",
						href: DITMAWA_PAGES["berita-acara"],
						icon: "dailyLog",
					},
					{
						title: "Isu sosial MABA",
						href: "#ditmawa-isu-sosial",
						icon: "aspiration",
						disabled: true,
						badge: "Segera",
					},
				] satisfies SidebarNavItem[],
			},
		];
	const showAdaptifGroup = canManageDt || isSuperadmin;
	// Backend canManageCms is the authority; the link only mirrors it.
	const cmsItem: SidebarNavItem = {
		title: "CMS Website",
		href: "/cms",
		icon: "cms",
		children: [
			{ title: "Artikel & Prestasi", href: "/cms" },
			{ title: "Kegiatan", href: "/cms/events" },
			{ title: "Galeri Media", href: "/cms/gallery" },
			{ title: "Tur Foto", href: "/cms/photo-tour" },
			{ title: "Informasi", href: "/cms/pages" },
			{ title: "Gedung", href: "/cms/buildings" },
			{ title: "Senior Resident", href: "/cms/senior-residents" },
		],
	};
	const showCmsInMedia = departmentCode === "MEDIA" && canManageCms;
	// Backend canSubmitAspiration/canManageAspiration are the authority (PX-02).
	const aspirationItem: SidebarNavItem = {
		title: "Aspirasi Anonim",
		href: "/aspirasi",
		icon: "aspiration",
	};
	const aspirationPlaceholder: SidebarNavItem = {
		title: "Aspirasi Anonim",
		href: "#aspirasi-anonim",
		icon: "aspiration",
		disabled: true,
		badge: "Segera hadir",
	};
	const aspirationManageItem: SidebarNavItem = {
		title: "Kelola aspirasi",
		href: "/aspirasi/kelola",
		icon: "aspiration",
	};
	const showAspirationInHco = departmentCode === "HCO" && canManageAspiration;
	// Backend canAccessDailyLog is the authority (PX-03); DT stays "Segera hadir".
	const dailyLogItem: SidebarNavItem = {
		title: "Berita Acara Harian",
		href: "/berita-acara",
		icon: "dailyLog",
	};
	const dailyLogPlaceholder: SidebarNavItem = {
		title: "Berita Acara Harian",
		href: "#berita-acara-harian",
		icon: "dailyLog",
		disabled: true,
		badge: "Segera hadir",
	};
	const hasDepartmentAccess =
		canManageEvents ||
		canManageRegistration ||
		canManageCommittee ||
		canAccessPenilaianWorkspace ||
		showAspirationInHco;
	const departmentTitle =
		departmentCode && departmentCode !== "ADAPTIF"
			? `Departemen · ${departmentCode}`
			: "Departemen · HCO";
	const srItems: SidebarNavItem[] = [
		...(isSr
			? ([
					{ title: "Event internal", href: "/events", icon: "events" },
					{ title: "Scan QR", href: "/scan", icon: "scan" },
					{
						title: "Riwayat kehadiran",
						href: "/attendance/history",
						icon: "history",
					},
					// Every active SR has evaluation tasks and their own recap; the
					// management entry lives under the department group.
					canAccessPenilaianWorkspace
						? {
								title: "Isi Formulir Penilaian",
								href: "/penilaian/isi",
								icon: "peerReview",
							}
						: {
								title: "Penilaian Saya",
								href: "/penilaian",
								icon: "peerReview",
							},
				] as SidebarNavItem[])
			: []),
		...(isSr || isSuperadmin
			? ([
					{
						title: "Pelanggaran",
						href: "/violations",
						icon: "violations",
						children: [
							{ title: "Laporan aktif", href: "/violations" },
							{ title: "Riwayat hapus", href: "/violations/history" },
							{ title: "Dashboard rekap", href: "/violations/dashboard" },
						],
					},
				] as SidebarNavItem[])
			: []),
		...(isSr
			? ([
					{
						title: "Kebersihan Kamar",
						href: "/kebersihan-kamar",
						icon: "cleanliness",
					},
					{
						title: "Pendaftaran Event",
						href: "#pendaftaran-event",
						icon: "registration",
						disabled: true,
						badge: "Segera hadir",
					},
				] as SidebarNavItem[])
			: isSuperadmin
				? ([
						{
							title: "Kebersihan Kamar",
							href: "/kebersihan-kamar/periode",
							icon: "cleanliness",
						},
					] as SidebarNavItem[])
				: []),
		...(isSr || isSuperadmin
			? ([
					{
						title: "Keluhan Fasilitas",
						href: "#keluhan-fasilitas",
						icon: "facilities",
						disabled: true,
						badge: "Segera hadir",
					},
					{
						title: "Manajemen Prestasi",
						href: "#manajemen-prestasi",
						icon: "achievements",
						disabled: true,
						badge: "Segera hadir",
					},
					dailyLogPlaceholder,
					aspirationPlaceholder,
					{
						title: "Proyek Event",
						href: "#proyek-event",
						icon: "projects",
						disabled: true,
						badge: "Segera hadir",
					},
				] as SidebarNavItem[])
			: []),
	];
	const dtPersonalItems: SidebarNavItem[] = isDt
		? [
				{ title: "Portal DT", href: "/dt", icon: "dt" },
				{ title: "Kegiatan", href: "/events", icon: "events" },
				{ title: "Scan QR", href: "/scan", icon: "scan" },
				{
					title: "Riwayat kehadiran",
					href: "/attendance/history",
					icon: "history",
				},
				{
					title: "Pendaftaran Event",
					href: "#pendaftaran-event",
					icon: "registration",
					disabled: true,
					badge: "Segera hadir",
				},
				{
					title: "Berita Acara Harian",
					href: "#berita-acara-harian",
					icon: "dailyLog",
					disabled: true,
					badge: "Segera hadir",
				},
				aspirationPlaceholder,
			]
		: [];

	return [
		{
			id: "global",
			title: "Umum",
			items: [
				{ title: "Beranda", href: "/dashboard", icon: "dashboard" },
				...(isDt
					? []
					: ([
							{ title: "Inbox", href: "/broadcasts", icon: "inbox" },
						] as SidebarNavItem[])),
			] satisfies SidebarNavItem[],
		},
		...(dtPersonalItems.length > 0
			? [
					{
						id: "dt",
						title: "Dorm Team",
						items: dtPersonalItems,
					},
				]
			: []),
		...(srItems.length > 0
			? [
					{
						id: "sr",
						title: "Senior Resident",
						items: srItems,
					},
				]
			: []),
		...(showAdaptifGroup
			? [
					{
						id: "adaptif",
						title: "Departemen · ADAPTIF",
						items: [
							{ title: "Kelola DT", href: "/dt", icon: "dt" },
						] satisfies SidebarNavItem[],
					},
				]
			: []),
		...(hasDepartmentAccess
			? [
					{
						id: "hco",
						title: departmentTitle,
						items: [
							...(canAccessPenilaianWorkspace
								? ([
										{
											title: "Penilaian SR",
											href: "/penilaian",
											icon: "points",
										},
									] as SidebarNavItem[])
								: []),
							...(canManageEvents
								? ([
										{
											...HCO_NAVIGATION[0],
											children: [
												{ title: "Daftar event", href: "/events?view=manage" },
												{ title: "Buat event", href: "/events/new" },
												...(canReadAttendancePoints || isSuperadmin
													? [
															{
																title: "Rekap poin kehadiran",
																href: "/events/points",
															},
														]
													: []),
											],
										},
									] as SidebarNavItem[])
								: []),
							...(canManageRegistration
								? ([
										{
											title: "Kelola pendaftaran",
											href: "#kelola-pendaftaran",
											icon: "registration",
											disabled: true,
											badge: "Segera hadir",
										},
									] as SidebarNavItem[])
								: []),
							...(canManageCommittee
								? ([
										{
											title: "Kelola kepanitiaan",
											href: "/committees",
											icon: "committees",
										},
									] as SidebarNavItem[])
								: []),
							...(showAspirationInHco ? [aspirationManageItem] : []),
						],
					},
				]
			: []),
		...(showCmsInMedia
			? [
					{
						id: "media",
						title: "Departemen · MEDIA",
						items: [cmsItem],
					},
				]
			: []),
		...(isSuperadmin
			? [
					{
						id: "administration",
						title: "Administrasi",
						items: [
							...ADMIN_NAVIGATION,
							...(showCmsInMedia ? [] : [cmsItem]),
							...(canManageAspiration && !showAspirationInHco
								? [aspirationManageItem]
								: []),
						] as SidebarNavItem[],
					},
				]
			: []),
	];
}

export type NavigationItem = SidebarNavItem;

export function getAppItems(
	capabilities: Parameters<typeof getSidebarGroups>[0],
) {
	return getSidebarGroups(capabilities)
		.flatMap<NavigationItem>((group) => group.items)
		.filter(
			(item): item is Extract<NavigationItem, { disabled?: false }> =>
				!item.disabled &&
				!["/dashboard", "/broadcasts", "/profile", "/scan"].includes(item.href),
		);
}

export function getUpcomingAppItems(
	capabilities: Parameters<typeof getSidebarGroups>[0],
) {
	const seen = new Set<string>();
	return getSidebarGroups(capabilities)
		.flatMap<NavigationItem>((group) => group.items)
		.filter((item): item is Extract<NavigationItem, { disabled: true }> => {
			if (!item.disabled || seen.has(item.href)) return false;
			seen.add(item.href);
			return true;
		});
}

export function getPrimaryDestination(pathname: string) {
	if (pathname === "/dashboard") return "/dashboard";
	if (pathname === "/broadcasts" || pathname.startsWith("/broadcasts/"))
		return "/broadcasts";
	if (
		pathname === "/profile" ||
		pathname.startsWith("/profile/") ||
		pathname === "/attendance/history"
	)
		return "/profile";
	return null;
}

export function isSidebarLinkActive(
	href: string,
	pathname: string,
	managementView: boolean,
	dtEventsView = false,
	registrationView: "manage" | "history" | null = null,
) {
	if (href === "/violations")
		return (
			pathname === "/violations" ||
			pathname.startsWith("/violations/") ||
			pathname === "/pelanggaran"
		);
	if (href === "/events?view=registration")
		return registrationView === "manage";
	if (href === "/events?view=registration-history")
		return registrationView === "history";
	const managingEvents =
		pathname.startsWith("/events") &&
		pathname !== "/events/points" &&
		registrationView === null &&
		(managementView ||
			pathname === "/events/new" ||
			pathname.endsWith("/edit"));
	if (href === "/dt") {
		return dtEventsView || pathname === "/dt" || pathname.startsWith("/dt/");
	}
	if (href === "/penilaian") return pathname === "/penilaian";
	if (href === "/aspirasi") return pathname === "/aspirasi";
	if (href === "/events?view=manage")
		return managingEvents && !dtEventsView && registrationView === null;
	if (href === "/events")
		return (
			pathname.startsWith("/events") &&
			pathname !== "/events/points" &&
			!managingEvents &&
			!dtEventsView &&
			registrationView === null
		);
	return pathname === href || pathname.startsWith(`${href}/`);
}
