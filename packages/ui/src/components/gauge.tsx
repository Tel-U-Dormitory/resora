"use client";

import { cn } from "@resora/ui/lib/utils";

export interface CircularGaugeProps {
	/** 0 to 100 percentage */
	value: number;
	label?: string;
	ariaLabel?: string;
	/** `tint`: lintasan terang untuk gauge di atas blok `--rs-brand-tint`. */
	on?: "surface" | "tint";
	className?: string;
}

export interface ProgressBarProps {
	value: number;
	ariaLabel?: string;
	className?: string;
}

/**
 * EISD-exact `.dash-gauge` 240° circular arc gauge with rounded cap, indicator knob,
 * and tabular percentage readout using strictly `--rs-*` tokens.
 */
export function CircularGauge({
	value,
	label,
	ariaLabel = "Progres",
	on = "surface",
	className,
}: CircularGaugeProps) {
	const clamped = Math.max(0, Math.min(100, Math.round(value)));
	const cx = 50;
	const cy = 48;
	const r = 34;
	const startDeg = 150;
	const sweepDeg = 240;
	const endDeg = startDeg + sweepDeg;
	const activeEndDeg = startDeg + (sweepDeg * clamped) / 100;

	const toXY = (deg: number) => {
		const rad = (deg * Math.PI) / 180;
		return {
			x: cx + r * Math.cos(rad),
			y: cy + r * Math.sin(rad),
		};
	};

	const describeArc = (from: number, to: number) => {
		const start = toXY(from);
		const end = toXY(to);
		const largeArc = to - from > 180 ? 1 : 0;
		return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
	};

	const knob = toXY(activeEndDeg);

	return (
		<svg
			viewBox="0 0 100 84"
			role="img"
			aria-label={`${ariaLabel}: ${clamped}%`}
			className={cn("h-[84px] w-[100px] shrink-0 overflow-visible", className)}
		>
			<path
				d={describeArc(startDeg, endDeg)}
				fill="none"
				stroke={on === "tint" ? "var(--rs-surface)" : "var(--rs-surface-2)"}
				strokeWidth="10"
				strokeLinecap="round"
			/>
			{clamped > 0 && (
				<path
					d={describeArc(startDeg, activeEndDeg)}
					fill="none"
					stroke="var(--rs-accent)"
					strokeWidth="10"
					strokeLinecap="round"
					className="transition-[stroke-dashoffset] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]"
				/>
			)}
			<circle
				cx={knob.x}
				cy={knob.y}
				r="5.5"
				fill="var(--rs-surface)"
				stroke="var(--rs-accent)"
				strokeWidth="3"
			/>
			<text
				x={cx}
				y={cy + 4}
				textAnchor="middle"
				fill="var(--rs-ink)"
				className="rs-text-title rs-tabular"
			>
				{label ?? `${clamped}%`}
			</text>
		</svg>
	);
}

/**
 * EISD-exact `.dash-class-track` / `.bd-session` horizontal green progress bar.
 */
export function ProgressBar({
	value,
	ariaLabel = "Progres",
	className,
}: ProgressBarProps) {
	const clamped = Math.max(0, Math.min(100, Math.round(value)));
	return (
		<div
			role="progressbar"
			aria-label={ariaLabel}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={clamped}
			className={cn(
				"h-1.5 w-full overflow-hidden rounded-rs-full bg-[var(--rs-surface-2)]",
				className,
			)}
		>
			<div
				style={{ width: `${clamped}%` }}
				className="h-full rounded-rs-full bg-[var(--rs-accent)] transition-[width] duration-[var(--rs-dur-slow)] ease-[var(--rs-ease-out)]"
			/>
		</div>
	);
}
