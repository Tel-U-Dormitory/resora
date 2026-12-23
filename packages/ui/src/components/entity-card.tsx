"use client";

import { Card } from "@resora/ui/components/card";
import { StatusDot } from "@resora/ui/components/status-dot";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";
import type { StatusTone } from "./status-dot";

export interface EntityCardProps {
	title: React.ReactNode;
	/** Angka/teks utama di kanan atas (nilai, jumlah). */
	metric?: React.ReactNode;
	/** Satu baris keterangan di bawah judul. */
	meta?: React.ReactNode;
	status?: { tone: StatusTone; label: React.ReactNode };
	/** Elemen tambahan di kanan baris status (badge, menu ⋯). */
	trailing?: React.ReactNode;
	/** Isi tambahan di antara judul dan status (progress, indikator). */
	children?: React.ReactNode;
	onPress?: () => void;
	pressLabel?: string;
	className?: string;
	"data-testid"?: string;
}

/**
 * Kartu entitas ringkas untuk grid bento: judul (maks 2 baris), metrik kanan,
 * meta, isi opsional, lalu status. Dipakai Penilaian (kegiatan, triwulan) dan
 * Kepanitiaan (daftar, jabatan).
 */
export function EntityCard({
	title,
	metric,
	meta,
	status,
	trailing,
	children,
	onPress,
	pressLabel,
	className,
	"data-testid": testId,
}: EntityCardProps) {
	const body = (
		<>
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<p className="rs-text-item line-clamp-2 text-[var(--rs-ink)]">
						{title}
					</p>
					{meta && (
						<p className="rs-text-meta rs-tabular mt-0.5 text-[var(--rs-ink-muted)]">
							{meta}
						</p>
					)}
				</div>
				{metric !== undefined && (
					<span className="rs-text-title rs-tabular shrink-0 text-[var(--rs-ink)]">
						{metric}
					</span>
				)}
				{!status && trailing && (
					<div className="relative z-10 shrink-0">{trailing}</div>
				)}
			</div>
			{children}
			{status && (
				<div className="mt-auto flex min-h-6 items-center justify-between gap-2">
					{status ? (
						<StatusDot
							tone={status.tone}
							label={status.label}
							className="rs-text-meta text-[var(--rs-ink-muted)]"
						/>
					) : (
						<span />
					)}
					{trailing && <div className="relative z-10">{trailing}</div>}
				</div>
			)}
		</>
	);
	return (
		<Card
			as="article"
			interactive={Boolean(onPress)}
			className={cn("relative flex min-w-0 flex-col gap-3", className)}
			data-testid={testId}
		>
			{body}
			{onPress && (
				<button
					type="button"
					aria-label={
						pressLabel ?? (typeof title === "string" ? title : undefined)
					}
					onClick={onPress}
					className="absolute inset-0 cursor-pointer rounded-[inherit] focus-visible:outline-2 focus-visible:outline-[var(--rs-focus-color)]"
				/>
			)}
		</Card>
	);
}
