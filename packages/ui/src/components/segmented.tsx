"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";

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
	badge?: number;
	disabled?: boolean;
}

export interface SegmentedProps<T extends string = string>
	extends VariantProps<typeof segmentedListVariants> {
	value: T;
	onValueChange: (value: T) => void;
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
	return (
		<BaseTabs.Root
			value={value}
			onValueChange={(next) => onValueChange(next as T)}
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
						className={cn(
							"relative z-10 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-rs-full px-4",
							"rs-text-footnote cursor-pointer select-none whitespace-nowrap",
							"text-[var(--rs-seg-fg)] data-[active]:font-bold data-[active]:text-[var(--rs-seg-active-fg)]",
							"transition-colors duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
							"disabled:pointer-events-none disabled:opacity-45",
							fullWidth && "flex-1",
						)}
					>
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
