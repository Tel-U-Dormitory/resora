"use client";

import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@resora/ui/components/tooltip";
import {
	CalendarDays,
	ChartNoAxesColumn,
	Globe,
	GraduationCap,
	House,
	type LucideIcon,
	ShieldCheck,
	UserCheck,
	Users,
} from "lucide-react";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
	getSidebarGroups,
	isSidebarLinkActive,
	type SidebarNavItem,
} from "@/config/navigation";
import { markNavigation, useNavLocation } from "./nav-intent";
import { navigationIcons as icons } from "./navigation-icons";
import { usePageSubnavState } from "./page-subnav";

export type WorkspaceCapabilities = Parameters<typeof getSidebarGroups>[0];

const groupIcons: Record<string, LucideIcon> = {
	global: House,
	"ditmawa-umum": House,
	"ditmawa-organisasi": Users,
	"ditmawa-kemahasiswaan": GraduationCap,
	dt: UserCheck,
	sr: CalendarDays,
	adaptif: Users,
	hco: ChartNoAxesColumn,
	media: Globe,
	administration: ShieldCheck,
};

function useActiveMatcher(canManageEvents: boolean) {
	const { pathname, params } = useNavLocation();
	const view = params.get("view");
	const registrationView =
		pathname.endsWith("/registration") ||
		(pathname === "/events" && view === "registration")
			? "manage"
			: pathname === "/events" && view === "registration-history"
				? "history"
				: null;
	return (item: SidebarNavItem) =>
		!item.disabled &&
		isSidebarLinkActive(
			item.href,
			pathname,
			canManageEvents && view === "manage",
			pathname.startsWith("/events") &&
				(view === "dt" || params.get("scope") === "dt"),
			registrationView,
		);
}

// MaterialM-style navigation: a 72px icon rail of groups plus a menu panel
// listing the selected group's destinations.
export function WorkspaceNav({
	capabilities,
	showMenu = true,
	onNavigate,
}: {
	capabilities: WorkspaceCapabilities;
	showMenu?: boolean;
	onNavigate?: () => void;
}) {
	const groups = getSidebarGroups(capabilities);
	const isActive = useActiveMatcher(capabilities.canManageEvents);
	const { pathname, params } = useNavLocation();
	const subnav = usePageSubnavState();
	const currentUrl = `${pathname}${params.toString() ? `?${params.toString()}` : ""}`;
	// Detail routes keep the longest matching sibling highlighted
	// (e.g. /cms/events/new belongs to /cms/events, not /cms).
	const childActive = (href: string, siblings: readonly string[]) => {
		if (href.includes("?")) return currentUrl === href;
		const matches = (candidate: string) =>
			pathname === candidate || pathname.startsWith(`${candidate}/`);
		return (
			matches(href) &&
			!siblings.some(
				(other) => other.length > href.length && matches(other.split("?")[0]),
			)
		);
	};
	const routeGroup =
		groups.find((group) => group.items.some(isActive))?.id ?? groups[0]?.id;
	const [picked, setPicked] = useState<{ route: string; id: string } | null>(
		null,
	);
	// A rail pick only lasts until the route's group changes.
	const selectedId =
		picked && picked.route === routeGroup ? picked.id : routeGroup;
	const selected = groups.find((group) => group.id === selectedId) ?? groups[0];

	return (
		<div className="resora-nav" data-menu={showMenu ? "open" : "closed"}>
			<div className="resora-rail">
				<Link
					href="/dashboard"
					onClick={onNavigate}
					onNavigate={() => markNavigation("/dashboard")}
					aria-label="RESORA · Beranda"
					className="resora-rail-logo focus-ring"
				>
					<Image
						src="/Logo-Teldorm.png"
						alt=""
						width={937}
						height={1024}
						className="size-9 object-contain"
					/>
				</Link>
				<nav aria-label="Kategori menu" className="resora-rail-list">
					{groups.map((group) => {
						const Icon = groupIcons[group.id] ?? House;
						const current = group.id === selected?.id;
						return (
							<Tooltip key={group.id}>
								<TooltipTrigger
									render={
										<button
											type="button"
											aria-pressed={current}
											aria-label={group.title}
											onClick={() =>
												setPicked({ route: routeGroup ?? "", id: group.id })
											}
											className="resora-rail-button focus-ring"
										>
											<Icon size={22} strokeWidth={1.75} aria-hidden="true" />
										</button>
									}
								/>
								<TooltipContent side="right">{group.title}</TooltipContent>
							</Tooltip>
						);
					})}
				</nav>
			</div>
			{showMenu && selected && (
				<nav aria-label={selected.title} className="resora-menu">
					<div className="resora-menu-brand">
						RESORA<span>.</span>
					</div>
					<h2 className="resora-menu-title">{selected.title}</h2>
					<ul className="resora-menu-list">
						{selected.items.map((item) => {
							const Icon = icons[item.icon] ?? icons.dashboard;
							if (item.disabled) {
								return (
									<li key={item.href}>
										<span
											className="resora-menu-item"
											aria-disabled="true"
											data-disabled="true"
											title={`${item.title} (segera hadir)`}
										>
											<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
											<span className="resora-menu-label">{item.title}</span>
											<span className="sr-only">, segera hadir</span>
										</span>
									</li>
								);
							}
							const staticChildren = item.children ?? [];
							const siblings = staticChildren.map((child) => child.href);
							const active =
								isActive(item) ||
								staticChildren.some((child) =>
									childActive(child.href, siblings),
								);
							const subItems =
								staticChildren.length > 0
									? staticChildren.map((child) => ({
											key: child.href,
											label: child.title,
											href: child.href,
											current: childActive(child.href, siblings),
										}))
									: active && subnav && subnav.items.length > 0
										? subnav.items.map((child) => ({
												key: child.id,
												label: child.label,
												href: child.href,
												current: subnav.active === child.id,
											}))
										: [];
							return (
								<li key={item.href}>
									<Link
										href={item.href}
										onClick={onNavigate}
										onNavigate={() => markNavigation(item.href)}
										aria-current={active ? "page" : undefined}
										className="resora-menu-item focus-ring"
									>
										<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
										<span className="resora-menu-label">{item.title}</span>
									</Link>
									{active && subItems.length > 0 && (
										<ul className="resora-menu-sub">
											{subItems.map((child) => (
												<li key={child.key}>
													<Link
														href={child.href as Route}
														onClick={onNavigate}
														onNavigate={() => markNavigation(child.href)}
														aria-current={child.current ? "page" : undefined}
														className="resora-menu-subitem focus-ring"
													>
														{child.label}
													</Link>
												</li>
											))}
										</ul>
									)}
								</li>
							);
						})}
					</ul>
				</nav>
			)}
		</div>
	);
}
