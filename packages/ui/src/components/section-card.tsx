"use client";

import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export type SectionCardTone = keyof typeof TONE;

export interface SectionHeadingProps {
	title: React.ReactNode;
	/** Jumlah kecil di samping judul; disembunyikan bila 0. */
	count?: number;
	/** Satu baris keterangan di bawah judul. */
	meta?: React.ReactNode;
	/** Tautan teks, badge, atau menu ⋯ di kanan. */
	trailing?: React.ReactNode;
	as?: "h2" | "h3";
	className?: string;
}

export interface SectionCardProps
	extends Omit<React.HTMLAttributes<HTMLElement>, "title"> {
	/** Judul bagian; kosongkan bila kartu tidak berjudul. */
	title?: React.ReactNode;
	count?: number;
	meta?: React.ReactNode;
	trailing?: React.ReactNode;
	tone?: SectionCardTone;
	as?: "section" | "div" | "article";
}

/** Latar kartu bagian; sama dengan kartu Beranda. */
const TONE = {
	glass: "",
	pink: "bg-[image:var(--rs-tile-pink)]",
	peach: "bg-[image:var(--rs-tile-mint)]",
	amber: "bg-[image:var(--rs-tile-blue)]",
	rose: "bg-[image:var(--rs-spot-section-bg)]",
} as const;

/** Judul kartu bagian ala Beranda: judul, hitungan, aksi kanan. */
export function SectionHeading({
	title,
	count,
	meta,
	trailing,
	as: Heading = "h2",
	className,
}: SectionHeadingProps) {
	return (
		<div className={cn("mb-3.5 flex min-h-8.5 items-start gap-2", className)}>
			<div className="min-w-0 flex-1">
				<div className="flex min-h-8.5 items-center gap-2">
					<Heading className="rs-text-card-title text-[var(--rs-ink)]">
						{title}
					</Heading>
					{count !== undefined && count > 0 && (
						<span className="rs-text-action rs-tabular inline-grid h-6 min-w-6 place-items-center rounded-rs-full bg-[var(--rs-brand-tint)] px-1.5 text-[var(--rs-brand-ink)]">
							{count}
						</span>
					)}
				</div>
				{meta && (
					<div className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
						{meta}
					</div>
				)}
			</div>
			{trailing && (
				<div className="flex shrink-0 items-center gap-1">{trailing}</div>
			)}
		</div>
	);
}

/**
 * Kartu bagian ala Beranda: kaca bening `rounded-rs-xl`, padding mengikuti lebar
 * wadah (`@container`), judul + hitungan + aksi kanan. Satu kartu = satu topik.
 */
export function SectionCard({
	title,
	count,
	meta,
	trailing,
	tone = "glass",
	as: Tag = "section",
	className,
	children,
	...props
}: SectionCardProps) {
	return (
		<Tag
			className={cn(
				"min-w-0 rounded-rs-xl bg-[var(--rs-glass-card-bg)] p-[var(--rs-card-pad)] shadow-[var(--rs-shadow-1)] backdrop-blur-xl @min-[600px]:[--rs-card-pad:1.375rem] [--rs-card-pad:1.125rem]",
				TONE[tone],
				className,
			)}
			{...props}
		>
			{title !== undefined && (
				<SectionHeading
					title={title}
					count={count}
					meta={meta}
					trailing={trailing}
				/>
			)}
			{children}
		</Tag>
	);
}
