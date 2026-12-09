"use client";

import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@resora/ui/components/popover";
import { Info } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Inline contextual tip icon (ⓘ). Opens on hover/focus (desktop) and tap (mobile)
 * so titles and toolbars stay uncluttered while important rules remain one hover/tap away.
 */
export function InfoTip({
	content,
	children,
	label = "Informasi",
	side = "top",
	align = "center",
}: {
	content?: ReactNode;
	children?: ReactNode;
	label?: string;
	side?: "top" | "bottom" | "left" | "right";
	align?: "start" | "center" | "end";
}) {
	const body = children ?? content;
	if (!body) return null;

	return (
		<Popover>
			<PopoverTrigger
				openOnHover
				delay={160}
				closeDelay={120}
				aria-label={label}
				onClick={(e) => e.stopPropagation()}
				className="relative inline-flex size-5 shrink-0 items-center justify-center rounded-full text-text-secondary transition-colors after:absolute after:-inset-2 after:content-[''] hover:bg-primary-tint hover:text-primary-text focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2"
			>
				<Info className="size-3.5" aria-hidden="true" />
			</PopoverTrigger>
			<PopoverContent
				side={side}
				align={align}
				sideOffset={6}
				className="w-72 rounded-xl border border-border bg-surface p-3 font-normal text-caption text-foreground leading-relaxed shadow-[var(--elevation-overlay)] ring-0"
			>
				{body}
			</PopoverContent>
		</Popover>
	);
}
