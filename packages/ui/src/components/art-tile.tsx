"use client";

import type * as React from "react";
import { cn } from "../lib/utils";

const TONE = {
	pink: "var(--rs-tile-pink)",
	peach: "var(--rs-tile-mint)",
	amber: "var(--rs-tile-blue)",
} as const;

export interface ArtTileProps
	extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "title"> {
	title: React.ReactNode;
	/** Status singkat (mis. "3 belum diisi"). */
	status?: React.ReactNode;
	/** Ilustrasi SVG merek (`/assets/tile-*.svg`). */
	art: string;
	tone?: keyof typeof TONE;
	/** `row`: ilustrasi di kanan, untuk daftar ubin di HP. */
	layout?: "stack" | "row";
	/** Isi tambahan di bawah status (mis. `ProgressBar`). */
	children?: React.ReactNode;
}

/**
 * Ubin akses cepat ala Beranda: judul + status di atas, ilustrasi SVG di bawah
 * (atau kanan pada `layout="row"`). Seluruh ubin bisa ditekan.
 */
export function ArtTile({
	title,
	status,
	art,
	tone = "pink",
	layout = "stack",
	className,
	children,
	type = "button",
	...props
}: ArtTileProps) {
	return (
		<button
			type={type}
			style={{ backgroundImage: TONE[tone] }}
			className={cn(
				"group relative flex min-w-0 cursor-pointer overflow-hidden rounded-rs-lg bg-[var(--rs-glass-card-bg)] text-left shadow-[var(--rs-shadow-1)] transition-[box-shadow,transform] duration-[var(--rs-dur-fast)] hover:shadow-[var(--rs-shadow-2)] active:scale-[0.98] disabled:cursor-default disabled:opacity-60",
				layout === "stack"
					? "min-h-38 flex-col justify-between gap-1.5 px-3.5 pt-3.5"
					: "min-h-20 items-center gap-3 py-3 pr-2 pl-3.5",
				className,
			)}
			{...props}
		>
			<span className="grid min-w-0 flex-1 gap-0.5">
				<strong className="rs-text-title text-[var(--rs-ink)]">{title}</strong>
				{status && (
					<small className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						{status}
					</small>
				)}
				{children}
			</span>
			<img
				src={art}
				alt=""
				aria-hidden="true"
				className={cn(
					"w-auto shrink-0 object-contain transition-transform duration-[var(--rs-dur-fast)] group-hover:-translate-y-0.5",
					layout === "stack" ? "h-24 self-center" : "h-16",
				)}
			/>
		</button>
	);
}
