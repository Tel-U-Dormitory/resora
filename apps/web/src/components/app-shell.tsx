"use client";

import { SidebarProvider, SidebarTrigger } from "@resora/ui/components/sidebar";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@resora/ui/components/tooltip";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { AppNavigation } from "./app-navigation";
import { ModeToggle } from "./mode-toggle";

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
	isSuperadmin: boolean;
	isSr: boolean;
	isDt?: boolean;
	children: ReactNode;
}) {
	const pathname = usePathname();
	const [sidebarOpen, setSidebarOpen] = useState(true);
	const [detailMetricTitle, setDetailMetricTitle] = useState<string | null>(
		null,
	);
	useEffect(() => {
		try {
			setSidebarOpen(
				localStorage.getItem("resora-sidebar-collapsed") !== "true",
			);
		} catch {
			/* Storage is optional. */
		}
	}, []);
	useEffect(() => {
		const metricTitles: Record<string, string> = {
			assessment: "Penilaian",
			attendance: "Kehadiran",
			violations: "Pelanggaran aktif",
			cleanliness: "Kebersihan Kamar",
		};
		const syncDetailFromUrl = () => {
			if (pathname !== "/dashboard") {
				setDetailMetricTitle(null);
				return;
			}
			const param = new URLSearchParams(window.location.search).get("detail");
			const stateId = window.history.state?.resoraMetricDetail as
				| string
				| undefined;
			const id = param ?? stateId ?? null;
			setDetailMetricTitle(id && metricTitles[id] ? metricTitles[id] : null);
		};
		syncDetailFromUrl();
		const onCustomDetail = (event: Event) => {
			const detailId = (event as CustomEvent<string | null>).detail;
			setDetailMetricTitle(
				detailId && metricTitles[detailId] ? metricTitles[detailId] : null,
			);
		};
		window.addEventListener("popstate", syncDetailFromUrl);
		window.addEventListener("resora:metric-detail", onCustomDetail);
		return () => {
			window.removeEventListener("popstate", syncDetailFromUrl);
			window.removeEventListener("resora:metric-detail", onCustomDetail);
		};
	}, [pathname]);
	const sectionTitle = pathname.startsWith("/committees")
		? "Kepanitiaan"
		: pathname.startsWith("/admin/users")
			? "Kelola akun"
			: pathname.startsWith("/admin/periods")
				? "Periode menjabat"
				: pathname === "/events/points"
					? "Rekap poin kehadiran"
					: pathname.startsWith("/events")
						? "Kegiatan"
						: pathname.startsWith("/attendance")
							? "Riwayat kehadiran"
							: pathname === "/scan"
								? "Scan QR"
								: pathname.startsWith("/broadcasts")
									? "Inbox"
									: pathname.startsWith("/penilaian")
										? "Penilaian SR"
										: pathname.startsWith("/dt")
											? isDt
												? "Portal DT"
												: "Kelola DT"
											: pathname === "/profile"
												? "Profil"
												: "Beranda";
	const capabilities = {
		isSr,
		isDt,
		departmentCode,
		canManageEvents,
		canManageCommittee,
		canReadAttendancePoints,
		canAccessPenilaianWorkspace,
		canManageDt,
		isSuperadmin,
	};
	if (pathname === "/scan") {
		return (
			<div className="resora-workspace resora-scanner-workspace min-h-dvh">
				<main id="workspace-content" tabIndex={-1}>
					{children}
				</main>
			</div>
		);
	}
	return (
		<TooltipProvider delay={150}>
			<SidebarProvider
				className="resora-workspace min-h-dvh"
				open={sidebarOpen}
				onOpenChange={(next) => {
					setSidebarOpen(next);
					try {
						localStorage.setItem("resora-sidebar-collapsed", String(!next));
					} catch {
						/* Keep navigation usable without storage. */
					}
				}}
			>
				<a
					href="#workspace-content"
					className="focus-ring sr-only fixed top-4 left-4 z-50 rounded-xl bg-surface p-3 focus:not-sr-only"
				>
					Lewati navigasi
				</a>
				<AppSidebar name={name} {...capabilities} />
				<div className="min-w-0 flex-1">
					<header className="resora-utility-bar">
						<Tooltip>
							<TooltipTrigger
								render={
									<SidebarTrigger className="resora-sidebar-trigger hidden size-9 cursor-pointer rounded-lg border border-transparent text-muted-foreground hover:border-border hover:bg-surface-subtle hover:text-foreground min-[1200px]:inline-flex" />
								}
							/>
							<TooltipContent>
								{sidebarOpen ? "Ciutkan sidebar" : "Perluas sidebar"}
							</TooltipContent>
						</Tooltip>
						<Link
							href="/profile"
							aria-label={`Profil ${name}`}
							className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 min-[1200px]:hidden"
						>
							<span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-accent font-extrabold text-accent-foreground text-xs">
								{nameInitials(name)}
							</span>
							<div className="min-w-0">
								<p className="truncate font-bold text-foreground text-sm leading-tight tracking-tight">
									{name}
								</p>
								<p className="truncate text-muted-foreground text-xs leading-tight">
									{isSr
										? "Senior Resident"
										: isDt
											? "Dorm Team"
											: "Administrator"}
								</p>
							</div>
						</Link>
						<nav
							aria-label="Breadcrumb"
							className="hidden min-w-0 flex-1 text-sm min-[1200px]:block"
						>
							<ol className="flex min-w-0 items-center gap-1.5">
								<li className="flex items-center gap-1.5">
									<Link
										href="/dashboard"
										className="focus-ring rounded-md px-1.5 py-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
									>
										RESORA
									</Link>
									<ChevronRight
										size={14}
										aria-hidden="true"
										className="text-muted-foreground/70"
									/>
								</li>
								{detailMetricTitle ? (
									<>
										<li className="flex items-center gap-1.5">
											<button
												type="button"
												onClick={() =>
													window.dispatchEvent(
														new CustomEvent("resora:metric-detail-close"),
													)
												}
												className="focus-ring cursor-pointer rounded-md px-1.5 py-1 font-medium text-muted-foreground transition-colors hover:text-foreground"
											>
												{sectionTitle}
											</button>
											<ChevronRight
												size={14}
												aria-hidden="true"
												className="text-muted-foreground/70"
											/>
										</li>
										<li
											aria-current="page"
											className="truncate px-1 font-semibold text-foreground"
										>
											{detailMetricTitle}
										</li>
									</>
								) : (
									<li
										aria-current="page"
										className="truncate px-1 font-semibold text-foreground"
									>
										{sectionTitle}
									</li>
								)}
							</ol>
						</nav>
						<ModeToggle
							allowSystem={false}
							className="size-9 rounded-lg border-transparent bg-transparent text-muted-foreground hover:bg-surface-subtle hover:text-foreground min-[1200px]:border-border/60"
						/>
						<Link
							href="/profile"
							className="resora-utility-profile focus-ring hover:border-border-control"
							aria-label={`Profil ${name}`}
						>
							<span className="relative flex size-7 shrink-0 items-center justify-center rounded-full bg-accent font-extrabold text-[11px] text-accent-foreground">
								{nameInitials(name)}
							</span>
							<span className="hidden max-w-40 truncate font-semibold text-[13px] min-[1200px]:block">
								{name}
							</span>
						</Link>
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
			</SidebarProvider>
		</TooltipProvider>
	);
}
