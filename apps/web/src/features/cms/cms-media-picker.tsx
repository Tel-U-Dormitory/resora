"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useQuery } from "@tanstack/react-query";
import { Check, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { cmsErrorMessage } from "./cms-ui";

export type SelectedCmsMedia = {
	mediaId: string;
	previewUrl: string | null;
	width: number;
	height: number;
};

export function CmsMediaPickerSheet({
	open,
	onOpenChange,
	selectedIds,
	onSelect,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	selectedIds: ReadonlySet<string>;
	onSelect: (media: SelectedCmsMedia) => void;
}) {
	const mediaQuery = useQuery({
		...trpc.cms.listMedia.queryOptions({ limit: 36, offset: 0 }),
		enabled: open,
		meta: { errorHandledLocally: true },
	});

	const items = mediaQuery.data?.items ?? [];

	return (
		<BottomSheet
			open={open}
			onOpenChange={onOpenChange}
			title="Pilih dari Media CMS"
			description="Gunakan ulang gambar terverifikasi yang sudah diunggah ke CMS tanpa menggandakan file."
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
					<p className="text-body">
						Belum ada gambar terverifikasi di media CMS. Unggah gambar baru
						terlebih dahulu.
					</p>
				</div>
			) : (
				<ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
					{items.map((item) => {
						const alreadySelected = selectedIds.has(item.mediaId);
						return (
							<li
								key={item.mediaId}
								className="overflow-hidden rounded-xl border border-border bg-surface"
							>
								<div className="relative aspect-video bg-surface-subtle">
									{item.previewUrl ? (
										// Short-lived signed private URL; never cached publicly.
										// biome-ignore lint/performance/noImgElement: private signed preview
										<img
											src={item.previewUrl}
											alt={`Media ${item.width}x${item.height}`}
											className="h-full w-full object-cover"
										/>
									) : (
										<div className="flex h-full items-center justify-center text-caption text-muted-foreground">
											Tanpa pratinjau
										</div>
									)}
								</div>
								<div className="flex items-center justify-between gap-2 p-2">
									<span className="text-caption text-muted-foreground">
										{item.width}×{item.height}
									</span>
									<Button
										type="button"
										size="sm"
										variant={alreadySelected ? "outline" : "primary"}
										disabled={alreadySelected}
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
										{alreadySelected ? (
											<>
												<Check
													className="mr-1 h-3.5 w-3.5"
													aria-hidden="true"
												/>
												Dipilih
											</>
										) : (
											"Pilih"
										)}
									</Button>
								</div>
							</li>
						);
					})}
				</ul>
			)}
		</BottomSheet>
	);
}
