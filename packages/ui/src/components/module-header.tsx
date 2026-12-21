"use client";

import { ArrowLeft } from "@phosphor-icons/react";
import type * as React from "react";
import { useNarrowScreen } from "../hooks/use-narrow-screen";
import { cn } from "../lib/utils";
import { ActionMenu, type ActionMenuItem } from "./action-menu";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { Segmented, type SegmentedOption } from "./segmented";

export interface ModuleTab<T extends string> extends SegmentedOption<T> {
	/** Label di HP < 480 px agar semua tab muat tanpa digeser. */
	shortLabel?: string;
}

export interface ModulePrimaryAction {
	label: string;
	icon: React.ReactNode;
	onClick: () => void;
	disabled?: boolean;
	testId?: string;
}

export interface ModuleHeaderProps<T extends string> {
	title: string;
	/** Satu baris ringkas di bawah judul, mis. "4 divisi · 26 anggota". */
	meta?: React.ReactNode;
	/** Tombol kembali (desktop saja; di HP top bar sudah punya tombol kembali). */
	onBack?: () => void;
	backLabel?: string;
	/** Kontrol konteks di samping judul (mis. `PillSelect` periode). */
	context?: React.ReactNode;
	tabs?: readonly ModuleTab<T>[];
	activeTab?: T;
	onTabChange?: (tab: T) => void;
	tabsLabel?: string;
	/** Maksimal satu aksi utama. Di HP menjadi tombol ikon. */
	primaryAction?: ModulePrimaryAction;
	/** Aksi jarang & destruktif. */
	menu?: readonly ActionMenuItem[];
	menuLabel?: string;
	className?: string;
	testId?: string;
}

/**
 * Kepala modul ringkas yang lengket di bawah top bar (15-Audit-UI §4.0,
 * 16-IA-UI-Kepanitiaan §6). Baris 1: kembali · judul · konteks · aksi · ⋯.
 * Baris 2: segmen tab. Pengganti hero besar di layar kerja.
 */
export function ModuleHeader<T extends string>({
	title,
	meta,
	onBack,
	backLabel = "Kembali",
	context,
	tabs,
	activeTab,
	onTabChange,
	tabsLabel = "Bagian",
	primaryAction,
	menu,
	menuLabel = "Aksi lain",
	className,
	testId = "module-header",
}: ModuleHeaderProps<T>) {
	const narrow = useNarrowScreen();
	const hasMenu = Boolean(menu && menu.length > 0);
	const hasTabs = Boolean(tabs && tabs.length > 1 && activeTab && onTabChange);
	const segmentOptions = (tabs ?? []).map(({ shortLabel, ...option }) => ({
		...option,
		label: narrow && shortLabel ? shortLabel : option.label,
	}));

	const primaryDesktop = primaryAction && (
		<Button
			type="button"
			variant="primary"
			size="sm"
			leadingIcon={primaryAction.icon}
			disabled={primaryAction.disabled}
			onClick={primaryAction.onClick}
			data-testid={primaryAction.testId}
			className="hidden md:inline-flex"
		>
			{primaryAction.label}
		</Button>
	);
	const primaryMobile = primaryAction && (
		<IconButton
			label={primaryAction.label}
			icon={primaryAction.icon}
			tone="brand"
			disabled={primaryAction.disabled}
			onClick={primaryAction.onClick}
			className="md:hidden"
		/>
	);

	return (
		<header
			className={cn(
				"sticky top-[var(--rs-topbar-h-sm)] z-10 flex flex-col gap-3 rounded-rs-lg bg-[var(--rs-glass-bg-thick)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl md:top-[var(--rs-topbar-h-lg)] md:p-3 md:pl-5 print:hidden",
				hasTabs && "md:flex-row md:items-center md:justify-between md:gap-4",
				className,
			)}
			data-testid={testId}
		>
			<div
				className={cn(
					"flex min-w-0 items-center justify-between gap-2 md:gap-3",
					hasTabs && "md:justify-start",
				)}
			>
				<div className="flex min-w-0 items-center gap-2">
					{onBack && (
						<IconButton
							label={backLabel}
							icon={<ArrowLeft size={18} weight="bold" />}
							onClick={onBack}
							className="hidden md:inline-flex"
						/>
					)}
					<div className="min-w-0">
						<h1 className="rs-text-page-title line-clamp-2 min-w-0 break-words text-[var(--rs-ink)]">
							{title}
							<span className="rs-heading-dot" aria-hidden="true">
								.
							</span>
						</h1>
						{meta && (
							<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
								{meta}
							</p>
						)}
					</div>
				</div>
				<div className="flex min-w-0 max-w-[64%] shrink-0 items-center justify-end gap-1 md:max-w-none md:gap-1.5">
					{context}
					{primaryMobile}
					{!hasTabs && primaryDesktop}
					{hasMenu && (
						<ActionMenu
							items={menu ?? []}
							label={menuLabel}
							className={hasTabs ? "md:hidden" : undefined}
							testId={`${testId}-menu-mobile`}
						/>
					)}
				</div>
			</div>
			{hasTabs && (
				<div className="flex min-w-0 items-center gap-2">
					{activeTab && onTabChange && (
						<Segmented
							ariaLabel={tabsLabel}
							value={activeTab}
							onValueChange={(next) => onTabChange(next as T)}
							options={segmentOptions}
							className="min-w-0 flex-1 md:flex-none"
						/>
					)}
					{primaryDesktop}
					{hasMenu && (
						<ActionMenu
							items={menu ?? []}
							label={menuLabel}
							className="hidden md:inline-flex"
							testId={`${testId}-menu`}
						/>
					)}
				</div>
			)}
		</header>
	);
}
