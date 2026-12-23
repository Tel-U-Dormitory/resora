"use client";

import { CaretDown } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface SheetSectionProps {
	icon: React.ReactNode;
	title: string;
	meta?: string;
	/** Angka utama bagian ini, di kanan judul. */
	value?: React.ReactNode;
	open: boolean;
	onToggle: () => void;
	children: React.ReactNode;
}

/** Daftar panjang di dalam lembar: tampilkan sebagian dulu. */
const PREVIEW_COUNT = 5;

/** Bagian lembar yang bisa dilipat: ubin ikon, judul, angka utama. */
export function SheetSection({
	icon,
	title,
	meta,
	value,
	open,
	onToggle,
	children,
}: SheetSectionProps) {
	return (
		<section
			aria-label={title}
			className="border-[var(--rs-line)] border-t first:border-t-0"
		>
			<h3>
				<button
					type="button"
					aria-expanded={open}
					onClick={onToggle}
					className="flex min-h-16 w-full cursor-pointer items-center gap-3 py-3 text-left"
				>
					<span
						aria-hidden="true"
						className="grid size-10 shrink-0 place-items-center rounded-rs-md bg-[var(--rs-row-tile-bg)] text-[var(--rs-brand-ink)]"
					>
						{icon}
					</span>
					<span className="flex min-w-0 flex-1 flex-col">
						<span className="rs-text-title text-[var(--rs-ink)]">{title}</span>
						{meta && (
							<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
								{meta}
							</span>
						)}
					</span>
					{value != null && (
						<span className="rs-text-card-title rs-tabular shrink-0 text-[var(--rs-ink)]">
							{value}
						</span>
					)}
					<CaretDown
						size={16}
						className={cn(
							"shrink-0 text-[var(--rs-ink-muted)] transition-transform duration-[var(--rs-dur-fast)]",
							open && "rotate-180",
						)}
						aria-hidden="true"
					/>
				</button>
			</h3>
			{open && <div className="pb-4">{children}</div>}
		</section>
	);
}

/** `<ul>` yang menampilkan lima baris pertama + "Lihat n lainnya". */
export function PreviewList<T>({
	items,
	showAll = false,
	renderItem,
}: {
	items: readonly T[];
	/** Paksa tampil semua (mis. saat mencari). */
	showAll?: boolean;
	renderItem: (item: T) => React.ReactNode;
}) {
	const [expanded, setExpanded] = React.useState(false);
	const all = showAll || expanded || items.length <= PREVIEW_COUNT + 1;
	const visible = all ? items : items.slice(0, PREVIEW_COUNT);
	return (
		<>
			<ul className="flex flex-col">{visible.map(renderItem)}</ul>
			{!all && (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="w-full"
					onClick={() => setExpanded(true)}
				>
					Lihat {items.length - PREVIEW_COUNT} lainnya
				</Button>
			)}
		</>
	);
}

/** Buka-tutup beberapa bagian sekaligus, dengan satu bagian terbuka di awal. */
export function useOpenSections(initial: string | undefined) {
	const [open, setOpen] = React.useState<ReadonlySet<string>>(
		() => new Set(initial === undefined ? [] : [initial]),
	);
	const toggle = (key: string) =>
		setOpen((current) => {
			const next = new Set(current);
			if (!next.delete(key)) next.add(key);
			return next;
		});
	return { isOpen: (key: string) => open.has(key), toggle };
}
