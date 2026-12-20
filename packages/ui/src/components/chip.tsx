"use client";

import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { Check } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

/**
 * Filter chip (05 §3 & §6): 36px visual height with 44px touch target hit area.
 */
export const chipVariants = cva(
	[
		"rs-text-chip relative inline-flex h-9 items-center gap-1.5 rounded-rs-full px-3.5",
		"transition-[background-color,color,border-color,transform] duration-[var(--rs-dur-instant)] ease-[var(--rs-ease-standard)]",
		"cursor-pointer whitespace-nowrap active:scale-[0.97]",
		"disabled:pointer-events-none disabled:opacity-45",
		/* 44px vertical touch target (05 §3 & 11 F-2) */
		"before:absolute before:inset-x-0 before:-inset-y-1 before:content-['']",
	],
	{
		variants: {
			selected: {
				true: "bg-[var(--rs-chip-active-bg)] text-[var(--rs-chip-active-fg)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl",
				false:
					"bg-[var(--rs-glass-bg-thick)] text-[var(--rs-chip-fg)] shadow-[var(--rs-shadow-ctl)] backdrop-blur-xl hover:bg-[var(--rs-brand-tint-2)]",
			},
		},
		defaultVariants: {
			selected: false,
		},
	},
);

export interface ChipProps
	extends Omit<
			React.ComponentPropsWithoutRef<typeof BaseToggle>,
			"className" | "pressed" | "onPressedChange"
		>,
		VariantProps<typeof chipVariants> {
	count?: number;
	onSelectedChange?: (selected: boolean) => void;
	className?: string;
	children: React.ReactNode;
}

export function Chip({
	selected = false,
	count,
	onSelectedChange,
	className,
	children,
	...props
}: ChipProps) {
	return (
		<BaseToggle
			pressed={Boolean(selected)}
			onPressedChange={onSelectedChange}
			className={cn(chipVariants({ selected }), className)}
			{...props}
		>
			{selected && (
				<Check
					size={14}
					weight="bold"
					className="shrink-0"
					aria-hidden="true"
				/>
			)}
			<span>{children}</span>
			{typeof count === "number" && (
				<span className="rs-tabular rounded-rs-full bg-[var(--rs-surface-2)] px-1.5 py-0.5 text-[var(--rs-ink-muted)]">
					{count}
				</span>
			)}
		</BaseToggle>
	);
}
