"use client";

import type * as React from "react";
import { cn } from "../lib/utils";
import { ActionMenu, type ActionMenuItem } from "./action-menu";
import { Button } from "./button";

export interface HeroChip {
	key: string;
	icon?: React.ReactNode;
	label: React.ReactNode;
}

export interface HeroPanelProps
	extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
	/** Penanda kecil di atas judul (periode, status). */
	eyebrow?: React.ReactNode;
	/** Titik berdenyut di penanda, untuk hal yang sedang berlangsung. */
	live?: boolean;
	title: React.ReactNode;
	titleAs?: "h1" | "h2";
	/** Satu–dua kalimat ringkasan. */
	note?: React.ReactNode;
	noteTestId?: string;
	/** Angka ringkas (maks. 3). */
	chips?: readonly HeroChip[];
	/** Tombol `Button variant="secondary"` (putih di atas merah). Maks. 2. */
	actions?: React.ReactNode;
	/** Aksi tambahan: menu ⋯ di mobile, tombol berlabel di desktop (≥ md). */
	menu?: readonly ActionMenuItem[];
	menuLabel?: string;
	/** Ilustrasi SVG merek (`/assets/tile-*.svg`). */
	art?: string;
}

/**
 * Panel sambutan merah ala hero Beranda untuk halaman modul: penanda, judul besar,
 * ringkasan, angka ringkas, aksi, dan ilustrasi. Menggantikan `PageHeader` di
 * halaman yang punya ringkasan status.
 */
export function HeroPanel({
	eyebrow,
	live,
	title,
	titleAs: Title = "h1",
	note,
	noteTestId,
	chips,
	actions,
	menu,
	menuLabel = "Aksi lain",
	art,
	className,
	...props
}: HeroPanelProps) {
	const hasMenu = Boolean(menu && menu.length > 0);
	return (
		<section
			className={cn(
				"relative isolate flex min-w-0 flex-col gap-3.5 overflow-hidden rounded-rs-xl bg-[image:var(--rs-hero)] @min-[560px]:px-6.5 px-5 @min-[560px]:py-6.5 py-5 text-[var(--rs-on-hero)] shadow-[var(--rs-shadow-2)] print:bg-none print:text-[var(--rs-ink)] print:shadow-none",
				className,
			)}
			{...props}
		>
			{hasMenu && menu && (
				<ActionMenu
					items={menu}
					label={menuLabel}
					className="absolute @min-[560px]:top-4 top-3 @min-[560px]:right-4 right-3 text-[var(--rs-on-hero)] hover:bg-[var(--rs-hero-chip-bg)] hover:text-[var(--rs-on-hero)] md:hidden print:hidden"
				/>
			)}
			{eyebrow && (
				<span className="rs-text-eyebrow inline-flex min-w-0 max-w-[calc(100%-3rem)] items-center gap-1.5 self-start rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-2.5 py-1 backdrop-blur-md">
					{live && (
						<span
							aria-hidden="true"
							className="size-1.5 shrink-0 rounded-rs-full bg-[var(--rs-on-hero)] motion-safe:animate-pulse"
						/>
					)}
					<span className="truncate">{eyebrow}</span>
				</span>
			)}
			<div className="flex min-w-0 items-center gap-4">
				<div className="flex min-w-0 flex-1 flex-col gap-2">
					<Title
						className={cn(
							"rs-text-hero",
							hasMenu && !eyebrow && "max-md:pr-10",
						)}
					>
						{title}
					</Title>
					{note && (
						<p
							className="rs-text-support max-w-[44ch] opacity-90"
							data-testid={noteTestId}
						>
							{note}
						</p>
					)}
					{chips && chips.length > 0 && (
						<div className="flex flex-wrap gap-2 pt-1">
							{chips.map((chip) => (
								<span
									key={chip.key}
									className="rs-text-chip rs-tabular inline-flex items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-3 py-1 backdrop-blur-md"
								>
									{chip.icon}
									{chip.label}
								</span>
							))}
						</div>
					)}
				</div>
				{art && (
					<img
						src={art}
						alt=""
						aria-hidden="true"
						className={cn(
							"@min-[560px]:h-32 h-20 w-auto shrink-0 select-none self-end object-contain drop-shadow-sm print:hidden",
							hasMenu && !eyebrow && "max-md:mt-6",
						)}
					/>
				)}
			</div>
			{(actions || hasMenu) && (
				<div
					className={cn(
						"@min-[560px]:flex grid auto-cols-fr grid-flow-col @min-[560px]:flex-wrap gap-2.5 print:hidden",
						!actions && "max-md:hidden",
					)}
				>
					{actions}
					{hasMenu && menu && (
						<div className="hidden md:contents">
							{menu.map((item) => (
								<Button
									key={item.label}
									variant={item.tone === "danger" ? "danger" : "secondary"}
									leadingIcon={item.icon}
									disabled={item.disabled}
									data-testid={item.testId}
									onClick={item.onSelect}
								>
									{item.label}
								</Button>
							))}
						</div>
					)}
				</div>
			)}
		</section>
	);
}
