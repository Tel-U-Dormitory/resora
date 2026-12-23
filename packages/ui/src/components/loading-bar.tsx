"use client";

import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface LoadingBarProps {
	/** Kalimat singkat apa yang sedang dimuat, mis. "Memuat rekap penilaian". */
	label: string;
	className?: string;
}

/** Batas perkiraan: 100% baru tercapai saat konten menggantikan kerangka. */
const CEILING = 95;

const TICK_MS = 120;

/**
 * Kerangka bisa berganti (kerangka halaman → kerangka panel) dengan label yang
 * sama. Progres terakhir diingat sebentar agar bar tidak mulai lagi dari 1%.
 */
const lastProgress = new Map<string, { value: number; at: number }>();

function initialProgress(label: string) {
	const last = lastProgress.get(label);
	return last && Date.now() - last.at < 3_000 ? last.value : 1;
}

/**
 * Bar progres muat 1–100% + label, di atas kerangka di dalam kartu yang sedang
 * memuat. Server tidak melaporkan progres unduhan, jadi angkanya perkiraan:
 * naik cepat lalu melambat mendekati 95%, dan konten yang selesai dimuat
 * menggantikan kerangka (setara 100%).
 */
export function LoadingBar({ label, className }: LoadingBarProps) {
	const [progress, setProgress] = React.useState(() => initialProgress(label));

	React.useEffect(() => {
		const id = window.setInterval(() => {
			setProgress((value) => {
				const next = Math.min(
					CEILING,
					value + Math.max(0.3, (CEILING - value) * 0.07),
				);
				lastProgress.set(label, { value: next, at: Date.now() });
				return next;
			});
		}, TICK_MS);
		return () => window.clearInterval(id);
	}, [label]);

	const pct = Math.round(progress);

	return (
		<div
			className={cn("flex flex-col gap-2", className)}
			data-testid="loading-bar"
		>
			<div className="flex items-baseline justify-between gap-3">
				<p className="rs-text-caption text-[var(--rs-ink-muted)]">{label}…</p>
				<span
					className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]"
					data-testid="loading-bar-value"
				>
					{pct}%
				</span>
			</div>
			<span
				role="progressbar"
				aria-label={label}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={pct}
				className="relative block h-1.5 w-full overflow-hidden rounded-rs-full bg-[var(--rs-line)]"
			>
				<span
					className="absolute inset-y-0 left-0 block rounded-rs-full bg-[var(--rs-accent)] transition-[width] duration-150 ease-out motion-reduce:transition-none"
					style={{ width: `${pct}%` }}
				/>
			</span>
		</div>
	);
}
