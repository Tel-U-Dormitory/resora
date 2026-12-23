"use client";

import { Button } from "@resora/ui/components/button";
import { cn } from "@resora/ui/lib/utils";
import * as React from "react";

export interface ListPreviewProps<T> {
	items: readonly T[];
	/** Jumlah item yang tampil sebelum dilipat. */
	limit: number;
	getKey: (item: T) => string;
	renderItem: (item: T) => React.ReactNode;
	/** Bila diisi, tombol memanggil ini (mis. membuka lembar) alih-alih melipat di tempat. */
	onMore?: () => void;
	moreLabel?: (hidden: number, total: number) => string;
	lessLabel?: string;
	className?: string;
	listClassName?: string;
	moreTestId?: string;
}

/**
 * Pratinjau n item + "Lihat n lainnya" (progressive disclosure). Dipakai untuk
 * masukan rekan, anggota divisi, dan daftar panjang lain.
 */
export function ListPreview<T>({
	items,
	limit,
	getKey,
	renderItem,
	onMore,
	moreLabel = (hidden) => `Lihat ${hidden} lainnya`,
	lessLabel = "Tampilkan lebih sedikit",
	className,
	listClassName,
	moreTestId,
}: ListPreviewProps<T>) {
	const [expanded, setExpanded] = React.useState(false);
	const hidden = Math.max(0, items.length - limit);
	const shown = expanded && !onMore ? items : items.slice(0, limit);

	return (
		<div className={cn("flex flex-col", className)}>
			<ul className={cn("flex flex-col", listClassName)}>
				{shown.map((item) => (
					<li key={getKey(item)}>{renderItem(item)}</li>
				))}
			</ul>
			{hidden > 0 && (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="mt-1 self-start"
					aria-expanded={onMore ? undefined : expanded}
					data-testid={moreTestId}
					onClick={() => (onMore ? onMore() : setExpanded((v) => !v))}
				>
					{expanded && !onMore ? lessLabel : moreLabel(hidden, items.length)}
				</Button>
			)}
		</div>
	);
}
