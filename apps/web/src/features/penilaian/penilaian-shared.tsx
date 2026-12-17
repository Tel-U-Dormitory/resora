"use client";

import {
	AlertCircle,
	CalendarDays,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	FileText,
	Users,
} from "lucide-react";
import {
	type ComponentProps,
	type ReactNode,
	useEffect,
	useRef,
	useState,
} from "react";
import { ChipTabs } from "@/components/native/chip-tabs";
import type { Tone } from "@/components/native/list";
import { IconAction } from "@/components/ui/icon-action";
import { InfoTip as BaseInfoTip } from "@/components/ui/info-tip";
import { cn } from "@/lib/utils";
import { parseMissingComponent } from "./penilaian-ui";

/**
 * Same tip, but its 44px touch target no longer stretches the title row on
 * phones: the negative margin only affects layout, not the tappable area.
 */
export function InfoTip(props: ComponentProps<typeof BaseInfoTip>) {
	return (
		<span className="inline-flex shrink-0 max-md:-my-2.5 max-md:-mr-2 max-md:-ml-1">
			<BaseInfoTip {...props} />
		</span>
	);
}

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
		<div className={cn("flex flex-col gap-3 md:gap-6", className)}>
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
				padded && "p-3.5 sm:p-5",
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
	mobileCollapsible = false,
	mobileDefaultOpen = false,
}: {
	id?: string;
	title: ReactNode;
	tip?: ReactNode;
	description?: ReactNode;
	action?: ReactNode;
	children: ReactNode;
	className?: string;
	/** Below 768px the body collapses behind its heading (progressive disclosure). */
	mobileCollapsible?: boolean;
	mobileDefaultOpen?: boolean;
}) {
	const [open, setOpen] = useState(mobileDefaultOpen);

	if (mobileCollapsible) {
		return (
			<section
				aria-labelledby={id}
				className={cn("flex flex-col gap-2 md:gap-3", className)}
			>
				<h2 className="rounded-2xl bg-surface shadow-[var(--elevation-card)] md:hidden">
					<button
						type="button"
						aria-expanded={open}
						onClick={() => setOpen((prev) => !prev)}
						className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-ring"
					>
						<span className="min-w-0 flex-1">
							<span className="block font-semibold text-foreground text-label">
								{title}
							</span>
							{description && (
								<span
									className={cn(
										"block font-normal text-caption text-text-secondary",
										!open && "line-clamp-1",
									)}
								>
									{description}
								</span>
							)}
						</span>
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-4 shrink-0 text-text-secondary transition-transform duration-150 motion-reduce:transition-none",
								open && "rotate-180",
							)}
						/>
					</button>
				</h2>
				<div className="hidden flex-wrap items-center justify-between gap-3 px-0.5 md:flex">
					<SectionHeading
						id={id}
						title={title}
						tip={tip}
						description={description}
					/>
					{action && <div className="shrink-0">{action}</div>}
				</div>
				<div
					className={cn(
						"flex min-w-0 flex-col gap-3",
						!open && "max-md:hidden",
					)}
				>
					{action && <div className="md:hidden">{action}</div>}
					{children}
				</div>
			</section>
		);
	}

	return (
		<section
			aria-labelledby={id}
			className={cn("flex flex-col gap-2 md:gap-3", className)}
		>
			<div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
				<SectionHeading
					id={id}
					title={title}
					tip={tip}
					description={description}
				/>
				{action && <div className="shrink-0">{action}</div>}
			</div>
			{children}
		</section>
	);
}

function SectionHeading({
	id,
	title,
	tip,
	description,
}: {
	id?: string;
	title: ReactNode;
	tip?: ReactNode;
	description?: ReactNode;
}) {
	return (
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
	);
}

/**
 * Second-level view switcher. Desktop keeps the coral segmented control; below
 * 768px it turns neutral so only the pinned module tabs carry the brand fill,
 * and `shortLabel` keeps every option visible without sideways scrolling.
 */
export function SectionTabs<T extends string>({
	value,
	onChange,
	options,
	label,
	className,
}: {
	value: T;
	onChange: (next: T) => void;
	options: ReadonlyArray<{ value: T; label: string; shortLabel?: string }>;
	label: string;
	className?: string;
}) {
	const rootRef = useRef<HTMLDivElement>(null);
	const activeIndex = options.findIndex((option) => option.value === value);

	// Narrow phones (320px) scroll the track; keep the active tab fully visible.
	useEffect(() => {
		const list =
			rootRef.current?.querySelector<HTMLElement>('[role="tablist"]');
		const tab =
			list?.querySelectorAll<HTMLElement>('[role="tab"]')[activeIndex];
		if (!list || !tab || list.scrollWidth <= list.clientWidth) return;
		list.scrollTo({
			left: tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2,
		});
	}, [activeIndex]);

	return (
		<div ref={rootRef} className="contents">
			<ChipTabs
				label={label}
				value={value}
				onValueChange={onChange}
				fullWidth
				className={cn(
					"max-md:[&_[data-slot=tabs-indicator]]:bg-surface max-md:[&_[data-slot=tabs-trigger][data-active]]:font-semibold max-md:[&_[data-slot=tabs-trigger][data-active]]:text-primary-text max-md:[&_[data-slot=tabs-trigger]]:px-1.5",
					className,
				)}
				options={options.map((option) => ({
					value: option.value,
					label: (
						<ResponsiveLabel full={option.label} short={option.shortLabel} />
					),
				}))}
			/>
		</div>
	);
}

/** Full wording from 768px, a shorter one on phones; only one is exposed at a time. */
export function ResponsiveLabel({
	full,
	short,
}: {
	full: string;
	short?: string;
}) {
	if (!short || short === full) return <>{full}</>;
	return (
		<>
			<span className="md:hidden">{short}</span>
			<span className="hidden md:inline">{full}</span>
		</>
	);
}

/** Flat, divided phone list: one surface instead of one card per row. */
export function CompactList({
	label,
	children,
	className,
}: {
	label: string;
	children: ReactNode;
	className?: string;
}) {
	return (
		<ul aria-label={label} className={cn("divide-y divide-border", className)}>
			{children}
		</ul>
	);
}

/** Dense row (min 56px). The whole row is the target when `onClick` is set. */
export function CompactRow({
	leading,
	tone = "neutral",
	title,
	supporting,
	trailing,
	onClick,
	disabled,
	chevron = true,
}: {
	chevron?: boolean;
	leading?: ReactNode;
	tone?: Tone;
	title: ReactNode;
	supporting?: ReactNode;
	trailing?: ReactNode;
	onClick?: () => void;
	disabled?: boolean;
}) {
	const body = (
		<>
			{leading && (
				<span
					aria-hidden="true"
					className={cn(
						"grid size-9 shrink-0 place-items-center rounded-xl font-semibold text-caption [&_svg]:size-4",
						calloutTones[tone],
					)}
				>
					{leading}
				</span>
			)}
			<span className="min-w-0 flex-1">
				<span className="line-clamp-2 font-semibold text-foreground text-label [overflow-wrap:anywhere]">
					{title}
				</span>
				{supporting && (
					<span className="line-clamp-2 font-normal text-caption text-text-secondary tabular-nums">
						{supporting}
					</span>
				)}
			</span>
			{trailing && (
				<span className="flex shrink-0 items-center gap-1.5">{trailing}</span>
			)}
			{chevron && onClick && !disabled && (
				<ChevronRight
					aria-hidden="true"
					className="-mr-1 size-4 shrink-0 text-text-secondary opacity-60"
				/>
			)}
		</>
	);
	const rowClass =
		"flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left";
	return (
		<li>
			{onClick ? (
				<button
					type="button"
					disabled={disabled}
					onClick={onClick}
					className={cn(
						rowClass,
						"transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 active:bg-surface-subtle disabled:opacity-60",
					)}
				>
					{body}
				</button>
			) : (
				<div className={cn(rowClass, disabled && "opacity-60")}>{body}</div>
			)}
		</li>
	);
}

/** Label/value rows that replace a wall of metric tiles on phones. */
export function StatRows({
	items,
	className,
}: {
	items: ReadonlyArray<{ label: string; hint?: string; value: ReactNode }>;
	className?: string;
}) {
	return (
		<dl className={cn("divide-y divide-border", className)}>
			{items.map((item) => (
				<div
					key={item.label}
					className="flex min-h-10 items-center justify-between gap-3 py-1.5"
				>
					<dt className="min-w-0 text-foreground text-label">
						{item.label}
						{item.hint && (
							<span className="ml-1.5 font-normal text-caption text-text-secondary">
								{item.hint}
							</span>
						)}
					</dt>
					<dd className="shrink-0 font-semibold text-foreground text-label tabular-nums">
						{item.value}
					</dd>
				</div>
			))}
		</dl>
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
	stickyToolbar = false,
}: {
	title?: ReactNode;
	tip?: ReactNode;
	description?: ReactNode;
	actions?: ReactNode;
	toolbar?: ReactNode;
	children: ReactNode;
	footer?: ReactNode;
	className?: string;
	/** Keeps search/filter pinned under the app bar while a phone list scrolls. */
	stickyToolbar?: boolean;
}) {
	const hasHeader = Boolean(title || description || actions);
	return (
		<div
			className={cn(
				"overflow-clip rounded-2xl bg-surface shadow-[var(--elevation-card)]",
				className,
			)}
		>
			{hasHeader && (
				<div className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2 sm:px-5 sm:pt-5 sm:pb-3 md:flex-wrap md:gap-3">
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
						"flex flex-wrap items-center gap-2 px-3.5 pb-2.5 sm:justify-between sm:gap-2.5 sm:px-5 sm:pb-3",
						!hasHeader && "pt-3 sm:pt-5",
						stickyToolbar &&
							"max-md:sticky max-md:top-[calc(var(--evaluator-offset,0px)+env(safe-area-inset-top,0px)+var(--n-appbar-h)+3.5rem)] max-md:z-10 max-md:bg-surface max-md:pt-2",
					)}
				>
					{toolbar}
				</div>
			)}
			<div className="min-w-0">{children}</div>
			{footer && (
				<div className="border-border border-t px-3.5 py-2 sm:px-5 sm:py-3">
					{footer}
				</div>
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
							"inline-flex min-h-10 items-center rounded-lg px-2.5 text-caption transition-all md:min-h-8 md:px-3",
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
		<div
			className={cn("rounded-xl bg-surface-subtle p-2.5 md:p-3.5", className)}
		>
			<div className="flex items-center gap-1">
				<p className="font-normal text-caption text-text-secondary">{label}</p>
				{tip && <InfoTip content={tip} label={`Info ${label}`} />}
			</div>
			<p
				className={cn(
					"mt-0.5 font-semibold text-subtitle tabular-nums md:mt-1 md:text-title",
					valueClass,
				)}
			>
				{value}
			</p>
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
				"flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2 text-support md:gap-3 md:px-4 md:py-3",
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
					className="max-md:size-11"
					disabled={safePage <= 1}
					onClick={() => onPageChange(Math.max(1, safePage - 1))}
				/>
				<IconAction
					icon={ChevronRight}
					label="Halaman berikutnya"
					tooltip="Berikutnya"
					size="sm"
					className="max-md:size-11"
					disabled={safePage >= totalPages}
					onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
				/>
			</div>
		</div>
	);
}
