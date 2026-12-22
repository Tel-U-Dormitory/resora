"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import type * as React from "react";
import { cn } from "../lib/utils";
import { Tooltip } from "./tooltip";

export interface IconButtonProps {
	/** Label: tooltip kaca + aria-label. Wajib, tombol ini tanpa teks. */
	label: string;
	icon: React.ReactNode;
	onClick?: () => void;
	/** `brand` = aksi utama panel (merah), `danger` = aksi tak terbalik, `quiet` = ikon polos tanpa kaca (info di samping judul). */
	tone?: "neutral" | "brand" | "danger" | "quiet";
	/** Menampilkan spinner dan menonaktifkan tombol. */
	busy?: boolean;
	disabled?: boolean;
	side?: "top" | "bottom" | "left" | "right";
	className?: string;
	testId?: string;
}

/**
 * Tombol ikon kaca bulat 40px untuk aksi panel (tampilkan, jeda, akhiri, salin).
 * Sudah membungkus `Tooltip`; di dalam deretan ikon taruh `TooltipGroup`.
 */
export function IconButton({
	label,
	icon,
	onClick,
	tone = "neutral",
	busy = false,
	disabled = false,
	side,
	className,
	testId,
}: IconButtonProps) {
	return (
		<Tooltip label={label} side={side}>
			<button
				type="button"
				aria-label={label}
				disabled={busy || disabled}
				aria-busy={busy || undefined}
				onClick={onClick}
				data-testid={testId}
				className={cn(
					"inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-rs-full transition-[transform,background-color] duration-[var(--rs-dur-press)] active:scale-[0.94] disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-wait",
					tone === "quiet" &&
						"text-[var(--rs-ink-muted)] hover:bg-[var(--rs-surface-2)]",
					tone === "brand" &&
						"bg-[var(--rs-btn-primary-bg)] text-[var(--rs-btn-primary-fg)] shadow-[var(--rs-glass-highlight),var(--rs-shadow-logo)] backdrop-blur-xl hover:brightness-105",
					(tone === "neutral" || tone === "danger") &&
						"bg-[var(--rs-glass-bg-thick)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl hover:bg-[var(--rs-surface)]",
					tone === "danger"
						? "text-[var(--rs-danger-ink)]"
						: tone === "neutral" && "text-[var(--rs-ink)]",
					className,
				)}
			>
				{busy ? <ArrowClockwise size={18} className="animate-spin" /> : icon}
			</button>
		</Tooltip>
	);
}
