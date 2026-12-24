"use client";

import { usePindahMenu } from "@resora/ui/hooks/use-pindah-menu";
import { cn } from "@resora/ui/lib/utils";
import { BottomNav } from "@resora/ui/shell/bottom-nav";
import { Rail } from "@resora/ui/shell/rail";
import { TopBar } from "@resora/ui/shell/top-bar";
import * as React from "react";
import type { BottomNavProps } from "./bottom-nav";
import type { RailProps } from "./rail";
import type { TopBarProps } from "./top-bar";

export interface AppShellProps {
	topBar: TopBarProps;
	rail: RailProps;
	bottomNav: BottomNavProps;
	/**
	 * When true (non-home module pages), wraps desktop content in EISD's signature
	 * large rounded frosted-glass panel (`rs-page-panel`). Home uses false so cards
	 * float directly over the pastel ambient canvas.
	 */
	framed?: boolean;
	/**
	 * Sembunyikan bottom nav HP untuk layar tugas/form fokus (Lapis 3) agar ruang
	 * bawah layar tidak tertutup navigasi mengambang.
	 */
	hideBottomNav?: boolean;
	pageKey?: string;
	children: React.ReactNode;
	className?: string;
}

export function AppShell({
	topBar,
	rail,
	bottomNav,
	framed = true,
	hideBottomNav = false,
	pageKey,
	children,
	className,
}: AppShellProps) {
	const utama = React.useRef(null);
	const halaman = React.useRef(null);
	usePindahMenu({
		utama,
		halaman,
		tabs: bottomNav.tabs,
		aktif: bottomNav.activeTabId,
		kini: bottomNav.currentTabId,
		pilih: bottomNav.onTabSelect,
		mati: hideBottomNav,
	});
	return (
		<div
			className={cn(
				"rs-ambient-shell min-h-dvh w-full overflow-x-clip text-[var(--rs-ink)]",
				className,
			)}
		>
			<div className="hidden md:block">
				<Rail {...rail} />
			</div>
			<div className="flex min-h-dvh flex-col md:pl-[calc(var(--rs-rail-w)+var(--rs-space-8))]">
				<TopBar {...topBar} />
				<main
					ref={utama}
					className={cn(
						"mx-auto w-full flex-1 px-4 pt-2 md:px-6 md:pb-8",
						// Semua halaman (berpanel maupun Beranda) mengisi seluruh lebar yang
						// tersedia, dari rail sampai tepi kanan.
						hideBottomNav ? "pb-8" : "pb-28",
					)}
				>
					<div
						key={pageKey}
						ref={halaman}
						className={cn(
							"rs-page-enter",
							framed && "rs-page-panel md:p-5 lg:p-8 xl:p-10",
						)}
					>
						{children}
					</div>
				</main>
			</div>
			{!hideBottomNav && (
				<div className="md:hidden">
					<BottomNav {...bottomNav} />
				</div>
			)}
		</div>
	);
}
