"use client";

import { ArrowDown, ArrowUp } from "@phosphor-icons/react";
import { cn } from "@resora/ui/lib/utils";
import type * as React from "react";

export interface TableProps extends React.HTMLAttributes<HTMLDivElement> {
	toolbar?: React.ReactNode;
	footer?: React.ReactNode;
	caption?: string;
	/**
	 * Tanpa bingkai & latar sendiri: dipakai di dalam `Card` agar tidak ada
	 * kartu di dalam kartu.
	 */
	bare?: boolean;
	/**
	 * Kelas untuk wadah gulir tabel. Beri tinggi maksimum (mis. `max-h-[65vh]`)
	 * agar kepala tabel lengket (`sticky`) saat baris digulir.
	 */
	scrollClassName?: string;
}

export interface TableHeadProps
	extends React.ThHTMLAttributes<HTMLTableCellElement> {
	sortDirection?: "asc" | "desc" | "none";
	onSort?: () => void;
}

export interface TableCellProps
	extends React.TdHTMLAttributes<HTMLTableCellElement> {
	numeric?: boolean;
}

export function Table({
	toolbar,
	footer,
	caption,
	bare = false,
	scrollClassName,
	className,
	children,
	...props
}: TableProps) {
	return (
		<div
			className={cn(
				!bare &&
					"overflow-hidden rounded-[var(--rs-card-radius)] border border-[var(--rs-table-border)] bg-[var(--rs-table-bg)] shadow-[var(--rs-card-shadow)]",
				className,
			)}
			{...props}
		>
			{toolbar && (
				<div className="flex flex-wrap items-center justify-between gap-3 border-[var(--rs-table-border)] border-b px-4 py-3">
					{toolbar}
				</div>
			)}
			<div className={cn("w-full overflow-x-auto", scrollClassName)}>
				<table className="w-full border-collapse text-left">
					{caption && <caption className="sr-only">{caption}</caption>}
					{children}
				</table>
			</div>
			{footer && (
				<div className="rs-text-meta flex flex-wrap items-center justify-between gap-3 border-[var(--rs-table-border)] border-t px-4 py-3 text-[var(--rs-ink-muted)]">
					{footer}
				</div>
			)}
		</div>
	);
}

export function TableHeader({
	className,
	...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
	return (
		<thead
			className={cn(
				"sticky top-0 z-10 border-[var(--rs-line-strong)] border-b bg-[var(--rs-table-head-bg)]",
				className,
			)}
			{...props}
		/>
	);
}

export function TableBody({
	className,
	...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
	return (
		<tbody
			className={cn("divide-y divide-[var(--rs-table-border)]", className)}
			{...props}
		/>
	);
}

export function TableRow({
	className,
	...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
	return (
		<tr
			className={cn(
				"min-h-11 transition-colors duration-[var(--rs-dur-instant)] ease-[var(--rs-ease-standard)] hover:bg-[var(--rs-table-row-hover)]",
				className,
			)}
			{...props}
		/>
	);
}

export function TableHead({
	sortDirection,
	onSort,
	className,
	children,
	...props
}: TableHeadProps) {
	const ariaSort =
		sortDirection === "asc"
			? "ascending"
			: sortDirection === "desc"
				? "descending"
				: sortDirection === "none"
					? "none"
					: undefined;

	return (
		<th
			scope="col"
			aria-sort={ariaSort}
			className={cn(
				"rs-text-label h-11 whitespace-nowrap px-4 text-[var(--rs-ink-muted)]",
				className,
			)}
			{...props}
		>
			{onSort ? (
				<button
					type="button"
					onClick={onSort}
					className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-left hover:text-[var(--rs-ink)]"
				>
					<span>{children}</span>
					{sortDirection === "asc" && (
						<ArrowUp size={14} weight="bold" aria-hidden="true" />
					)}
					{sortDirection === "desc" && (
						<ArrowDown size={14} weight="bold" aria-hidden="true" />
					)}
				</button>
			) : (
				children
			)}
		</th>
	);
}

export function TableCell({
	numeric = false,
	className,
	...props
}: TableCellProps) {
	return (
		<td
			className={cn(
				"rs-text-support h-12 px-4 text-[var(--rs-ink)]",
				numeric && "rs-tabular text-right",
				className,
			)}
			{...props}
		/>
	);
}
