"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { SlidersHorizontal } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Filter icon button (DS v2, the /dt pattern): 44px, active-count badge.
 */
export function FilterButton({
	count,
	onClick,
	label = "Filter",
	className,
}: {
	count: number;
	onClick: () => void;
	label?: string;
	className?: string;
}) {
	return (
		<button
			type="button"
			className={cn(
				"n-icon-btn relative size-11 shrink-0 rounded-xl border border-border bg-surface",
				className,
			)}
			aria-label={
				count ? `${label}, ${count} aktif` : `Buka ${label.toLowerCase()}`
			}
			onClick={onClick}
		>
			<SlidersHorizontal size={18} aria-hidden="true" />
			{count > 0 && (
				<span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-primary text-caption text-white tabular-nums">
					{count}
				</span>
			)}
		</button>
	);
}

/** Bottom sheet holding filter fields, with "Hapus" and "Selesai". */
export function FilterSheet({
	open,
	onOpenChange,
	title,
	onClear,
	canClear,
	children,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	onClear: () => void;
	canClear: boolean;
	children: ReactNode;
}) {
	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title={title}
			footer={
				<div className="flex gap-2">
					<Button
						variant="outline"
						size="lg"
						className="flex-1"
						disabled={!canClear}
						onClick={onClear}
					>
						Hapus
					</Button>
					<Button
						size="lg"
						className="flex-1"
						onClick={() => onOpenChange(false)}
					>
						Selesai
					</Button>
				</div>
			}
		>
			<div className="grid gap-4 [&>*]:w-full">{children}</div>
		</BottomSheet>
	);
}

/**
 * Responsive filter bar, the same on every list/report page:
 * - phones (<640px): optional search or summary, then a filter button that
 *   opens the fields in a bottom sheet;
 * - wider: the fields sit inline after the search.
 * `fields(prefix)` renders the controls; the prefix keeps ids unique because
 * they are rendered once inline and once in the sheet.
 */
export function FilterBar({
	title,
	activeCount,
	onClear,
	canClear = activeCount > 0,
	search,
	summary,
	fields,
	trailing,
	label,
}: {
	/** Sheet title, e.g. "Filter rekap". */
	title: string;
	activeCount: number;
	onClear: () => void;
	canClear?: boolean;
	/** Search field kept visible on phones. */
	search?: ReactNode;
	/** Phone-only line describing the current filters when there is no search. */
	summary?: ReactNode;
	fields: (prefix: "inline" | "sheet") => ReactNode;
	/** Extra actions after the filters on every width (e.g. refresh). */
	trailing?: ReactNode;
	/** Accessible name for the filter region. */
	label?: string;
}) {
	const [open, setOpen] = useState(false);
	return (
		<section aria-label={label ?? title} className="min-w-0">
			<div className="flex items-center gap-2 sm:flex-wrap sm:items-end sm:gap-3">
				{search && <div className="min-w-0 flex-1">{search}</div>}
				{!search && summary && (
					<p className="min-w-0 flex-1 truncate text-body text-foreground sm:hidden">
						{summary}
					</p>
				)}
				<FilterButton
					count={activeCount}
					onClick={() => setOpen(true)}
					className={cn("sm:hidden", !search && !summary && "ml-auto")}
				/>
				<div className="hidden min-w-0 flex-wrap items-end gap-3 sm:flex [&>*]:w-44">
					{fields("inline")}
				</div>
				{trailing && (
					<div className="flex shrink-0 items-center gap-1">{trailing}</div>
				)}
			</div>
			<FilterSheet
				open={open}
				onOpenChange={setOpen}
				title={title}
				onClear={onClear}
				canClear={canClear}
			>
				{fields("sheet")}
			</FilterSheet>
		</section>
	);
}
