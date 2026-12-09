"use client";

import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@resora/ui/components/tooltip";
import { Inbox, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { UserMenu } from "@/features/identity/public";
import {
	persistQueries,
	restorePersistedQueries,
} from "@/utils/query-persistence";
import { queryClient } from "@/utils/trpc";
import { AppNavigation } from "./app-navigation";
import { ModeToggle } from "./mode-toggle";
import { useNavLocation } from "./nav-intent";
import { PageSkeleton } from "./page-skeleton";
import { type WorkspaceCapabilities, WorkspaceNav } from "./workspace-nav";

const MENU_STORAGE_KEY = "resora-sidebar-collapsed";

function nameInitials(name: string) {
	return (
		name
			.trim()
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? "")
			.join("") || "SR"
	);
}

// Pages wait for this account's device cache (a few ms) so they render it
// instead of starting empty; a slow or missing store never blocks for long.
function useDeviceCache(userId: string) {
	const [ready, setReady] = useState(false);
	useEffect(() => {
		let active = true;
		let stop = () => {};
		const fallback = window.setTimeout(() => setReady(true), 400);
		void restorePersistedQueries(queryClient, userId).then(() => {
			if (!active) return;
			window.clearTimeout(fallback);
			setReady(true);
			stop = persistQueries(queryClient, userId);
		});
		return () => {
			active = false;
			window.clearTimeout(fallback);
			stop();
		};
	}, [userId]);
	return ready;
}

export function AppShell({
	userId,
	name,
	departmentCode,
	canManageEvents,
	canManageRegistration = false,
	canManageCommittee,
	canReadAttendancePoints,
	canAccessPenilaianWorkspace,
	canManageDt,
	canManageCms,
	canSubmitAspiration,
	canManageAspiration,
	canAccessDailyLog,
	isSuperadmin,
	isSr,
	isDt = false,
	isDitmawa = false,
	children,
}: {
	userId: string;
	name: string;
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
	isSr: boolean;
	isDt?: boolean;
	isDitmawa?: boolean;
	children: ReactNode;
}) {
	const cacheReady = useDeviceCache(userId);
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const target = useNavLocation();
	// A tapped destination replaces the old page at once; its own content
	// arrives when the router finishes (Back still restores the old page).
	const switching =
		`${target.pathname}?${target.params.toString()}` !==
		`${pathname}?${searchParams?.toString() ?? ""}`;
	const [menuOpen, setMenuOpen] = useState(true);
	// Desktop "peek": while the menu is collapsed, hovering or focusing the
	// navigation shows the menu as an overlay without moving the content.
	const [peek, setPeek] = useState(false);
	const peekTimer = useRef<number | undefined>(undefined);
	const openPeek = () => {
		window.clearTimeout(peekTimer.current);
		if (!menuOpen) setPeek(true);
	};
	const closePeek = (delay = 150) => {
		window.clearTimeout(peekTimer.current);
		peekTimer.current = window.setTimeout(() => setPeek(false), delay);
	};
	// biome-ignore lint/correctness/useExhaustiveDependencies: close the overlay after navigating
	useEffect(() => {
		setPeek(false);
	}, [pathname]);
	useEffect(() => () => window.clearTimeout(peekTimer.current), []);
	const [scrolled, setScrolled] = useState(false);
	useEffect(() => {
		const onScroll = () => setScrolled(window.scrollY > 4);
		onScroll();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => window.removeEventListener("scroll", onScroll);
	}, []);
	useEffect(() => {
		try {
			setMenuOpen(localStorage.getItem(MENU_STORAGE_KEY) !== "true");
		} catch {
			/* Storage is optional. */
		}
	}, []);

	const capabilities: WorkspaceCapabilities = {
		isSr,
		isDt,
		isDitmawa,
		departmentCode,
		canManageEvents,
		canManageRegistration,
		canManageCommittee,
		canReadAttendancePoints,
		canAccessPenilaianWorkspace,
		canManageDt,
		canManageCms,
		canSubmitAspiration,
		canManageAspiration,
		canAccessDailyLog,
		isSuperadmin,
	};
	const accountLabel = isSr
		? "Senior Resident"
		: isDt
			? "Dorm Team"
			: isDitmawa
				? "Ditmawa"
				: "Administrator Sistem";

	if (pathname === "/scan") {
		return (
			<div className="resora-workspace resora-scanner-workspace min-h-dvh">
				<main id="workspace-content" tabIndex={-1}>
					{children}
				</main>
			</div>
		);
	}

	const toggleMenu = () => {
		const next = !menuOpen;
		window.clearTimeout(peekTimer.current);
		setPeek(false);
		setMenuOpen(next);
		try {
			localStorage.setItem(MENU_STORAGE_KEY, String(!next));
		} catch {
			/* Keep navigation usable without storage. */
		}
	};

	return (
		<TooltipProvider delay={150}>
			<div
				className="resora-workspace resora-shell min-h-dvh"
				data-menu={menuOpen ? "open" : "closed"}
				data-peek={peek && !menuOpen ? "" : undefined}
			>
				<a
					href="#workspace-content"
					className="focus-ring sr-only fixed top-4 left-4 z-50 rounded-xl bg-surface p-3 focus:not-sr-only"
				>
					Lewati navigasi
				</a>
				<aside
					className="resora-shell-aside"
					aria-label="Navigasi utama"
					onMouseEnter={openPeek}
					onMouseLeave={() => closePeek()}
					onFocus={openPeek}
					onBlur={(event) => {
						if (
							!event.currentTarget.contains(event.relatedTarget as Node | null)
						)
							closePeek(0);
					}}
					onKeyDown={(event) => {
						if (event.key === "Escape" && peek) closePeek(0);
					}}
				>
					<WorkspaceNav
						capabilities={capabilities}
						showMenu={menuOpen || peek}
					/>
				</aside>

				<div className="resora-shell-body">
					<header
						className="resora-topbar"
						data-scrolled={scrolled || undefined}
					>
						<Tooltip>
							<TooltipTrigger
								render={
									<button
										type="button"
										onClick={toggleMenu}
										aria-label={menuOpen ? "Ciutkan menu" : "Perluas menu"}
										aria-expanded={menuOpen}
										className="resora-topbar-icon resora-topbar-menu focus-ring"
									>
										<Menu size={22} strokeWidth={1.75} aria-hidden="true" />
									</button>
								}
							/>
							<TooltipContent>Menu</TooltipContent>
						</Tooltip>
						<Link
							href="/profile"
							aria-label={`Profil ${name}`}
							className="resora-topbar-identity focus-ring"
						>
							<span className="resora-topbar-avatar" aria-hidden="true">
								{nameInitials(name)}
							</span>
							<span className="min-w-0">
								<span className="resora-topbar-name">{name}</span>
								<span className="resora-topbar-role">{accountLabel}</span>
							</span>
						</Link>
						<div className="resora-topbar-actions">
							<ModeToggle
								allowSystem={false}
								className="resora-topbar-icon border-0 bg-transparent"
							/>
							{!isDt && !isDitmawa && (
								<Tooltip>
									<TooltipTrigger
										render={
											<Link
												href="/broadcasts"
												aria-label="Inbox pengumuman"
												className="resora-topbar-icon focus-ring"
											>
												<Inbox
													size={21}
													strokeWidth={1.75}
													aria-hidden="true"
												/>
											</Link>
										}
									/>
									<TooltipContent>Inbox</TooltipContent>
								</Tooltip>
							)}
							<div className="resora-topbar-user">
								<UserMenu name={name} compact accountLabel={accountLabel} />
							</div>
						</div>
					</header>
					<main
						id="workspace-content"
						tabIndex={-1}
						className="resora-shell-content outline-none"
						aria-busy={switching || !cacheReady || undefined}
					>
						{(switching || !cacheReady) && <PageSkeleton />}
						{cacheReady && (
							<div className={switching ? "hidden" : "contents"}>
								{children}
							</div>
						)}
					</main>
				</div>

				<AppNavigation {...capabilities} />
			</div>
		</TooltipProvider>
	);
}
