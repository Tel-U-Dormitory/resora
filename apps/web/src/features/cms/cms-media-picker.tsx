"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useQuery } from "@tanstack/react-query";
import { Check, Images } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { trpc } from "@/utils/trpc";
import {
	type CmsMediaKind,
	MediaPager,
	MediaThumb,
	mediaCaption,
} from "./cms-media-grid";
import { cmsErrorMessage, formatWib } from "./cms-ui";

export type SelectedCmsMedia = {
	mediaId: string;
	previewUrl: string | null;
	width: number;
	height: number;
};

const PICKER_PAGE_SIZE = 24;

export function CmsMediaPickerSheet({
	open,
	onOpenChange,
	selectedIds,
	onSelect,
	kind = "IMAGE",
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	selectedIds: ReadonlySet<string>;
	onSelect: (media: SelectedCmsMedia) => void;
	kind?: CmsMediaKind;
}) {
	const [page, setPage] = useState(0);
	const mediaQuery = useQuery({
		...trpc.cms.listMedia.queryOptions({
			kind,
			limit: PICKER_PAGE_SIZE,
			offset: page * PICKER_PAGE_SIZE,
		}),
		enabled: open,
		meta: { errorHandledLocally: true },
	});

	const items = mediaQuery.data?.items ?? [];
	const noun = kind === "IMAGE" ? "foto" : "video";

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title="Pilih dari Media CMS"
			description={`Pakai ulang ${noun} yang sudah ada di Galeri Media tanpa mengunggah lagi.`}
		>
			{mediaQuery.isPending ? (
				<p role="status" className="py-6 text-body text-muted-foreground">
					Memuat daftar media…
				</p>
			) : mediaQuery.isError ? (
				<p role="alert" className="py-4 text-body text-danger">
					{cmsErrorMessage(mediaQuery.error)}
				</p>
			) : items.length === 0 ? (
				<div className="flex flex-col items-center gap-2 py-8 text-center text-muted-foreground">
					<Images className="h-8 w-8" aria-hidden="true" />
					<p className="text-body">Belum ada {noun} di Galeri Media.</p>
					<Link href="/cms/gallery" className="text-body text-link underline">
						Buka Galeri Media
					</Link>
				</div>
			) : (
				<>
					<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
						{items.map((item) => {
							const alreadySelected = selectedIds.has(item.mediaId);
							const caption = mediaCaption(kind, item);
							return (
								<li key={item.mediaId}>
									<button
										type="button"
										disabled={alreadySelected}
										aria-label={`${alreadySelected ? "Sudah dipakai" : "Pilih"}: ${noun} ${caption}, diunggah ${formatWib(item.createdAt)}`}
										className="focus-ring block w-full overflow-hidden rounded-xl border border-border bg-surface text-left transition-colors enabled:hover:border-primary disabled:opacity-60"
										onClick={() => {
											onSelect({
												mediaId: item.mediaId,
												previewUrl: item.previewUrl,
												width: item.width,
												height: item.height,
											});
											onOpenChange(false);
										}}
									>
										<MediaThumb kind={kind} url={item.previewUrl} />
										<span className="flex items-center justify-between gap-2 p-2 text-caption text-muted-foreground">
											{caption}
											{alreadySelected && (
												<span className="flex items-center gap-1">
													<Check size={14} aria-hidden="true" /> Dipakai
												</span>
											)}
										</span>
									</button>
								</li>
							);
						})}
					</ul>
					<MediaPager
						page={page}
						totalPages={Math.ceil(
							(mediaQuery.data?.total ?? 0) / PICKER_PAGE_SIZE,
						)}
						onPage={setPage}
					/>
				</>
			)}
		</BottomSheet>
	);
}
