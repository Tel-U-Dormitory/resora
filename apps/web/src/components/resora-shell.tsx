"use client";

import { CalendarBlank } from "@phosphor-icons/react";
import { AppShell } from "@resora/ui/shell/app-shell";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import * as React from "react";
import {
	findScreenByPath,
	getBottomNavTabs,
	getQuickMenuCandidates,
	getRailItems,
	hasPermission,
	resolveCustomQuickActions,
} from "@/lib/rbac";
import { trpc } from "@/utils/trpc";
import { AccountSheet } from "./account-sheet";
import { AnnouncementsSheet } from "./announcements-sheet";
import { NavIcon } from "./nav-icon";
import { useAccess } from "./providers";
import { QuickMenuSheet } from "./quick-menu-sheet";

export const OPEN_ANNOUNCEMENTS_EVENT = "resora:open-announcements";

export function openAnnouncementsSheet() {
	window.dispatchEvent(new Event(OPEN_ANNOUNCEMENTS_EVENT));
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

export type TrailItem = { label: string; href?: string };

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
	const [announcementsOpen, setAnnouncementsOpen] = React.useState(false);
	const [dismissedBroadcastIds, setDismissedBroadcastIds] = React.useState<
		Set<string>
	>(() => new Set());
	const [quickMenuSheetOpen, setQuickMenuSheetOpen] = React.useState(false);
	const [customQuickIds, setCustomQuickIds] = React.useState<string[] | null>(
		null,
	);

	// Lets pages (e.g. Beranda) open the announcements sheet without prop drilling.
	React.useEffect(() => {
		const open = () => setAnnouncementsOpen(true);
		window.addEventListener(OPEN_ANNOUNCEMENTS_EVENT, open);
		return () => window.removeEventListener(OPEN_ANNOUNCEMENTS_EVENT, open);
	}, []);

	const storageKey = `resora-quick-menu:${access.session?.userId ?? "anon"}`;
	const dismissedBroadcastKey = `resora-broadcast-dismissed:${access.session?.userId ?? "anon"}`;

	React.useEffect(() => {
		try {
			const raw = window.localStorage.getItem(dismissedBroadcastKey);
			if (!raw) {
				setDismissedBroadcastIds(new Set());
				return;
			}
			const parsed = JSON.parse(raw);
			if (Array.isArray(parsed) && parsed.every((v) => typeof v === "string")) {
				setDismissedBroadcastIds(new Set(parsed));
			}
		} catch {
			setDismissedBroadcastIds(new Set());
		}
	}, [dismissedBroadcastKey]);

	function persistDismissedBroadcasts(next: Set<string>) {
		setDismissedBroadcastIds(next);
		try {
			window.localStorage.setItem(
				dismissedBroadcastKey,
				JSON.stringify(Array.from(next)),
			);
		} catch {
			// ignore storage quota errors
		}
	}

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
	const firstName = (access.displayName || "Pengguna").split(" ")[0];
	// Di HP, halaman turunan memakai tombol kembali ke induk terdekat.
	const parentCrumb =
		breadcrumbs.length > 2
			? [...breadcrumbs.slice(0, -1)].reverse().find((crumb) => crumb.href)
			: undefined;

	const bottomTabs = getBottomNavTabs(access).map((tab) => ({
		id: tab.id,
		label: tab.label,
		icon: <NavIcon name={tab.icon} size={20} />,
		activeIcon: <NavIcon name={tab.icon} size={20} active />,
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
		icon: <NavIcon name={action.icon} size={20} />,
		isCurrent: pathname === action.href,
		onSelect: () => router.push(action.href as Route),
	}));

	const railItems = getRailItems(access).map((item) => ({
		id: item.id,
		label: item.label,
		href: item.href,
		icon: <NavIcon name={item.icon} size={22} />,
		activeIcon: <NavIcon name={item.icon} size={22} active />,
		children: item.children?.map((child) => ({
			id: child.id,
			label: child.label,
			href: child.href,
			icon: <NavIcon name={child.icon} size={18} />,
		})),
	}));

	// Halaman tanpa tab sendiri (Penilaian, Asrama, Kelola, …) dibuka dari Layanan,
	// jadi tab Layanan yang aktif; bukan Beranda.
	const currentTabId =
		bottomTabs.find(
			(tab) => pathname === tab.id || pathname.startsWith(`${tab.id}/`),
		)?.id ?? "";
	const activeTabId =
		(currentTabId || undefined) ??
		bottomTabs.find((tab) => tab.id === "/layanan")?.id ??
		bottomTabs[0]?.id ??
		"/beranda";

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
				if (href.startsWith("/")) router.prefetch(href as Route);
			}
		}, 600);
		return () => window.clearTimeout(id);
	}, [prefetchKey, router]);

	const canReadBroadcast = hasPermission(access, "broadcast.read");
	const isHome = pathname === "/beranda" || pathname === "/ditmawa";

	const activeBroadcastsQuery = useQuery({
		...trpc.broadcast.list.queryOptions({
			view: "ACTIVE",
			limit: 20,
			offset: 0,
		}),
		enabled: access.authenticated && canReadBroadcast,
		staleTime: 60_000,
		retry: false,
	});

	const unreadBroadcastCount = React.useMemo(() => {
		const items = activeBroadcastsQuery.data?.items ?? [];
		return items.filter((item) => !dismissedBroadcastIds.has(item.id)).length;
	}, [activeBroadcastsQuery.data?.items, dismissedBroadcastIds]);

	return (
		<>
			<AppShell
				framed={!isHome}
				hideBottomNav={hideBottomNav}
				pageKey={pathname}
				topBar={{
					title: pageTitle,
					logoSlot: (
						<button
							type="button"
							aria-label="Ke Beranda"
							onClick={() => router.push(access.homePath as Route)}
							className="inline-flex size-11 min-h-11 min-w-11 cursor-pointer items-center justify-center overflow-hidden rounded-rs-md border border-[var(--rs-glass-edge)] bg-[var(--rs-surface)] p-1.5 shadow-[var(--rs-shadow-logo)] transition-transform duration-[var(--rs-dur-press)] active:scale-[0.95]"
						>
							<img
								src="/Logo-Teldorm.png"
								alt="RESORA"
								className="size-full object-contain"
							/>
						</button>
					),
					onBack: parentCrumb?.href
						? () => router.push(parentCrumb.href as Route)
						: undefined,
					backLabel: parentCrumb
						? `Kembali ke ${parentCrumb.label}`
						: undefined,
					breadcrumbs: breadcrumbs.map((crumb) => ({
						label: crumb.label,
						onClick: crumb.href
							? () => router.push(crumb.href as Route)
							: undefined,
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
					announcementCount: canReadBroadcast
						? unreadBroadcastCount
						: undefined,
					onAnnouncementClick: canReadBroadcast
						? () => setAnnouncementsOpen(true)
						: undefined,
					accountSlot: (
						<button
							type="button"
							data-testid="topbar-account-pill"
							aria-haspopup="dialog"
							aria-expanded={accountSheetOpen}
							onClick={() => setAccountSheetOpen(true)}
							className="rs-glass inline-flex h-11 min-h-11 cursor-pointer items-center gap-2.5 rounded-rs-full pr-3.5 pl-1.5 text-left text-[var(--rs-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint-2)] active:scale-[0.96]"
						>
							<span className="sr-only">Akun saya </span>
							<span className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-rs-full border border-[var(--rs-glass-edge)] bg-[var(--rs-surface)] p-1">
								<img
									src="/Logo-Teldorm.png"
									alt=""
									className="size-full object-contain"
								/>
							</span>
							<span className="flex min-w-0 flex-col">
								<span className="rs-text-action max-w-28 truncate text-[var(--rs-ink)] sm:hidden">
									{firstName}
								</span>
								<span className="rs-text-action hidden max-w-44 truncate text-[var(--rs-ink)] sm:block">
									{access.displayName}
								</span>
								<span className="rs-text-label max-w-28 truncate text-[var(--rs-brand-ink)] sm:max-w-44">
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
							onClick={() => router.push(access.homePath as Route)}
							className="inline-flex size-12 cursor-pointer items-center justify-center overflow-hidden rounded-rs-md border border-[var(--rs-line)] bg-[var(--rs-surface)] p-1.5 shadow-[var(--rs-shadow-logo)] transition-transform duration-[var(--rs-dur-press)] active:scale-[0.96]"
						>
							<img
								src="/Logo-Teldorm.png"
								alt="RESORA"
								className="size-full object-contain"
							/>
						</button>
					),
					items: railItems,
					bottomItem: {
						id: "/saya",
						label: "Pengaturan",
						icon: <NavIcon name="settings" size={22} />,
						activeIcon: <NavIcon name="settings" size={22} active />,
					},
					activeId: pathname,
					onSelect: (id) => router.push(id as Route),
				}}
				bottomNav={{
					tabs: bottomTabs,
					activeTabId,
					currentTabId,
					onTabSelect: (id) => router.push(id as Route),
					quickActions,
					onManageQuickMenu:
						quickCandidates.length > 0
							? () => setQuickMenuSheetOpen(true)
							: undefined,
				}}
			>
				{children}
			</AppShell>

			<AccountSheet
				open={accountSheetOpen}
				onOpenChange={setAccountSheetOpen}
			/>

			{canReadBroadcast && (
				<AnnouncementsSheet
					open={announcementsOpen}
					onOpenChange={setAnnouncementsOpen}
					dismissedIds={dismissedBroadcastIds}
					onDismiss={(id) => {
						const next = new Set(dismissedBroadcastIds);
						next.add(id);
						persistDismissedBroadcasts(next);
					}}
					onDismissAll={(ids) => {
						const next = new Set(dismissedBroadcastIds);
						for (const id of ids) next.add(id);
						persistDismissedBroadcasts(next);
					}}
					onRestoreAll={() => persistDismissedBroadcasts(new Set())}
				/>
			)}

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
