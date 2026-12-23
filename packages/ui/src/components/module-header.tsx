"use client";

import { ArrowLeft, Info } from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Button } from "@resora/ui/components/button";
import {
	HeroPanel,
	type HeroPanelProps,
} from "@resora/ui/components/hero-panel";
import { IconButton } from "@resora/ui/components/icon-button";
import { Segmented } from "@resora/ui/components/segmented";
import { useNarrowScreen } from "@resora/ui/hooks/use-narrow-screen";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";
import type { ActionMenuItem } from "./action-menu";
import type { SegmentedOption } from "./segmented";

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
	/** Tampilkan judul di panel utama; isinya diteruskan ke `HeroPanel`. */
	hero?: Partial<HeroPanelProps>;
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
 * Kepala modul. Dengan "hero", judul dan ringkasannya tampil di panel utama dan
 * hanya baris kendali (tab, konteks) yang lengket. Tanpa "hero" (halaman detail),
 * judul ikut di bilah kaca yang lengket.
 */
export function ModuleHeader<T extends string>({
	title,
	hero,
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
	const segmen = hasTabs && activeTab && onTabChange && (
		<Segmented
			ariaLabel={tabsLabel}
			value={activeTab}
			onValueChange={(next) => onTabChange(next as T)}
			options={segmentOptions}
			className="min-w-0 flex-1 md:flex-none"
		/>
	);
	const tombolInfo = info && (
		<IconButton
			label={info.label}
			icon={<Info size={20} aria-hidden="true" />}
			onClick={info.onClick}
			testId={info.testId}
			tone="quiet"
		/>
	);
	if (hero) {
		const aksiPanel = primaryAction && (
			<Button
				type="button"
				variant="secondary"
				block={narrow}
				leadingIcon={primaryAction.icon}
				disabled={primaryAction.disabled}
				onClick={primaryAction.onClick}
				data-testid={primaryAction.testId}
			>
				{primaryAction.label}
			</Button>
		);
		return (
			<>
				<HeroPanel
					title={title}
					actions={aksiPanel}
					menu={menu}
					menuLabel={menuLabel}
					{...hero}
					data-testid={testId}
				/>
				{(hasTabs || context || info) && (
					<div className={cn("k-bilah-modul print:hidden", className)}>
						{(context || info) && (
							<div className="flex min-w-0 items-center justify-between gap-1">
								{context}
								{tombolInfo}
							</div>
						)}
						{segmen && (
							<div className="k-lapis k-lengket min-w-0 p-1.5">{segmen}</div>
						)}
					</div>
				)}
			</>
		);
	}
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
				"k-lapis k-lengket flex flex-col gap-2 p-2 md:p-3 print:hidden",
				hasTabs &&
					"md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-x-4",
				className,
			)}
			data-testid={testId}
		>
			<div
				className={cn(
					"flex min-w-0 items-center justify-between gap-2 pl-2 md:gap-3",
					hasTabs && "md:flex-wrap md:justify-start",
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
					<div className="min-w-0 py-1">
						<h1 className="rs-text-section line-clamp-2 min-w-0 text-[var(--rs-ink)]">
							{title}
						</h1>
						{meta && (
							<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
								{meta}
							</p>
						)}
					</div>
					{tombolInfo}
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
							testId={testId + "-menu-mobile"}
						/>
					)}
				</div>
			</div>
			{hasTabs && (
				<div className="flex min-w-0 items-center gap-2">
					{segmen}
					{primaryDesktop}
					{hasMenu && (
						<ActionMenu
							items={menu ?? []}
							label={menuLabel}
							className="hidden md:inline-flex"
							testId={testId + "-menu"}
						/>
					)}
				</div>
			)}
		</header>
	);
}
