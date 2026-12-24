"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { useLiquidGlassDrag } from "@resora/ui/lib/use-liquid-glass";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

export interface SegmentedOption<T extends string = string> {
	value: T;
	label: string;
	icon?: React.ReactNode;
	badge?: number;
	disabled?: boolean;
	testId?: string;
}

export interface SegmentedProps<T extends string = string>
	extends VariantProps<typeof segmentedListVariants> {
	value: T;
	onValueChange: (value: T, origin?: { x: number; y: number }) => void;
	options: readonly SegmentedOption<T>[];
	ariaLabel: string;
	/** "default" renders label (+ optional icon); "icon" renders compact EISD circular icon buttons */
	size?: "default" | "icon";
	className?: string;
	listClassName?: string;
}

const segmentedListVariants = cva(
	"relative inline-flex touch-pan-y select-none items-center overflow-visible rounded-rs-full bg-[var(--rs-seg-track-bg)] p-1 shadow-[var(--rs-seg-track-shadow)]",
	{
		variants: {
			fullWidth: {
				/* true = selalu penuh; false = penuh di HP, selebar isi di ≥768px */
				true: "w-full",
				false: "w-full md:w-auto md:max-w-full",
			},
		},
		defaultVariants: {
			fullWidth: false,
		},
	},
);

/**
 * EISD-exact reusable Segmented / Tab control with WebGL2 refractive Liquid-Glass droplet:
 * - Tap switches immediately with smooth sliding pill
 * - Hold (>=200ms) or drag (>=10px) lifts the real refractive + chromatic-dispersion
 *   droplet bulging above & below the bar, follows finger smoothly, and snaps to nearest tab.
 */
export function Segmented<T extends string = string>({
	value,
	onValueChange,
	options,
	ariaLabel,
	fullWidth,
	size = "default",
	className,
	listClassName,
}: SegmentedProps<T>) {
	const lastOriginRef = React.useRef<{ x: number; y: number } | undefined>(
		undefined,
	);
	const optionIds = React.useMemo(
		() => options.map((opt) => opt.value),
		[options],
	);

	const {
		trackRef,
		setItemRef,
		pillBounds,
		isLensActive,
		lensReady,
		fallbackPos,
		displayedId,
		suppressClickRef,
		lensCanvas,
		trackHandlers,
	} = useLiquidGlassDrag({
		ids: optionIds,
		activeId: value,
		axis: "x",
		trackPadding: 4,
		onSelect: (id, origin) => {
			onValueChange(id as T, origin);
		},
	});

	const activeRect = fallbackPos ?? pillBounds;

	return (
		<BaseTabs.Root
			value={value}
			onValueChange={(next) => {
				if (suppressClickRef.current) return;
				const origin = lastOriginRef.current;
				lastOriginRef.current = undefined;
				onValueChange(next as T, origin);
			}}
			className={cn(
				fullWidth
					? "w-full"
					: "block w-full md:inline-block md:w-auto md:max-w-full",
				className,
			)}
		>
			<BaseTabs.List
				ref={trackRef}
				aria-label={ariaLabel}
				data-glass-dragging={isLensActive ? "true" : "false"}
				{...trackHandlers}
				className={cn(segmentedListVariants({ fullWidth }), listClassName)}
			>
				{activeRect && (
					<span
						aria-hidden="true"
						data-glass-skip=""
						data-testid="segmented-glass-pill"
						style={{
							transform: `translateX(${activeRect.left}px)`,
							width: `${activeRect.width}px`,
							opacity: lensReady && !fallbackPos ? 0 : 1,
						}}
						className={cn(
							"pointer-events-none absolute top-1 bottom-1 left-0 z-0 rounded-rs-full",
							fallbackPos
								? "rs-glass-lens-active transition-[transform,width] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]"
								: "bg-[var(--rs-seg-pill-bg)] shadow-[var(--rs-seg-pill-shadow)] transition-[transform,width,opacity] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-standard)]",
						)}
					/>
				)}
				{options.map((option) => {
					const isPreviewActive = option.value === displayedId;
					return (
						<BaseTabs.Tab
							key={option.value}
							ref={setItemRef(option.value)}
							value={option.value}
							disabled={option.disabled}
							aria-label={size === "icon" ? option.label : undefined}
							data-testid={option.testId}
							onClick={(event) => {
								if (suppressClickRef.current) {
									event.preventDefault();
									return;
								}
								const rect = event.currentTarget.getBoundingClientRect();
								lastOriginRef.current = {
									x: rect.left + rect.width / 2,
									y: rect.top + rect.height / 2,
								};
							}}
							className={cn(
								"relative z-10 inline-flex items-center justify-center rounded-rs-full",
								size === "icon"
									? "size-9 min-h-9 min-w-9 p-0"
									: cn(
											"min-h-10.5 gap-1.5",
											/* Lima tab harus muat di HP tanpa keluar dari track. */
											options.length >= 5 ? "px-1.5 md:px-4" : "px-4",
										),
								"rs-text-chip cursor-pointer select-none whitespace-nowrap",
								"transition-[color,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
								"disabled:pointer-events-none disabled:opacity-45",
								isPreviewActive
									? "rs-text-chip-current text-[var(--rs-seg-active-fg)]"
									: "text-[var(--rs-seg-fg)] hover:text-[var(--rs-ink)]",
								size !== "icon" &&
									(fullWidth ? "flex-1" : "flex-1 md:flex-none"),
							)}
						>
							{option.icon && (
								<span className="inline-flex shrink-0" aria-hidden="true">
									{option.icon}
								</span>
							)}
							{size !== "icon" && <span>{option.label}</span>}
							{size !== "icon" && typeof option.badge === "number" && (
								<span className="rs-tabular rounded-rs-full bg-[var(--rs-brand-tint)] px-1.5 py-0.5 text-[var(--rs-brand-ink)]">
									{option.badge}
								</span>
							)}
						</BaseTabs.Tab>
					);
				})}
				{lensCanvas}
			</BaseTabs.List>
		</BaseTabs.Root>
	);
}
