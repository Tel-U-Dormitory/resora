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
	House,
	type LucideIcon,
	ShieldCheck,
	UserCheck,
	Users,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
	getSidebarGroups,
	isSidebarLinkActive,
	type SidebarNavItem,
} from "@/config/navigation";
import { navigationIcons as icons } from "./navigation-icons";

export type WorkspaceCapabilities = Parameters<typeof getSidebarGroups>[0];

const groupIcons: Record<string, LucideIcon> = {
	global: House,
	dt: UserCheck,
	sr: CalendarDays,
	adaptif: Users,
	hco: ChartNoAxesColumn,
	media: Globe,
	administration: ShieldCheck,
};

function useActiveMatcher(canManageEvents: boolean) {
	const pathname = usePathname();
	const params = useSearchParams();
	return (item: SidebarNavItem) =>
		!item.disabled &&
		isSidebarLinkActive(
			item.href,
			pathname,
			canManageEvents && params.get("view") === "manage",
			pathname.startsWith("/events") &&
				(params.get("view") === "dt" || params.get("scope") === "dt"),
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
										>
											<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
											<span className="resora-menu-label">{item.title}</span>
											<span className="resora-menu-badge">Segera</span>
										</span>
									</li>
								);
							}
							const active = isActive(item);
							return (
								<li key={item.href}>
									<Link
										href={item.href}
										onClick={onNavigate}
										aria-current={active ? "page" : undefined}
										className="resora-menu-item focus-ring"
									>
										<Icon size={20} strokeWidth={1.75} aria-hidden="true" />
										<span className="resora-menu-label">{item.title}</span>
									</Link>
								</li>
							);
						})}
					</ul>
				</nav>
			)}
		</div>
	);
}
