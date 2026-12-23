"use client";

import { ActionMenu } from "@resora/ui/components/action-menu";
import { Button } from "@resora/ui/components/button";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";
import type { ActionMenuItem } from "./action-menu";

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
	/** Angka utama di dalam panel, paling banyak tiga. */
	stats?: readonly HeroStat[];
	/** Tombol `Button variant="secondary"` (putih di atas merah). Maks. 2. */
	actions?: React.ReactNode;
	/** Aksi tambahan: menu ⋯ di mobile, tombol berlabel di desktop (≥ md). */
	menu?: readonly ActionMenuItem[];
	menuLabel?: string;
	/** Ilustrasi SVG merek (`/assets/tile-*.svg`). */
	art?: string;
	warna?: WarnaPanel;
}

type WarnaPanel = "sejuk" | "hangat";

export interface HeroStat {
	label: string;
	value: React.ReactNode;
	testId?: string;
}

/**
 * Panel utama setiap modul, mengikuti panel sambutan Beranda: penanda, judul,
 * satu kalimat status, angka ringkas, aksi, dan ilustrasi di dalam lensa kaca.
 */
/** Merah hanya untuk Beranda dan profil; layar fitur memakai kaca terang bersemburat warna pendamping. */
const WARNA_PANEL: Record<string, WarnaPanel> = {
	"/assets/tile-kegiatan.svg": "sejuk",
	"/assets/tile-rekap.svg": "sejuk",
	"/assets/tile-jabatan.svg": "sejuk",
	"/assets/tile-kunci.svg": "sejuk",
	"/assets/tile-dokumen.svg": "sejuk",
	"/assets/tile-galeri.svg": "hangat",
	"/assets/tile-tur.svg": "sejuk",
	"/assets/tile-gedung.svg": "sejuk",
	"/assets/tile-tugas.svg": "sejuk",
	"/assets/tile-penilaian.svg": "hangat",
	"/assets/tile-formulir.svg": "hangat",
	"/assets/tile-spotlight.svg": "hangat",
};

export function HeroPanel({
	eyebrow,
	live,
	title,
	titleAs: Title = "h1",
	note,
	noteTestId,
	stats,
	chips,
	actions: aksi,
	menu = [],
	menuLabel = "Aksi lain",
	art,
	warna = WARNA_PANEL[art ?? ""],
	className,
	...props
}: HeroPanelProps) {
	const hasMenu = menu.length > (aksi ? 0 : 1);
	// Menu berisi satu aksi tanpa aksi utama tampil sebagai tombol, bukan ⋯ sendirian.
	const tunggal = !aksi && menu.length === 1 ? menu[0] : null;
	const actions =
		aksi ||
		(tunggal && (
			<Button
				variant="secondary"
				leadingIcon={tunggal.icon}
				disabled={tunggal.disabled}
				data-testid={tunggal.testId}
				onClick={tunggal.onSelect}
			>
				{tunggal.label}
			</Button>
		));
	return (
		<div className="@container min-w-0">
			<section
				data-warna={warna}
				className={cn(
					"k-panel flex min-w-0 flex-col gap-4 bg-[image:var(--rs-hero)] @min-[560px]:px-6.5 px-5 @min-[560px]:py-6.5 py-5 text-[var(--rs-on-hero)] print:bg-none print:text-[var(--rs-ink)] print:shadow-none",
					className,
				)}
				{...props}
			>
				<div className="flex min-w-0 items-start gap-4">
					<div className="flex min-w-0 flex-1 flex-col items-start gap-2">
						{eyebrow && (
							<span className="rs-text-eyebrow inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-2.5 py-1">
								{live && (
									<span
										aria-hidden="true"
										className="size-1.5 shrink-0 rounded-rs-full bg-[var(--rs-on-hero)] motion-safe:animate-pulse"
									/>
								)}
								<span className="truncate">{eyebrow}</span>
							</span>
						)}
						<Title className="rs-text-hero max-w-full">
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
										className="rs-text-chip rs-tabular inline-flex items-center gap-1.5 rounded-rs-full bg-[var(--rs-hero-chip-bg)] px-3 py-1"
									>
										{chip.icon}
										{chip.label}
									</span>
								))}
							</div>
						)}
					</div>
					{art && (
						<span aria-hidden="true" className="k-panel-lensa">
							<img src={art} alt="" />
						</span>
					)}
				</div>
				{stats && stats.length > 0 && (
					<dl className="k-angka">
						{stats.map((s) => (
							<div key={s.label}>
								<dt>{s.label}</dt>
								<dd data-testid={s.testId}>{s.value}</dd>
							</div>
						))}
					</dl>
				)}
				{(actions || hasMenu) && (
					<div className="flex items-center gap-2.5 print:hidden">
						{actions && (
							<div className="@min-[560px]:flex grid min-w-0 flex-1 auto-cols-fr grid-flow-col gap-2.5">
								{actions}
							</div>
						)}
						{hasMenu && (
							<ActionMenu
								items={menu}
								label={menuLabel}
								className="k-tombol-kaca k-gelap k-panel-menu md:hidden"
							/>
						)}
						{hasMenu && (
							<div className="hidden md:contents">
								{menu.map((item) => (
									<Button
										key={item.label}
										variant="secondary"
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
		</div>
	);
}
