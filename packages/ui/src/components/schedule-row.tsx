"use client";

import { CaretDown, CaretRight } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

/* ------------------------------------------------------------------ */
/* DayTile: ubin kalender ringkas — bulan (pita merah) · tanggal · hari. */
/* ------------------------------------------------------------------ */

function calendarParts(date: Date, timeZone: string) {
	const part = (opts: Intl.DateTimeFormatOptions) =>
		new Intl.DateTimeFormat("id-ID", { timeZone, ...opts }).format(date);
	return {
		month: part({ month: "short" }).replace(".", "").slice(0, 3),
		day: part({ day: "numeric" }),
		weekday: part({ weekday: "short" }).replace(".", "").slice(0, 3),
		full: part({ weekday: "long", day: "numeric", month: "long" }),
	};
}

/** Warna pita bulan = status: merah aktif, kuning draf, abu selesai. */
export type DayTileTone = "active" | "draft" | "done";

const TONE_STRIP: Record<DayTileTone, string> = {
	active: "bg-[var(--rs-nav-active-fg)] text-[var(--rs-on-brand)]",
	draft: "bg-[var(--rs-wash-amber)] text-[var(--rs-ink)]",
	done: "bg-[var(--rs-neutral-bg)] text-[var(--rs-neutral-ink)]",
};

const TONE_LABEL: Record<DayTileTone, string> = {
	active: "Aktif",
	draft: "Draf",
	done: "Selesai",
};

export interface DayTileProps {
	/** Tanggal yang ditampilkan (bulan, tanggal, hari). */
	date: Date | string;
	size?: "sm" | "md";
	/** Status lewat warna pita; ikut dibacakan pembaca layar. Default `active`. */
	tone?: DayTileTone;
	/** @deprecated pakai `tone="done"`. */
	muted?: boolean;
	/** Zona waktu tampilan. Default WIB. */
	timeZone?: string;
	className?: string;
}

export function DayTile({
	date,
	size = "md",
	tone: toneProp,
	muted: mutedProp = false,
	timeZone = "Asia/Jakarta",
	className,
}: DayTileProps) {
	const tone: DayTileTone = toneProp ?? (mutedProp ? "done" : "active");
	const muted = tone === "done";
	const d = typeof date === "string" ? new Date(date) : date;
	const { month, day, weekday, full } = calendarParts(d, timeZone);
	return (
		<span
			role="img"
			aria-label={`${TONE_LABEL[tone]}, ${full}`}
			className={cn(
				"flex shrink-0 flex-col overflow-hidden bg-[var(--rs-surface)] text-center shadow-[var(--rs-shadow-ctl)]",
				size === "md" ? "w-14 rounded-rs-md" : "w-12 rounded-rs-sm",
				className,
			)}
		>
			<span className={cn("rs-text-eyebrow py-0.5", TONE_STRIP[tone])}>
				{month}
			</span>
			<span
				className={cn(
					size === "md" ? "rs-text-section pt-1" : "rs-text-title pt-0.5",
					"rs-tabular",
					muted ? "text-[var(--rs-ink-muted)]" : "text-[var(--rs-ink)]",
				)}
			>
				{day}
			</span>
			<span
				className={cn(
					"rs-text-eyebrow",
					size === "md" ? "pb-1.5" : "pb-1",
					muted ? "text-[var(--rs-ink-subtle)]" : "text-[var(--rs-ink-muted)]",
				)}
			>
				{weekday}
			</span>
		</span>
	);
}

/* ------------------------------------------------------------------ */
/* ScheduleRow: satu baris jadwal di dalam kartu.                      */
/* ------------------------------------------------------------------ */

export interface ScheduleRowProps {
	/** Tanggal mulai; tampil sebagai ubin kalender. Jam masuk ke `meta`. */
	date: Date | string;
	title: React.ReactNode;
	/** Badge status, tampil di baris kedua sebelum meta. */
	status?: React.ReactNode;
	/** Keterangan satu baris: jam (19.00–21.00) atau waktu relatif. Jangan ulangi tanggal. */
	meta?: React.ReactNode;
	/** Redupkan baris (mis. kegiatan selesai). */
	muted?: boolean;
	size?: "sm" | "md";
	/** Status lewat warna ubin kalender. Default: `done` bila `muted`, selain itu `active`. */
	tone?: DayTileTone;
	/** Aksi utama: seluruh baris bisa diklik. */
	onOpen?: () => void;
	/** Label pil aksi saat baris cukup lebar (≥480px). Default "Buka". */
	openLabel?: string;
	/** Isi rincian yang bisa dibuka-tutup lewat tombol ⌄. */
	details?: React.ReactNode;
	expanded?: boolean;
	defaultExpanded?: boolean;
	onExpandedChange?: (expanded: boolean) => void;
	className?: string;
	"data-testid"?: string;
}

/**
 * Baris jadwal reusable: ubin kalender (bulan · tanggal · hari), judul (maks. 2 baris), lalu status + meta
 * dalam satu baris. Lebar sempit: seluruh baris = tombol, ikon › di kanan.
 * Lebar ≥480px: pil "Buka ›". Hover melebar sampai tepi kartu lewat
 * `.rs-row-bleed` (membaca `--rs-card-pad` dari kartu induk).
 */
export function ScheduleRow({
	date,
	title,
	status,
	meta,
	muted = false,
	size = "md",
	tone,
	onOpen,
	openLabel = "Buka",
	details,
	expanded,
	defaultExpanded = false,
	onExpandedChange,
	className,
	"data-testid": testId,
}: ScheduleRowProps) {
	const [innerOpen, setInnerOpen] = React.useState(defaultExpanded);
	const open = expanded ?? innerOpen;
	const detailsId = React.useId();
	const titleText = typeof title === "string" ? title : undefined;

	const toggle = () => {
		const next = !open;
		if (expanded === undefined) setInnerOpen(next);
		onExpandedChange?.(next);
	};

	return (
		<article
			data-testid={testId}
			className={cn(
				"@container/row rs-row-bleed transition-colors duration-[var(--rs-dur-fast)]",
				onOpen && "hover:bg-[var(--rs-surface-2)]/70",
				open && details && "bg-[var(--rs-surface-2)]/50",
				className,
			)}
		>
			<div
				className={cn(
					"flex items-center gap-2 border-[var(--rs-line)] [article+article>&]:border-t",
					size === "md" ? "py-3" : "py-2",
				)}
			>
				<button
					type="button"
					onClick={onOpen}
					disabled={!onOpen}
					className="group grid min-w-0 flex-1 cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 text-left disabled:cursor-default"
				>
					<DayTile
						date={date}
						size={size}
						tone={tone ?? (muted ? "done" : "active")}
					/>
					<span className="grid min-w-0 gap-1">
						<strong
							className={cn(
								size === "md" ? "rs-text-title" : "rs-text-item",
								"line-clamp-2",
								muted ? "text-[var(--rs-ink-muted)]" : "text-[var(--rs-ink)]",
							)}
						>
							{title}
						</strong>
						{(status || meta) && (
							<span className="rs-text-meta flex min-w-0 items-center gap-2 text-[var(--rs-ink-muted)]">
								{status && (
									<span className="inline-flex shrink-0">{status}</span>
								)}
								{meta && <span className="min-w-0 truncate">{meta}</span>}
							</span>
						)}
					</span>
					{onOpen && (
						<span aria-hidden="true" className="flex items-center">
							<span className="rs-text-action @min-[480px]/row:inline-flex hidden min-h-9 items-center rounded-rs-full bg-[var(--rs-glass-bg-thick)] px-3.5 text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl transition-colors group-hover:bg-[var(--rs-brand-tint)]">
								{openLabel}
							</span>
							{!details && (
								<CaretRight
									size={16}
									weight="bold"
									className="@min-[480px]/row:hidden text-[var(--rs-ink-subtle)] transition-transform group-hover:translate-x-0.5"
								/>
							)}
						</span>
					)}
				</button>
				{details && (
					<button
						type="button"
						aria-expanded={open}
						aria-controls={detailsId}
						aria-label={
							open
								? `Sembunyikan rincian${titleText ? ` ${titleText}` : ""}`
								: `Lihat rincian${titleText ? ` ${titleText}` : ""}`
						}
						onClick={toggle}
						className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-rs-full @min-[480px]/row:bg-[var(--rs-glass-bg-thick)] text-[var(--rs-ink-muted)] @min-[480px]/row:shadow-[var(--rs-shadow-ctl)] @min-[480px]/row:backdrop-blur-xl transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] hover:text-[var(--rs-brand-ink)] active:scale-[0.94]"
					>
						<CaretDown
							size={15}
							weight="bold"
							aria-hidden="true"
							className={cn(
								"transition-transform duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
								open && "rotate-180",
							)}
						/>
					</button>
				)}
			</div>
			{details && open && (
				<div
					id={detailsId}
					className={cn(
						"pb-3.5",
						size === "md"
							? "@min-[480px]/row:pl-[4.25rem]"
							: "@min-[480px]/row:pl-[3.75rem]",
					)}
				>
					{details}
				</div>
			)}
		</article>
	);
}
