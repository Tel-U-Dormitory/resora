"use client";

import { Badge } from "@resora/ui/components/badge";
import { AppShell } from "@resora/ui/shell/app-shell";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import type * as React from "react";
import {
	findScreenByPath,
	getBottomNavTabs,
	getQuickActions,
	getRailItems,
	hasPermission,
} from "@/lib/rbac";
import { NavIcon } from "./nav-icon";
import { useAccess } from "./providers";

export function ResoraShell({
	title,
	children,
}: {
	title?: string;
	children: React.ReactNode;
}) {
	const router = useRouter();
	const pathname = usePathname();
	const { access } = useAccess();

	const screen = findScreenByPath(pathname);
	const pageTitle = title ?? screen?.title ?? "RESORA";
	const breadcrumbs = screen?.breadcrumbs ?? [{ label: pageTitle }];

	const bottomTabs = getBottomNavTabs(access).map((tab) => ({
		id: tab.id,
		label: tab.label,
		icon: <NavIcon name={tab.icon} size={20} />,
		activeIcon: <NavIcon name={tab.icon} size={20} active />,
	}));

	const quickActions = getQuickActions(access).map((action) => ({
		id: action.id,
		label: action.label,
		icon: <NavIcon name={action.icon} size={22} />,
		isCurrent: pathname === action.href,
		onSelect: () => router.push(action.href as Route),
	}));

	const railItems = getRailItems(access).map((item) => ({
		id: item.id,
		label: item.label,
		icon: <NavIcon name={item.icon} size={22} />,
		activeIcon: <NavIcon name={item.icon} size={22} active />,
		children: item.children?.map((child) => ({
			id: child.id,
			label: child.label,
			icon: <NavIcon name={child.icon} size={18} />,
		})),
	}));

	const activeTabId =
		bottomTabs.find((tab) => pathname === tab.id || pathname.startsWith(`${tab.id}/`))
			?.id ?? bottomTabs[0]?.id ?? "/beranda";

	const canReadBroadcast = hasPermission(access, "broadcast.read");

	return (
		<AppShell
			topBar={{
				title: pageTitle,
				breadcrumbs: breadcrumbs.map((crumb) => ({
					label: crumb.label,
					onClick: crumb.href
						? () => router.push(crumb.href as Route)
						: undefined,
				})),
				onAnnouncementClick: canReadBroadcast
					? () => router.push("/pengumuman" as Route)
					: undefined,
				accountSlot: (
					<button
						type="button"
						onClick={() => router.push("/saya" as Route)}
						className="rs-glass inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-rs-full px-3 py-1.5 text-[var(--rs-ink)] hover:bg-[var(--rs-brand-tint-2)]"
					>
						<span className="rs-text-footnote hidden max-w-28 truncate sm:inline">
							{access.displayName}
						</span>
						<Badge tone="info" showDot={false}>
							{access.accountBadge}
						</Badge>
					</button>
				),
			}}
			rail={{
				logo: (
					<span className="inline-flex size-10 items-center justify-center rounded-rs-md bg-[var(--rs-brand)] rs-text-headline text-[var(--rs-on-brand)]">
						R
					</span>
				),
				items: railItems,
				bottomItem: {
					id: "/saya",
					label: "Saya",
					icon: <NavIcon name="user" size={22} />,
					activeIcon: <NavIcon name="user" size={22} active />,
				},
				activeId: pathname,
				onSelect: (id) => router.push(id as Route),
			}}
			bottomNav={{
				tabs: bottomTabs,
				activeTabId,
				onTabSelect: (id) => router.push(id as Route),
				quickActions,
			}}
		>
			{children}
		</AppShell>
	);
}
