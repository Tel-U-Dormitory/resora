"use client";

import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { useGlassPillDrag } from "@resora/ui/lib/use-glass-pill";
import { cn } from "@resora/ui/lib/utils";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

const segmentedListVariants = cva(
	"relative inline-flex touch-none select-none items-center rounded-rs-full bg-[var(--rs-seg-track-bg)] p-1",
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

/**
 * EISD-exact Segmented / Tab control with shared hold+drag liquid-glass pill:
 * - Tap switches immediately with smooth sliding pill
 * - Hold (>=100ms) or drag (>=4px) lifts a clear luminous glass droplet behind tabs
 *   (z-0 so labels & icons remain 100% readable) and snaps to the nearest tab on release.
 */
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
	const optionIds = React.useMemo(
		() => options.map((opt) => opt.value),
		[options],
	);

	const {
		trackRef,
		setItemRef,
		pillRect,
		lensState,
		displayedId,
		suppressClickRef,
		trackHandlers,
	} = useGlassPillDrag({
		ids: optionIds,
		activeId: value,
		trackPadding: 4,
		onSelect: (id, origin) => {
			onValueChange(id as T, origin);
		},
	});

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
				fullWidth ? "w-full" : "inline-block max-w-full",
				className,
			)}
		>
			<BaseTabs.List
				ref={trackRef}
				aria-label={ariaLabel}
				data-glass-dragging={lensState?.active ? "true" : "false"}
				{...trackHandlers}
				className={segmentedListVariants({ fullWidth })}
			>
				{(lensState || pillRect) && (
					<span
						aria-hidden="true"
						data-testid="segmented-glass-pill"
						style={{
							transform: lensState?.active
								? `translateX(${lensState.left}px) scaleX(1.06) scaleY(1.18)`
								: `translateX(${pillRect?.left ?? 0}px) scale(1)`,
							width: `${lensState?.active ? lensState.width : (pillRect?.width ?? 0)}px`,
						}}
						className={cn(
							"pointer-events-none absolute top-1 bottom-1 left-0 z-0 rounded-rs-full",
							lensState?.active
								? "rs-glass-lens-active transition-[transform,width] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]"
								: "bg-[var(--rs-seg-pill-bg)] shadow-[var(--rs-seg-pill-shadow)] transition-[transform,width] duration-[var(--rs-dur-base)] ease-[var(--rs-ease-out)]",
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
								"relative z-10 inline-flex min-h-10.5 items-center justify-center gap-1.5 rounded-rs-full px-4",
								"rs-text-footnote cursor-pointer select-none whitespace-nowrap",
								"transition-[color,transform] duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
								"disabled:pointer-events-none disabled:opacity-45",
								isPreviewActive
									? "font-bold text-[var(--rs-seg-active-fg)]"
									: "text-[var(--rs-seg-fg)] hover:text-[var(--rs-ink)]",
								lensState?.active && isPreviewActive && "scale-[1.04]",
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
					);
				})}
			</BaseTabs.List>
		</BaseTabs.Root>
	);
}
