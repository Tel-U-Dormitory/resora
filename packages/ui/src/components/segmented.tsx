"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

const segmentedListVariants = cva(
	"relative inline-flex items-center rounded-rs-full bg-[var(--rs-seg-track-bg)] p-1",
	{
		variants: {
			fullWidth: {
				true: "w-full",
				false: "max-w-full overflow-x-auto",
			},
		},
		defaultVariants: {
			fullWidth: false,
		},
	},
);

export interface SegmentedOption<T extends string = string> {
	value: T;
	label: string;
	icon?: React.ReactNode;
	badge?: number;
	disabled?: boolean;
}

export interface SegmentedProps<T extends string = string>
	extends VariantProps<typeof segmentedListVariants> {
	value: T;
	onValueChange: (value: T, origin?: { x: number; y: number }) => void;
	options: readonly SegmentedOption<T>[];
	ariaLabel: string;
	className?: string;
}

export function Segmented<T extends string = string>({
	value,
	onValueChange,
	options,
	ariaLabel,
	fullWidth,
	className,
}: SegmentedProps<T>) {
	const lastOriginRef = React.useRef<{ x: number; y: number } | undefined>(
		undefined,
	);

	return (
		<BaseTabs.Root
			value={value}
			onValueChange={(next) => {
				const origin = lastOriginRef.current;
				lastOriginRef.current = undefined;
				onValueChange(next as T, origin);
			}}
			className={cn(
				fullWidth ? "w-full" : "inline-block max-w-full",
				className,
			)}
		>
			<BaseTabs.List
				aria-label={ariaLabel}
				className={segmentedListVariants({ fullWidth })}
			>
				<BaseTabs.Indicator
					className={cn(
						"pointer-events-none absolute top-1 bottom-1 left-0 z-0 rounded-rs-full",
						"bg-[var(--rs-seg-pill-bg)] shadow-[var(--rs-seg-pill-shadow)]",
						"transition-[transform,width] duration-[var(--rs-dur-base)] ease-[var(--rs-ease-out)]",
						"w-[var(--active-tab-width)] translate-x-[var(--active-tab-left)]",
					)}
				/>
				{options.map((option) => (
					<BaseTabs.Tab
						key={option.value}
						value={option.value}
						disabled={option.disabled}
						onClick={(event) => {
							const rect = event.currentTarget.getBoundingClientRect();
							lastOriginRef.current = {
								x: rect.left + rect.width / 2,
								y: rect.top + rect.height / 2,
							};
						}}
						className={cn(
							"relative z-10 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-rs-full px-4",
							"rs-text-footnote cursor-pointer select-none whitespace-nowrap",
							"text-[var(--rs-seg-fg)] data-[active]:font-bold data-[active]:text-[var(--rs-seg-active-fg)]",
							"transition-colors duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
							"disabled:pointer-events-none disabled:opacity-45",
							fullWidth && "flex-1",
						)}
					>
						{option.icon && (
							<span className="inline-flex shrink-0" aria-hidden="true">
								{option.icon}
							</span>
						)}
						<span>{option.label}</span>
						{typeof option.badge === "number" && (
							<span className="rs-tabular rounded-rs-full bg-[var(--rs-brand-tint)] px-1.5 py-0.5 text-[var(--rs-brand-ink)]">
								{option.badge}
							</span>
						)}
					</BaseTabs.Tab>
				))}
			</BaseTabs.List>
		</BaseTabs.Root>
	);
}
