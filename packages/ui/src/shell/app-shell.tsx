"use client";

import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";
import { BottomNav, type BottomNavProps } from "./bottom-nav";
import { Rail, type RailProps } from "./rail";
import { TopBar, type TopBarProps } from "./top-bar";

export interface AppShellProps {
	topBar: TopBarProps;
	rail: RailProps;
	bottomNav: BottomNavProps;
	children: React.ReactNode;
	className?: string;
}

export function AppShell({
	topBar,
	rail,
	bottomNav,
	children,
	className,
}: AppShellProps) {
	return (
		<div
			className={cn(
				"min-h-dvh w-full bg-[image:var(--rs-band)] text-[var(--rs-ink)]",
				className,
			)}
		>
			<div className="hidden md:block">
				<Rail {...rail} />
			</div>

			<div
				className={cn(
					"flex min-h-dvh flex-col",
					rail.expanded
						? "md:pl-[calc(var(--rs-sidebar-w)+var(--rs-space-8))]"
						: "md:pl-[calc(var(--rs-rail-w)+var(--rs-space-8))]",
				)}
			>
				<TopBar {...topBar} />
				<main className="mx-auto w-full max-w-[var(--rs-content-max)] flex-1 px-4 pt-2 pb-28 md:px-6 md:pb-8">
					{children}
				</main>
			</div>

			<div className="md:hidden">
				<BottomNav {...bottomNav} />
			</div>
		</div>
	);
}
