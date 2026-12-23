"use client";

import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface TooltipProps {
	/** Teks tooltip. Untuk tombol ikon, beri juga `aria-label` yang sama. */
	label: React.ReactNode;
	/** Satu elemen pemicu (tombol/tautan) yang meneruskan ref & props. */
	children: React.ReactElement;
	side?: "top" | "bottom" | "left" | "right";
	/** Jeda sebelum tampil (ms). Antar-tooltip dalam satu Provider langsung. */
	delay?: number;
	disabled?: boolean;
	className?: string;
}

/**
 * Tooltip kaca RESORA: pil kaca tebal (blur + rim cahaya, tanpa garis tepi)
 * tanpa panah (seperti macOS), muncul dengan fade + skala halus seperti Apple.
 * Tidak muncul di layar sentuh; label tetap dibaca lewat aria-label.
 */
export function Tooltip({
	label,
	children,
	side = "top",
	delay = 350,
	disabled = false,
	className,
}: TooltipProps) {
	if (disabled) return children;
	return (
		<BaseTooltip.Root>
			<BaseTooltip.Trigger delay={delay} render={children} />
			<BaseTooltip.Portal>
				<BaseTooltip.Positioner side={side} sideOffset={8} className="z-[90]">
					<BaseTooltip.Popup
						className={cn(
							"rs-text-meta max-w-60 origin-(--transform-origin) rounded-rs-full bg-[var(--rs-glass-bg-thick)] px-3 py-1.5 text-center text-[var(--rs-ink)] shadow-[var(--rs-shadow-2)] backdrop-blur-2xl backdrop-saturate-150",
							"transition-[opacity,transform] duration-150 ease-out motion-reduce:transition-none",
							"data-[ending-style]:scale-95 data-[starting-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0",
							className,
						)}
					>
						{label}
					</BaseTooltip.Popup>
				</BaseTooltip.Positioner>
			</BaseTooltip.Portal>
		</BaseTooltip.Root>
	);
}

/** Bungkus sekelompok tooltip agar berpindah antar-ikon tanpa jeda. */
export const TooltipGroup = BaseTooltip.Provider;
