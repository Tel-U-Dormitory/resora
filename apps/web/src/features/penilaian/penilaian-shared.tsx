"use client";

import {
	AlertCircle,
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	FileText,
	Users,
} from "lucide-react";
import type { ReactNode } from "react";
import type { Tone } from "@/components/native/list";
import { IconAction } from "@/components/ui/icon-action";
import { InfoTip } from "@/components/ui/info-tip";
import { cn } from "@/lib/utils";
import { parseMissingComponent } from "./penilaian-ui";

export { InfoTip };

/**
 * Shared visual primitives for the Penilaian SR module.
 * Uses flex/grid `gap-*` (never `space-y-*`) so unlayered `.n-segmented { margin: 0 }`
 * rules in native.css can never collapse vertical rhythm.
 */

export function PenilaianStack({
	children,
	className,
}: {
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("flex flex-col gap-5 sm:gap-6", className)}>
			{children}
		</div>
	);
}

export function PenilaianSurface({
	children,
	className,
	padded = true,
}: {
	children: ReactNode;
	className?: string;
	padded?: boolean;
}) {
	return (
		<div
			className={cn(
				"rounded-2xl bg-surface shadow-[var(--elevation-card)]",
				padded && "p-4 sm:p-5",
				className,
			)}
		>
			{children}
		</div>
	);
}

export function PenilaianSection({
	id,
	title,
	tip,
	description,
	action,
	children,
	className,
}: {
	id?: string;
	title: ReactNode;
	tip?: ReactNode;
	description?: ReactNode;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
}) {
	return (
		<section
			aria-labelledby={id}
			className={cn("flex flex-col gap-3", className)}
		>
			<div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
				<div className="min-w-0 space-y-0.5">
					<div className="flex items-center gap-1.5">
						<h2 id={id} className="text-foreground text-subtitle">
							{title}
						</h2>
						{tip && <InfoTip content={tip} label={`Info ${String(title)}`} />}
					</div>
					{description && (
						<p className="font-normal text-caption text-text-secondary">
							{description}
						</p>
					)}
				</div>
				{action && <div className="shrink-0">{action}</div>}
			</div>
			{children}
		</section>
	);
}

/**
 * Cohesive MaterialM-style data container for desktop & mobile:
 * Header (title + optional InfoTip + actions) -> optional Toolbar -> Content -> Footer.
 */
export function DataCard({
	title,
	tip,
	description,
	actions,
	toolbar,
	children,
	footer,
	className,
}: {
	title?: ReactNode;
	tip?: ReactNode;
	description?: ReactNode;
	actions?: ReactNode;
	toolbar?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	className?: string;
}) {
	const hasHeader = Boolean(title || description || actions);
	return (
		<div
			className={cn(
				"overflow-hidden rounded-2xl bg-surface shadow-[var(--elevation-card)]",
				className,
			)}
		>
			{hasHeader && (
				<div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
					<div className="min-w-0 space-y-0.5">
						{title && (
							<div className="flex items-center gap-1.5">
								<h2 className="text-foreground text-subtitle">{title}</h2>
								{tip && (
									<InfoTip content={tip} label={`Info ${String(title)}`} />
								)}
							</div>
						)}
						{description && (
							<p className="font-normal text-caption text-text-secondary">
								{description}
							</p>
						)}
					</div>
					{actions && (
						<div className="flex shrink-0 flex-wrap items-center gap-2">
							{actions}
						</div>
					)}
				</div>
			)}
			{toolbar && (
				<div
					className={cn(
						"flex flex-col gap-2.5 px-4 pb-3 sm:flex-row sm:items-center sm:justify-between sm:px-5",
						!hasHeader && "pt-4 sm:pt-5",
					)}
				>
					{toolbar}
				</div>
			)}
			<div className="min-w-0">{children}</div>
			{footer && (
				<div className="border-border border-t px-4 py-3 sm:px-5">{footer}</div>
			)}
		</div>
	);
}

/**
 * Secondary filter pills (subtle neutral track, white active pill).
 * Visually distinct from primary coral `.n-segmented` view tabs so two coral
 * pill bars never collide vertically.
 */
export function FilterPills<T extends string>({
	value,
	onChange,
	options,
	label,
}: {
	value: T;
	onChange: (next: T) => void;
	options: ReadonlyArray<{ value: T; label: string }>;
	label: string;
}) {
	return (
		<fieldset
			aria-label={label}
			className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-xl bg-surface-subtle p-1"
		>
			<legend className="sr-only">{label}</legend>
			{options.map((opt) => {
				const active = opt.value === value;
				return (
					<button
						key={opt.value}
						type="button"
						aria-pressed={active}
						onClick={() => onChange(opt.value)}
						className={cn(
							"inline-flex min-h-8 items-center rounded-lg px-3 text-caption transition-all",
							active
								? "bg-surface font-semibold text-foreground shadow-xs"
								: "font-medium text-text-secondary hover:bg-surface/70 hover:text-foreground",
						)}
					>
						{opt.label}
					</button>
				);
			})}
		</fieldset>
	);
}

/** MaterialM pastel stat card matching `.n-stat` from native.css. */
export function StatCard({
	icon,
	label,
	value,
	unit,
	hint,
	tone = "primary",
}: {
	icon: ReactNode;
	label: string;
	value: ReactNode;
	unit?: string;
	hint?: string;
	tone?: "primary" | "accent" | "success" | "warning" | "danger" | "info";
}) {
	return (
		<div className="n-stat" data-tone={tone}>
			<span className="n-stat-icon" aria-hidden="true">
				{icon}
			</span>
			<p className="n-stat-value">
				<span>{value}</span>
				{unit && <span className="n-stat-unit">{unit}</span>}
			</p>
			<p className="n-stat-label">{label}</p>
			{hint && <p className="n-stat-hint">{hint}</p>}
		</div>
	);
}

export function MetricTile({
	label,
	tip,
	value,
	hint,
	tone = "neutral",
	className,
}: {
	label: string;
	tip?: ReactNode;
	value: ReactNode;
	hint?: string;
	tone?: Tone;
	className?: string;
}) {
	const valueClass =
		tone === "success"
			? "text-success"
			: tone === "warning"
				? "text-warning"
				: tone === "danger"
					? "text-danger"
					: tone === "primary"
						? "text-primary-text"
						: "text-foreground";

	return (
		<div className={cn("rounded-xl bg-surface-subtle p-3.5", className)}>
			<div className="flex items-center gap-1">
				<p className="font-normal text-caption text-text-secondary">{label}</p>
				{tip && <InfoTip content={tip} label={`Info ${label}`} />}
			</div>
			<p className={cn("mt-1 text-title tabular-nums", valueClass)}>{value}</p>
			{hint && (
				<p className="mt-0.5 font-normal text-caption text-text-secondary">
					{hint}
				</p>
			)}
		</div>
	);
}

const calloutTones: Record<Tone, string> = {
	primary: "bg-primary-tint text-primary-text",
	accent: "bg-accent-tint text-accent",
	success: "bg-[var(--success-tint)] text-success",
	warning: "bg-[var(--warning-tint)] text-warning",
	danger: "bg-[var(--danger-tint)] text-danger",
	info: "bg-[var(--info-tint)] text-info",
	neutral: "bg-surface-subtle text-text-secondary",
};

export function PenilaianCallout({
	tone = "neutral",
	title,
	children,
	action,
	alert,
	className,
}: {
	tone?: Tone;
	title?: string;
	children?: ReactNode;
	action?: ReactNode;
	alert?: boolean;
	className?: string;
}) {
	return (
		<div
			role={alert ? "alert" : "status"}
			className={cn(
				"flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-support",
				calloutTones[tone],
				className,
			)}
		>
			<div className="min-w-0 flex-1 space-y-0.5">
				{title && <p className="font-semibold text-label">{title}</p>}
				{children && <div className="font-normal text-caption">{children}</div>}
			</div>
			{action && <div className="shrink-0">{action}</div>}
		</div>
	);
}

export function FieldGroup({
	htmlFor,
	label,
	tip,
	hint,
	children,
	className,
}: {
	htmlFor?: string;
	label: string;
	tip?: ReactNode;
	hint?: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn("space-y-1.5", className)}>
			<div className="flex items-center gap-1.5">
				<label htmlFor={htmlFor} className="block text-foreground text-label">
					{label}
				</label>
				{tip && <InfoTip content={tip} label={`Info ${label}`} />}
			</div>
			{children}
			{hint && (
				<p className="font-normal text-caption text-text-secondary">{hint}</p>
			)}
		</div>
	);
}

/** Structured list of missing evaluation components with readable Indonesian badges. */
export function MissingComponentsList({
	items,
	compact = false,
}: {
	items: string[];
	compact?: boolean;
}) {
	if (!items.length) return null;

	return (
		<ul className={cn("space-y-2", compact && "space-y-1.5")}>
			{items.map((raw) => {
				const parsed = parseMissingComponent(raw);
				const Icon =
					parsed.kind === "event"
						? CalendarDays
						: parsed.kind === "department"
							? Users
							: parsed.kind === "gform"
								? FileText
								: AlertCircle;
				const badgeTone =
					parsed.kind === "event"
						? "bg-[var(--info-tint)] text-info"
						: parsed.kind === "department"
							? "bg-accent-tint text-accent"
							: parsed.kind === "gform"
								? "bg-primary-tint text-primary-text"
								: "bg-surface text-text-secondary";

				return (
					<li
						key={raw}
						className={cn(
							"flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2 text-left",
							compact && "rounded-lg bg-surface/80 px-2.5 py-1.5",
						)}
					>
						<Icon
							className="mt-0.5 size-4 shrink-0 text-text-secondary"
							aria-hidden="true"
						/>
						<div className="min-w-0 flex-1 space-y-1">
							<span
								className={cn(
									"inline-block rounded-md px-1.5 py-0.5 font-semibold text-[11px] leading-tight",
									badgeTone,
								)}
							>
								{parsed.badge}
							</span>
							<p className="break-words font-medium text-caption text-foreground leading-snug">
								{parsed.title}
							</p>
						</div>
					</li>
				);
			})}
		</ul>
	);
}

export function PaginationBar({
	page,
	totalPages,
	totalItems,
	itemLabel,
	onPageChange,
}: {
	page: number;
	totalPages: number;
	totalItems: number;
	itemLabel: string;
	onPageChange: (next: number) => void;
}) {
	if (totalPages <= 1) return null;
	const safePage = Math.min(Math.max(1, page), totalPages);
	return (
		<div className="flex flex-wrap items-center justify-between gap-2 font-normal text-caption">
			<p className="text-text-secondary tabular-nums">
				Halaman {safePage} dari {totalPages} · {totalItems} {itemLabel}
			</p>
			<div className="flex items-center gap-1">
				<IconAction
					icon={ChevronLeft}
					label="Halaman sebelumnya"
					tooltip="Sebelumnya"
					size="sm"
					disabled={safePage <= 1}
					onClick={() => onPageChange(Math.max(1, safePage - 1))}
				/>
				<IconAction
					icon={ChevronRight}
					label="Halaman berikutnya"
					tooltip="Berikutnya"
					size="sm"
					disabled={safePage >= totalPages}
					onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
				/>
			</div>
		</div>
	);
}
