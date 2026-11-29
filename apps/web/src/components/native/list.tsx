"use client";

import { ChevronRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Tone =
	| "primary"
	| "accent"
	| "success"
	| "warning"
	| "danger"
	| "info"
	| "neutral";

/** Section label above a list group, with an optional trailing text action. */
export function SectionLabel({
	children,
	action,
	id,
}: {
	children: ReactNode;
	action?: ReactNode;
	id?: string;
}) {
	return (
		<div className="n-section-label">
			<h2 id={id}>{children}</h2>
			{action}
		</div>
	);
}

/** Rounded group of rows on the canvas (Android settings style). */
export function ListGroup({
	children,
	label,
	className,
	busy,
}: {
	children: ReactNode;
	label?: string;
	className?: string;
	busy?: boolean;
}) {
	return (
		<ul
			className={cn("n-list", className)}
			aria-label={label}
			aria-busy={busy || undefined}
		>
			{children}
		</ul>
	);
}

/**
 * One list row. The whole row is the tap target when `href` or `onClick` is
 * given. Keep `title` to one line; `supporting` to one or two short lines.
 */
export function ListRow({
	leading,
	tone = "neutral",
	title,
	overline,
	supporting,
	meta,
	trailing,
	href,
	onClick,
	chevron,
	disabled,
	danger,
	pressed,
}: {
	leading?: ReactNode;
	tone?: Tone;
	title: ReactNode;
	overline?: ReactNode;
	supporting?: ReactNode;
	meta?: ReactNode;
	trailing?: ReactNode;
	href?: Route;
	onClick?: () => void;
	chevron?: boolean;
	disabled?: boolean;
	danger?: boolean;
	/** Toggle row: renders a trailing switch and exposes aria-pressed. */
	pressed?: boolean;
}) {
	const body = (
		<>
			{leading && (
				<span className="n-row-leading" data-tone={tone} aria-hidden="true">
					{leading}
				</span>
			)}
			<span className="n-row-text">
				{overline && <span className="n-row-overline">{overline}</span>}
				<span className="n-row-title">{title}</span>
				{supporting && <span className="n-row-supporting">{supporting}</span>}
			</span>
			{(meta || trailing || chevron || pressed !== undefined) && (
				<span className="n-row-trailing">
					{meta && <span className="n-row-meta">{meta}</span>}
					{trailing}
					{pressed !== undefined && (
						<span
							className="n-switch"
							data-on={pressed || undefined}
							aria-hidden
						/>
					)}
					{chevron && <ChevronRight className="n-row-chevron" aria-hidden />}
				</span>
			)}
		</>
	);
	return (
		<li className="n-row-item" data-danger={danger || undefined}>
			{href && !disabled ? (
				<Link href={href} className="n-row" data-interactive="">
					{body}
				</Link>
			) : onClick ? (
				<button
					type="button"
					className="n-row"
					data-interactive=""
					disabled={disabled}
					aria-pressed={pressed}
					onClick={onClick}
				>
					{body}
				</button>
			) : (
				<div className="n-row" aria-disabled={disabled || undefined}>
					{body}
				</div>
			)}
		</li>
	);
}

/** Row-shaped loading placeholders. */
export function ListSkeleton({
	rows = 4,
	label = "Memuat…",
}: {
	rows?: number;
	label?: string;
}) {
	return (
		<div role="status" className="n-list" aria-live="polite">
			<span className="sr-only">{label}</span>
			{Array.from({ length: rows }, (_, index) => (
				<div key={index} className="n-row n-row-skeleton" aria-hidden="true">
					<span className="n-skel n-skel-circle" />
					<span className="n-row-text">
						<span className="n-skel n-skel-line" />
						<span className="n-skel n-skel-line n-skel-short" />
					</span>
				</div>
			))}
		</div>
	);
}

/** Compact empty / error block that lives where the list would be. */
export function ListMessage({
	icon,
	title,
	description,
	action,
	tone = "neutral",
	alert,
}: {
	icon?: ReactNode;
	title: string;
	description?: ReactNode;
	action?: ReactNode;
	tone?: Tone;
	alert?: boolean;
}) {
	return (
		<div className="n-message" role={alert ? "alert" : undefined}>
			{icon && (
				<span className="n-row-leading" data-tone={tone}>
					{icon}
				</span>
			)}
			<p className="n-message-title">{title}</p>
			{description && <p className="n-message-desc">{description}</p>}
			{action}
		</div>
	);
}

/** Full-width text button that appends the next page of a list. */
export function LoadMore({
	onClick,
	loading,
	label = "Muat lagi",
}: {
	onClick: () => void;
	loading?: boolean;
	label?: string;
}) {
	return (
		<button
			type="button"
			className="n-load-more"
			onClick={onClick}
			disabled={loading}
			aria-busy={loading || undefined}
		>
			{loading ? "Memuat…" : label}
		</button>
	);
}

/** 8px coloured dot + short text. Colour is never the only signal. */
export function StatusDot({
	tone,
	children,
}: {
	tone: Tone;
	children: ReactNode;
}) {
	return (
		<span className="n-status" data-tone={tone}>
			<span className="n-status-dot" aria-hidden="true" />
			{children}
		</span>
	);
}

/** Segmented control for 2–4 peer views of the same screen. */
export function Segmented<T extends string>({
	value,
	onChange,
	options,
	label,
}: {
	value: T;
	onChange: (value: T) => void;
	options: ReadonlyArray<{ value: T; label: string; icon?: ReactNode }>;
	label: string;
}) {
	return (
		<fieldset className="n-segmented">
			<legend className="sr-only">{label}</legend>
			{options.map((option) => (
				<button
					key={option.value}
					type="button"
					aria-pressed={option.value === value}
					className="n-segment"
					onClick={() => onChange(option.value)}
				>
					{option.icon}
					<span>{option.label}</span>
				</button>
			))}
		</fieldset>
	);
}

/** Key/value pairs in a sheet or detail screen. */
export function DetailList({
	items,
}: {
	items: ReadonlyArray<{ label: string; value: ReactNode }>;
}) {
	return (
		<dl className="n-details">
			{items.map(({ label, value }) => (
				<div key={label}>
					<dt>{label}</dt>
					<dd>{value}</dd>
				</div>
			))}
		</dl>
	);
}

const badgeDay = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	timeZone: "Asia/Jakarta",
});
const badgeMonth = new Intl.DateTimeFormat("id-ID", {
	month: "short",
	timeZone: "Asia/Jakarta",
});

/** Calendar-style leading badge (day over short month, WIB). */
export function DateBadge({ value }: { value: string }) {
	const date = new Date(value);
	return (
		<span className="n-date">
			<span className="n-date-day">{badgeDay.format(date)}</span>
			<span className="n-date-month">{badgeMonth.format(date)}</span>
		</span>
	);
}
