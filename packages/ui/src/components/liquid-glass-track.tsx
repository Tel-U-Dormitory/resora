"use client";

import {
	type PillBounds,
	useLiquidGlassDrag,
} from "@resora/ui/lib/use-liquid-glass";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface LiquidGlassTrackRenderState {
	displayedId: string;
	isLensActive: boolean;
	setItemRef: (id: string) => (el: HTMLElement | null) => void;
	suppressClickRef: React.RefObject<boolean>;
}

export interface LiquidGlassTrackProps {
	ids: readonly string[];
	activeId: string;
	axis?: "x" | "y";
	trackPadding?: number;
	onSelect: (id: string, origin?: { x: number; y: number }) => void;
	role?: React.AriaRole;
	ariaLabel?: string;
	className?: string;
	pillClassName?: string;
	showDefaultPill?: boolean;
	children: (state: LiquidGlassTrackRenderState) => React.ReactNode;
}

/**
 * Single reusable WebGL2 Liquid-Glass hold-and-drag track component for ANY
 * tab bar, segmented control, icon pill, or vertical navigation rail.
 *
 * Usage:
 * ```tsx
 * <LiquidGlassTrack ids={["a","b"]} activeId={val} onSelect={setVal}>
 *   {({ setItemRef, displayedId }) => ...}
 * </LiquidGlassTrack>
 * ```
 */
export function LiquidGlassTrack({
	ids,
	activeId,
	axis = "x",
	trackPadding = 4,
	onSelect,
	role,
	ariaLabel,
	className,
	pillClassName,
	showDefaultPill = true,
	children,
}: LiquidGlassTrackProps) {
	const {
		trackRef,
		setItemRef,
		pillBounds,
		isLensActive,
		fallbackPos,
		displayedId,
		suppressClickRef,
		lensCanvas,
		trackHandlers,
	} = useLiquidGlassDrag({
		ids,
		activeId,
		axis,
		trackPadding,
		onSelect,
	});

	const activeRect: PillBounds | null = fallbackPos ?? pillBounds;

	return (
		<div
			ref={trackRef}
			role={role}
			aria-label={ariaLabel}
			data-glass-dragging={isLensActive ? "true" : "false"}
			{...trackHandlers}
			className={cn(
				"relative touch-none select-none overflow-visible",
				className,
			)}
		>
			{showDefaultPill && activeRect && (
				<span
					aria-hidden="true"
					data-glass-skip=""
					style={{
						transform:
							axis === "x"
								? `translateX(${activeRect.left}px)`
								: `translateY(${activeRect.top}px)`,
						width: `${activeRect.width}px`,
						height: axis === "y" ? `${activeRect.height}px` : undefined,
						opacity: isLensActive && !fallbackPos ? 0 : 1,
					}}
					className={cn(
						"pointer-events-none absolute left-0 z-0 rounded-rs-full",
						axis === "x" ? "top-1 bottom-1" : "top-0",
						fallbackPos
							? "rs-glass-lens-active transition-[transform,width,height] duration-[var(--rs-dur-press)] ease-[var(--rs-ease-out)]"
							: cn(
									"bg-[var(--rs-seg-pill-bg)] shadow-[var(--rs-seg-pill-shadow)] transition-[transform,width,height,opacity] duration-[var(--rs-dur-base)] ease-[var(--rs-ease-out)]",
									pillClassName,
								),
					)}
				/>
			)}
			{children({
				displayedId,
				isLensActive,
				setItemRef,
				suppressClickRef,
			})}
			{lensCanvas}
		</div>
	);
}
