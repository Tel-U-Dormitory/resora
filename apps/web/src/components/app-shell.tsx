"use client";

import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@resora/ui/components/tooltip";
import { Inbox, Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { UserMenu } from "@/features/identity/public";
import { AppNavigation } from "./app-navigation";
import { ModeToggle } from "./mode-toggle";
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

export function AppShell({
	name,
	departmentCode,
	canManageEvents,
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
	children,
}: {
	name: string;
	departmentCode?: string | null;
	canManageEvents: boolean;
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
	children: ReactNode;
}) {
	const pathname = usePathname();
	const [menuOpen, setMenuOpen] = useState(true);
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
		departmentCode,
		canManageEvents,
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
			>
				<a
					href="#workspace-content"
					className="focus-ring sr-only fixed top-4 left-4 z-50 rounded-xl bg-surface p-3 focus:not-sr-only"
				>
					Lewati navigasi
				</a>
				<aside className="resora-shell-aside" aria-label="Navigasi utama">
					<WorkspaceNav capabilities={capabilities} showMenu={menuOpen} />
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
							{!isDt && (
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
					>
						{children}
					</main>
				</div>

				<AppNavigation {...capabilities} />
			</div>
		</TooltipProvider>
	);
}
