"use client";

import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export type StatusTone = "success" | "warning" | "info" | "neutral" | "danger";

export interface StatusDotProps {
	tone: StatusTone;
	/** Teks status. Tanpa label hanya titik (beri konteks lewat teks di sekitarnya). */
	label?: React.ReactNode;
	className?: string;
	"data-testid"?: string;
}

const DOT: Record<StatusTone, string> = {
	success: "bg-[var(--rs-success-ink)]",
	warning: "bg-[var(--rs-warning-ink)]",
	info: "bg-[var(--rs-info-ink)]",
	neutral: "bg-[var(--rs-ink-subtle)]",
	danger: "bg-[var(--rs-danger-ink)]",
};

/**
 * Status ringkas: titik berwarna + teks. Dipakai satu kali per baris/kartu
 * sebagai pengganti badge di layar sempit (16-IA-UI-Kepanitiaan §6).
 */
export function StatusDot({
	tone,
	label,
	className,
	"data-testid": testId,
}: StatusDotProps) {
	return (
		<span
			className={cn("inline-flex min-w-0 items-center gap-1.5", className)}
			data-testid={testId}
		>
			<span
				aria-hidden="true"
				className={cn("inline-block size-2 shrink-0 rounded-full", DOT[tone])}
			/>
			{label !== undefined && (
				<span className="rs-tabular min-w-0 truncate">{label}</span>
			)}
		</span>
	);
}
