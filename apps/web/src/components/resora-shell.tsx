"use client";

import { CalendarBlank } from "@phosphor-icons/react";
import type { BroadcastChannel } from "@resora/api/modules/broadcast/broadcast.contracts";
import { Avatar } from "@resora/ui/components/avatar";
import { AppShell } from "@resora/ui/shell/app-shell";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import * as React from "react";
import { AccountSheet } from "@/components/account-sheet";
import { AnnouncementsSheet } from "@/components/announcements-sheet";
import { NavIcon } from "@/components/nav-icon";
import { useAccess } from "@/components/providers";
import { QuickMenuSheet } from "@/components/quick-menu-sheet";
import { Tur } from "@/components/tur";
import { aturAngkaIkon } from "@/lib/angka-ikon";
import { kunciHalaman, perute, useRouter } from "@/lib/navigasi";
import {
	findScreenByPath,
	getBottomNavTabs,
	getQuickMenuCandidates,
	getRailItems,
	hasPermission,
	resolveCustomQuickActions,
} from "@/lib/rbac";
import { useTandaBaca } from "@/lib/tanda-baca";
import { trpc } from "@/utils/trpc";

export type TrailItem = { label: string; href?: string };

export const OPEN_ANNOUNCEMENTS_EVENT = "resora:open-announcements";

/** jenis: "INBOX" atau "SISTEM" (Pengumuman). */
export function openAnnouncementsSheet(jenis = "INBOX") {
	window.dispatchEvent(
		new CustomEvent(OPEN_ANNOUNCEMENTS_EVENT, { detail: jenis }),
	);
}

function useIndonesianClock() {
	const [now, setNow] = React.useState<Date | null>(null);
	React.useEffect(() => {
		setNow(new Date());
		const id = window.setInterval(() => setNow(new Date()), 30_000);
		return () => window.clearInterval(id);
	}, []);
	if (!now) return null;
	const dateLabel = now.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
	const timeLabel = `${now
		.toLocaleTimeString("id-ID", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
		})
		.replace(":", ".")} WIB`;
	return { dateLabel, timeLabel };
}

/**
 * Breadcrumb = jalur manual menuju halaman ini.
 * Awal dari SCREEN_MATRIX (induk statis); bila URL lebih dalam dari layar induk
 * (mis. /kegiatan/[id], /kegiatan/[id]/izin), induk jadi tautan lalu ditambah
 * `trail` dari halaman, atau judul halaman bila tidak ada.
 */
function resolveBreadcrumbs(
	pathname: string,
	screen: ReturnType<typeof findScreenByPath>,
	pageTitle: string,
	trail?: readonly TrailItem[],
): TrailItem[] {
	if (!screen) return [{ label: pageTitle }];
	const normalized = pathname.replace(/\/+$/, "") || "/";
	const deeper = normalized !== screen.path;
	if (!deeper && !trail) return [...screen.breadcrumbs];
	const base = screen.breadcrumbs.map((crumb, index) =>
		index === screen.breadcrumbs.length - 1 && !crumb.href
			? { ...crumb, href: screen.path }
			: crumb,
	);
	return [...base, ...(trail ?? [{ label: pageTitle }])];
}

export function ResoraShell({
	title,
	trail,
	hideBottomNav = false,
	children,
}: {
	title?: string;
	/** Remah tambahan setelah layar induk, untuk halaman turunan. */
	trail?: readonly TrailItem[];
	/** Sembunyikan bottom nav HP di layar tugas/form Lapis 3. */
	hideBottomNav?: boolean;
	children: React.ReactNode;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const { access } = useAccess();
	const clock = useIndonesianClock();
	const [accountSheetOpen, setAccountSheetOpen] = React.useState(false);
	const [kabar, setKabar] = React.useState<{
		jenis: BroadcastChannel;
		buka: boolean;
	}>({ jenis: "INBOX", buka: false });
	const [quickMenuSheetOpen, setQuickMenuSheetOpen] = React.useState(false);
	const [customQuickIds, setCustomQuickIds] = React.useState<string[] | null>(
		null,
	);
	// Lets pages (e.g. Beranda) open the announcements sheet without prop drilling.
	React.useEffect(() => {
		const open = (event: Event) =>
			setKabar({
				jenis: (event as CustomEvent<BroadcastChannel>).detail,
				buka: true,
			});
		window.addEventListener(OPEN_ANNOUNCEMENTS_EVENT, open);
		return () => window.removeEventListener(OPEN_ANNOUNCEMENTS_EVENT, open);
	}, []);
	const storageKey = `resora-quick-menu:${access.session?.userId ?? "anon"}`;
	const tandaBaca = useTandaBaca(access.session?.userId);
	React.useEffect(() => {
		try {
			const raw = window.localStorage.getItem(storageKey);
			if (!raw) {
				setCustomQuickIds(null);
				return;
			}
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed) && parsed.every((v) => typeof v === "string")) {
				setCustomQuickIds(parsed);
			}
		} catch {
			setCustomQuickIds(null);
		}
	}, [storageKey]);
	const screen = findScreenByPath(pathname);
	const pageTitle = title ?? screen?.title ?? "RESORA";
	const breadcrumbs = resolveBreadcrumbs(
		pathname,
		screen,
		pageTitle,
		trail,
	).map((crumb) =>
		crumb.href === "/beranda" && access.homePath !== "/beranda"
			? { ...crumb, label: "Ringkasan", href: access.homePath }
			: crumb,
	);
	const firstName = (access.shortName || "Pengguna").split(" ")[0];
	// Di HP, halaman turunan memakai tombol kembali ke induk terdekat.
	const parentCrumb =
		breadcrumbs.length > 2
			? [...breadcrumbs.slice(0, -1)].reverse().find((crumb) => crumb.href)
			: undefined;
	const alamatInduk = parentCrumb?.href;
	const canReadBroadcast = hasPermission(access, "broadcast.read");
	const isHome = pathname === "/beranda" || pathname === "/ditmawa";
	const pilihKabar = (jenis: BroadcastChannel, enabled: boolean) => ({
		...trpc.broadcast.list.queryOptions({
			jenis,
			view: "ACTIVE",
			limit: 20,
			offset: 0,
		}),
		enabled: access.authenticated && enabled,
		staleTime: 60_000,
		retry: false,
	});
	const inboxQuery = useQuery(pilihKabar("INBOX", canReadBroadcast));
	const pengumumanQuery = useQuery(pilihKabar("SISTEM", true));
	const belumDibaca = (query: {
		data?: { items: readonly { id: string }[] };
	}) =>
		(query.data?.items ?? []).filter((item) => !tandaBaca.dibaca.has(item.id))
			.length;
	// Menunggu daftarnya termuat: angka lama tidak boleh terhapus hanya karena belum ada jawaban.
	const angkaIkon =
		pengumumanQuery.data && (inboxQuery.data || !canReadBroadcast)
			? belumDibaca(inboxQuery) + belumDibaca(pengumumanQuery)
			: null;
	React.useEffect(() => {
		if (angkaIkon !== null) aturAngkaIkon(angkaIkon);
	}, [angkaIkon]);
	const bottomTabs = getBottomNavTabs(access).map((tab) => ({
		id: tab.id,
		label: tab.label,
		icon: <NavIcon name={tab.icon} size={24} />,
		badge: tab.id === "/inbox" ? belumDibaca(inboxQuery) : 0,
	}));
	const quickCandidates = React.useMemo(
		() => getQuickMenuCandidates(access),
		[access],
	);
	const activeQuickList = React.useMemo(
		() => resolveCustomQuickActions(access, customQuickIds),
		[access, customQuickIds],
	);
	const selectedQuickIds = React.useMemo(
		() => activeQuickList.map((item) => item.id),
		[activeQuickList],
	);
	function persistQuickIds(nextIds: string[] | null) {
		setCustomQuickIds(nextIds);
		try {
			if (!nextIds) {
				window.localStorage.removeItem(storageKey);
			} else {
				window.localStorage.setItem(storageKey, JSON.stringify(nextIds));
			}
		} catch {
			// ignore storage quota errors
		}
	}
	function handleToggleQuickId(id: string) {
		const candidate = quickCandidates.find((c) => c.id === id);
		if (!candidate || candidate.locked) return;
		const exists = selectedQuickIds.includes(id);
		if (exists) {
			const next = selectedQuickIds.filter((x) => x !== id);
			persistQuickIds(next.length > 0 ? next : null);
		} else if (selectedQuickIds.length < 4) {
			persistQuickIds([...selectedQuickIds, id]);
		}
	}
	const quickActions = activeQuickList.map((action) => ({
		id: action.id,
		label: action.label,
		icon: <NavIcon name={action.icon} size={22} />,
		isCurrent: pathname === action.href,
		onSelect: () => router.push(action.href),
	}));
	const railItems = getRailItems(access).map((item) => ({
		id: item.id,
		label: item.label,
		href: item.href,
		icon: <NavIcon name={item.icon} size={26} />,
		activeIcon: <NavIcon name={item.icon} size={26} terang />,
		children: item.children?.map((child) => ({
			id: child.id,
			label: child.label,
			href: child.href,
			icon: <NavIcon name={child.icon} size={22} />,
			activeIcon: <NavIcon name={child.icon} size={22} terang />,
		})),
	}));
	// Halaman tanpa tab sendiri (Pengumuman, Kelola, …) tidak menandai tab mana pun;
	// tombol menu yang ditandai karena dari sanalah halaman itu dibuka.
	const bagian = useSearchParams().get("bagian");
	const alamatTab =
		pathname === "/ditmawa" && bagian
			? `${pathname}?bagian=${bagian}`
			: pathname;
	const activeTabId =
		bottomTabs.find(
			(tab) => alamatTab === tab.id || pathname.startsWith(`${tab.id}/`),
		)?.id ?? (pathname === "/ditmawa" ? pathname : "");
	// Siapkan rute navigasi utama lebih awal agar pindah tab terasa instan
	// (di dev juga memicu kompilasi rute sebelum diketuk).
	const prefetchKey = [
		...bottomTabs.map((tab) => tab.id),
		...railItems.map((item) => item.href ?? item.id),
		"/saya",
	].join("|");
	React.useEffect(() => {
		const id = window.setTimeout(() => {
			for (const href of new Set(prefetchKey.split("|"))) {
				if (href.startsWith("/")) router.prefetch(href);
			}
		}, 600);
		return () => window.clearTimeout(id);
	}, [prefetchKey, router]);
	return (
		<>
			<AppShell
				framed={false}
				hideBottomNav={hideBottomNav}
				pageKey={kunciHalaman(pathname)}
				topBar={{
					title: pageTitle,
					compact: !isHome,

					logoSlot: (
						<button
							type="button"
							aria-label="Ke Beranda"
							onClick={() => router.push(access.homePath)}
							className="inline-flex size-11 min-h-11 min-w-11 cursor-pointer items-center justify-center overflow-hidden rounded-rs-md border border-[var(--rs-glass-edge)] bg-[var(--rs-surface)] p-1.5 shadow-[var(--rs-shadow-logo)] transition-transform duration-[var(--rs-dur-press)] active:scale-[0.95]"
						>
							<img
								src="/assets/Logo-Teldorm.webp"
								alt="RESORA"
								className="size-full object-contain"
							/>
						</button>
					),
					onBack: alamatInduk ? () => perute.kembaliKe(alamatInduk) : undefined,
					backLabel: parentCrumb
						? `Kembali ke ${parentCrumb.label}`
						: undefined,
					breadcrumbs: breadcrumbs.map(({ label, href }) => ({
						label,
						onClick: href ? () => router.push(href) : undefined,
					})),
					breadcrumbSuffix:
						isHome && clock ? (
							<>
								<CalendarBlank size={14} weight="bold" aria-hidden="true" />
								<span>{clock.dateLabel}</span>
								<span className="rs-tabular">{clock.timeLabel}</span>
							</>
						) : undefined,
					contextSlot: (
						<div className="rs-glass rs-text-crumb inline-flex h-11 items-center gap-2.5 rounded-rs-full px-4">
							<strong className="text-[var(--rs-ink)]">Tel-U Dormitory</strong>
							<span className="h-3.5 w-px bg-[var(--rs-line-strong)]" />
							<span className="rs-tabular text-[var(--rs-ink-muted)]">
								2026/2027
							</span>
						</div>
					),
					kabar: [
						...(canReadBroadcast
							? [
									{
										jenis: "INBOX",
										label: "Inbox",
										testId: "topbar-inbox-btn",
										icon: <NavIcon name="inbox" size={22} />,
										jumlah: belumDibaca(inboxQuery),
									},
								]
							: []),
						{
							jenis: "SISTEM",
							label: "Pengumuman",
							testId: "topbar-announcement-btn",
							icon: <NavIcon name="announcement" size={22} />,
							jumlah: belumDibaca(pengumumanQuery),
						},
					],
					onKabar: openAnnouncementsSheet,
					accountSlot: (
						<button
							type="button"
							data-testid="topbar-account-pill"
							aria-haspopup="dialog"
							aria-expanded={accountSheetOpen}
							onClick={() => setAccountSheetOpen(true)}
							className="k-pil-akun rs-glass inline-flex h-11 min-h-11 cursor-pointer items-center gap-2.5 rounded-rs-full pr-3.5 pl-1.5 text-left text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint-2)] active:scale-[0.96]"
						>
							<span className="sr-only">{"Akun saya "}</span>
							<Avatar name={access.displayName} size="sm" />
							<span className="k-pil-akun-nama flex min-w-0 flex-col">
								<span className="rs-text-action max-w-28 truncate text-[var(--rs-ink)] sm:hidden">
									{firstName}
								</span>
								<span className="rs-text-action hidden max-w-44 truncate text-[var(--rs-ink)] sm:block">
									{access.shortName}
								</span>
								<span className="rs-text-caption -mt-1 max-w-28 truncate text-[var(--rs-brand-ink)] sm:max-w-44">
									{access.accountBadge}
								</span>
							</span>
						</button>
					),
				}}
				rail={{
					logo: (
						<button
							type="button"
							aria-label="Ke Beranda"
							onClick={() => router.push(access.homePath)}
							className="inline-flex size-12 cursor-pointer items-center justify-center overflow-hidden rounded-rs-md border border-[var(--rs-line)] bg-[var(--rs-surface)] p-1.5 shadow-[var(--rs-shadow-logo)] transition-transform duration-[var(--rs-dur-press)] active:scale-[0.96]"
						>
							<img
								src="/assets/Logo-Teldorm.webp"
								alt="RESORA"
								className="size-full object-contain"
							/>
						</button>
					),
					items: railItems,
					bottomItem: {
						id: "/saya",
						label: "Profil",
						icon: <NavIcon name="user" size={26} />,
						activeIcon: <NavIcon name="user" size={26} terang />,
					},
					activeId: pathname,
					onSelect: (id) => router.push(id),
				}}
				bottomNav={{
					tabs: bottomTabs,
					activeTabId,
					// Tab aktif diketuk dari halaman turunannya: kembali ke halaman induk.
					currentTabId: alamatTab,
					onTabSelect: (id) => router.push(id),
					quickActions,
					menuAktif:
						!activeTabId &&
						pathname !== "/saya" &&
						hasPermission(access, "hub.layanan"),
					semuaLayanan: hasPermission(access, "hub.layanan")
						? {
								icon: <NavIcon name="services" size={22} />,
								isCurrent: pathname === "/layanan",
								onSelect: () => router.push("/layanan"),
							}
						: undefined,
					onManageQuickMenu:
						quickCandidates.length > 0
							? () => setQuickMenuSheetOpen(true)
							: undefined,
				}}
			>
				{children}
			</AppShell>
			<Tur access={access} jalur={pathname} />
			<AccountSheet
				open={accountSheetOpen}
				onOpenChange={setAccountSheetOpen}
			/>
			<AnnouncementsSheet
				key={kabar.jenis}
				jenis={kabar.jenis}
				open={kabar.buka}
				onOpenChange={(buka) => setKabar((lama) => ({ ...lama, buka }))}
				dismissedIds={tandaBaca.dibaca}
				onDismiss={(id) => tandaBaca.tandai([id])}
				onDismissAll={tandaBaca.tandai}
				onRestoreAll={tandaBaca.ulang}
			/>
			{quickCandidates.length > 0 && (
				<QuickMenuSheet
					open={quickMenuSheetOpen}
					onOpenChange={setQuickMenuSheetOpen}
					candidates={quickCandidates}
					selectedIds={selectedQuickIds}
					onToggle={handleToggleQuickId}
					onReset={() => persistQuickIds(null)}
				/>
			)}
		</>
	);
}
