"use client";

import { ArrowLeft, Info } from "@phosphor-icons/react";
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
	/** Penjelasan modul: ikon ⓘ tenang tepat di samping judul (HP & desktop). */
	info?: { label: string; onClick: () => void; testId?: string };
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
	info,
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
				"flex flex-col gap-2.5 max-md:sticky max-md:top-[var(--rs-topbar-h-sm)] max-md:z-10 max-md:rounded-rs-lg max-md:bg-[var(--rs-glass-bg-thick)] max-md:p-2.5 max-md:shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] max-md:backdrop-blur-xl print:hidden",
				hasTabs &&
					"md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-4 md:gap-y-2",
				className,
			)}
			data-testid={testId}
		>
			<div
				className={cn(
					"flex min-w-0 items-center justify-between gap-2 md:gap-3",
					hasTabs && "md:flex-wrap md:justify-start",
				)}
			>
				<div className="flex shrink-0 items-center gap-2">
					{onBack && (
						<IconButton
							label={backLabel}
							icon={<ArrowLeft size={18} weight="bold" />}
							onClick={onBack}
							className="hidden md:inline-flex"
						/>
					)}
					<div className="min-w-0">
						<h1 className="min-w-0 text-[var(--rs-ink)] [overflow-wrap:normal]">
							<span className="rs-text-section line-clamp-2 md:hidden">
								{title}
								<span className="rs-heading-dot" aria-hidden="true">
									.
								</span>
							</span>
							<span className="rs-text-page-title hidden whitespace-nowrap md:inline">
								{title}
								<span className="rs-heading-dot" aria-hidden="true">
									.
								</span>
							</span>
						</h1>
						{meta && (
							<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
								{meta}
							</p>
						)}
					</div>
					{info && (
						<IconButton
							label={info.label}
							icon={<Info size={20} aria-hidden="true" />}
							onClick={info.onClick}
							testId={info.testId}
							tone="quiet"
							className="-ml-1.5"
						/>
					)}
				</div>
				<div className="flex min-w-0 shrink items-center justify-end gap-1 md:max-w-none md:gap-1.5">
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
