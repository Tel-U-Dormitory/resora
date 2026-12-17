"use client";

import { Checkbox } from "@resora/ui/components/checkbox";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckSquare, Images, Trash2, Upload, Video, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ChipTabs } from "@/components/native/chip-tabs";
import {
	ListMessage,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { Page, RefreshButton } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	type CmsMediaItem,
	type CmsMediaKind,
	MediaPager,
	MediaThumb,
	mediaCaption,
} from "./cms-media-grid";
import { CmsNav, ConfirmDialog } from "./cms-shared";
import { cmsErrorMessage, formatWib } from "./cms-ui";
import {
	CMS_UPLOAD_SHOW_PERCENT,
	type CmsUploadProgress,
	uploadCmsImage,
	uploadCmsVideo,
} from "./cms-upload";
import { CmsUploadQueue, type UploadQueueItem } from "./cms-upload-queue";

const GALLERY_PAGE_SIZE = 24;

const EXTENSIONS: Record<string, string[]> = {
	"image/jpeg": [".jpg", ".jpeg"],
	"image/png": [".png"],
	"image/webp": [".webp"],
	"video/mp4": [".mp4"],
};

/** Some systems report an empty MIME type (often .mp4 on Linux): use the extension then. */
function isAcceptedFile(file: File, accept: string) {
	const types = accept.split(",");
	if (file.type) return types.includes(file.type);
	const name = file.name.toLowerCase();
	return types.some((type) =>
		(EXTENSIONS[type] ?? []).some((ext) => name.endsWith(ext)),
	);
}

/** Resolves once the image is in the browser cache (or after 8 s at most). */
function preloadImage(url: string) {
	return new Promise<void>((resolve) => {
		const image = new Image();
		const timer = window.setTimeout(resolve, 8000);
		const finish = () => {
			window.clearTimeout(timer);
			resolve();
		};
		image.onload = finish;
		image.onerror = finish;
		image.src = url;
	});
}

const KINDS = {
	IMAGE: {
		label: "Foto",
		noun: "foto",
		accept: "image/jpeg,image/png,image/webp",
		rule: "JPG, PNG, atau WebP maksimal 10 MB per file.",
		upload: (file: File, onProgress: CmsUploadProgress) =>
			uploadCmsImage(file, "Gambar", onProgress),
	},
	VIDEO: {
		label: "Video",
		noun: "video",
		accept: "video/mp4",
		rule: "MP4 (H.264/AAC) maksimal 100 MB dan 5 menit per file.",
		upload: (file: File, onProgress: CmsUploadProgress) =>
			uploadCmsVideo(file, onProgress),
	},
} as const;

const KIND_TABS = [
	{ value: "IMAGE", label: KINDS.IMAGE.label },
	{ value: "VIDEO", label: KINDS.VIDEO.label },
] as const;

export function CmsMediaGallery() {
	const queryClient = useQueryClient();
	const fileInput = useRef<HTMLInputElement>(null);
	const [kind, setKind] = useState<CmsMediaKind>("IMAGE");
	const [page, setPage] = useState(0);
	const [preview, setPreview] = useState<CmsMediaItem | null>(null);
	const [queue, setQueue] = useState<UploadQueueItem[]>([]);
	const failedFiles = useRef<File[]>([]);
	const [uploading, setUploading] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [brokenPreview, setBrokenPreview] = useState<string | null>(null);
	const [deleting, setDeleting] = useState(false);
	// Drive-style selection: ids on the current page, plus the last clicked
	// index so Shift+click can select a range.
	const [selected, setSelected] = useState<Set<string>>(() => new Set());
	const [anchor, setAnchor] = useState<number | null>(null);
	const [confirmBulk, setConfirmBulk] = useState(false);
	// Count shown in the dialog, fixed when it opens: the selection may change
	// (or empty) while the dialog fades out.
	const [bulkCount, setBulkCount] = useState(0);
	// Items sent for deletion: dimmed and locked until the server answers.
	const [removing, setRemoving] = useState<Set<string>>(() => new Set());
	const selecting = selected.size > 0;
	const config = KINDS[kind];

	const mediaQuery = useQuery({
		...trpc.cms.listMedia.queryOptions({
			kind,
			limit: GALLERY_PAGE_SIZE,
			offset: page * GALLERY_PAGE_SIZE,
		}),
		meta: { errorHandledLocally: true },
	});
	// Warm the other tab's first page so switching Foto/Video shows data at once.
	useEffect(() => {
		void queryClient.prefetchQuery(
			trpc.cms.listMedia.queryOptions({
				kind: kind === "IMAGE" ? "VIDEO" : "IMAGE",
				limit: GALLERY_PAGE_SIZE,
				offset: 0,
			}),
		);
	}, [kind, queryClient]);
	const items = mediaQuery.data?.items ?? [];
	const total = mediaQuery.data?.total ?? 0;
	const storageMissing = mediaQuery.data?.storageAvailable === false;

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });
	const listKey = trpc.cms.listMedia.queryKey({
		kind,
		limit: GALLERY_PAGE_SIZE,
		offset: page * GALLERY_PAGE_SIZE,
	});
	// Take deleted items off the grid now; the refetch runs in the background.
	const dropFromList = (ids: readonly string[]) =>
		queryClient.setQueryData(listKey, (old) => {
			if (!old) return old;
			const gone = new Set(ids);
			const items = old.items.filter((item) => !gone.has(item.mediaId));
			return {
				...old,
				items,
				total: Math.max(old.total - (old.items.length - items.length), 0),
			};
		});

	const clearSelection = () => {
		setSelected(new Set());
		setAnchor(null);
	};
	// A selection belongs to one page of one kind: switching starts fresh.
	const [selectionScope, setSelectionScope] = useState(`${kind}:${page}`);
	if (selectionScope !== `${kind}:${page}`) {
		setSelectionScope(`${kind}:${page}`);
		setSelected(new Set());
		setAnchor(null);
	}
	useEffect(() => {
		if (!selecting) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || confirmBulk) return;
			setSelected(new Set());
			setAnchor(null);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [selecting, confirmBulk]);

	function toggleItem(index: number, range: boolean) {
		const item = items[index];
		if (!item) return;
		const next = new Set(selected);
		if (range && anchor !== null) {
			const [from, to] = anchor < index ? [anchor, index] : [index, anchor];
			for (const other of items.slice(from, to + 1)) next.add(other.mediaId);
		} else if (next.has(item.mediaId)) next.delete(item.mediaId);
		else next.add(item.mediaId);
		setSelected(next);
		// An emptied selection starts fresh: the next Shift+click has no range.
		setAnchor(next.size ? index : null);
	}

	const allSelected = items.length > 0 && selected.size === items.length;

	function askBulkDelete() {
		setBulkCount(selected.size);
		setConfirmBulk(true);
	}

	// The dialog closes at once; the items stay (dimmed) until the server says
	// which were deleted, so nothing looks deleted that was not.
	async function handleBulkDelete() {
		const ids = [...selected];
		if (!ids.length) return;
		setConfirmBulk(false);
		setRemoving(new Set(ids));
		try {
			const result = await trpcClient.cms.deleteMediaMany.mutate({
				mediaIds: ids,
			});
			dropFromList([...result.deleted, ...result.notFound]);
			if (result.deleted.length)
				toast.success(
					`${result.deleted.length} ${config.noun} dihapus dari Galeri Media dan penyimpanan.`,
				);
			if (result.inUse.length)
				toast.warning(
					`${result.inUse.length} ${config.noun} dilewati karena masih dipakai konten. ${config.label} itu tetap terpilih.`,
				);
			if (result.storageFailed)
				toast.warning(
					`${result.storageFailed} file belum terhapus dari penyimpanan dan akan dibersihkan nanti. Galeri sudah bersih.`,
				);
			// Keep only what could not be deleted selected, so it stays visible.
			setSelected(new Set(result.inUse));
			setAnchor(null);
			if (
				result.deleted.length + result.notFound.length >= items.length &&
				page > 0
			)
				setPage(page - 1);
		} catch (error) {
			toast.error(cmsErrorMessage(error));
		} finally {
			setRemoving(new Set());
			void invalidate();
		}
	}

	async function handleDelete() {
		if (!preview) return;
		setDeleting(true);
		try {
			const { mediaId, storageFailed } =
				await trpcClient.cms.deleteMedia.mutate({
					mediaId: preview.mediaId,
				});
			dropFromList([mediaId]);
			if (storageFailed)
				toast.warning(
					"File belum terhapus dari penyimpanan dan akan dibersihkan nanti. Galeri sudah bersih.",
				);
			toast.success(
				`${config.label} dihapus dari Galeri Media dan penyimpanan.`,
			);
			setConfirmDelete(false);
			setPreview(null);
			// Deleting the last item on a page would leave that page empty.
			if (items.length === 1 && page > 0) setPage(page - 1);
			void invalidate();
		} catch (error) {
			toast.error(cmsErrorMessage(error));
			setConfirmDelete(false);
		} finally {
			setDeleting(false);
		}
	}

	// Leave the finished queue on screen briefly, then clear it.
	useEffect(() => {
		if (uploading || queue.length === 0) return;
		// Failed files stay on screen until retried or dismissed.
		if (queue.some((item) => item.status === "failed")) return;
		const timer = window.setTimeout(() => setQueue([]), 4000);
		return () => window.clearTimeout(timer);
	}, [uploading, queue]);

	const setItem = (index: number, patch: Partial<UploadQueueItem>) =>
		setQueue((current) =>
			current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
		);

	// One file at a time, so a failure names its file and the rest continue.
	// A file reaches 100% only once it is in the gallery list on screen.
	async function handleFiles(files: File[]) {
		if (!files.length || uploading) return;
		const shown: number[] = [];
		failedFiles.current = [];
		setUploading(true);
		setQueue(
			files.map((file) => ({ name: file.name, status: "queued", percent: 0 })),
		);
		for (const [index, file] of files.entries()) {
			try {
				const result = await config.upload(file, (status, percent) =>
					setItem(index, { status, percent }),
				);
				setItem(index, { status: "showing", percent: CMS_UPLOAD_SHOW_PERCENT });
				// Same 30-minute signed URL the list will return: fetch it now so
				// the thumbnail is already in the browser cache when the grid renders.
				if (kind === "IMAGE" && result.previewUrl)
					await preloadImage(result.previewUrl);
				shown.push(index);
			} catch (error) {
				setItem(index, { status: "failed" });
				failedFiles.current.push(file);
				toast.error(`${file.name}: ${cmsErrorMessage(error)}`);
			}
		}
		if (shown.length) {
			// New uploads sort first: load page 1 fresh, then show it.
			await queryClient
				.fetchQuery({
					...trpc.cms.listMedia.queryOptions({
						kind,
						limit: GALLERY_PAGE_SIZE,
						offset: 0,
					}),
					staleTime: 0,
				})
				.catch(() => undefined);
			setPage(0);
			void queryClient.invalidateQueries({
				queryKey: trpc.cms.pathKey(),
				refetchType: "none",
			});
			setQueue((current) =>
				current.map((item, i) =>
					shown.includes(i) ? { ...item, status: "done", percent: 100 } : item,
				),
			);
			toast.success(`${shown.length} ${config.noun} masuk Galeri Media.`);
		}
		setUploading(false);
	}

	const uploadButton = (
		<Button
			leftIcon={<Upload size={16} aria-hidden="true" />}
			loading={uploading}
			disabled={storageMissing}
			onClick={() => fileInput.current?.click()}
		>
			{uploading ? "Mengunggah…" : `Unggah ${config.noun}`}
		</Button>
	);

	return (
		<Page
			title="Galeri Media"
			subtitle="Unggah sekali, lalu pakai lewat Pilih dari Media CMS di editor"
			toolbar={<CmsNav />}
			actions={
				<RefreshButton
					label="Refresh galeri"
					onClick={() => void invalidate()}
				/>
			}
		>
			{selecting ? (
				<div
					role="toolbar"
					aria-label="Aksi media terpilih"
					className="fade-in slide-in-from-top-1 sticky top-2 z-20 flex animate-in flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-2 py-1.5 shadow-sm motion-reduce:animate-none"
				>
					<Button
						variant="ghost"
						size="icon"
						aria-label="Batalkan pilihan (Esc)"
						onClick={clearSelection}
					>
						<X size={18} aria-hidden="true" />
					</Button>
					<span className="text-body" aria-live="polite">
						{removing.size > 0
							? `Menghapus ${removing.size}…`
							: `${selected.size} dipilih`}
					</span>
					<div className="ml-auto flex items-center gap-2">
						<Button
							variant="outline"
							leftIcon={<CheckSquare size={16} aria-hidden="true" />}
							onClick={() =>
								allSelected
									? clearSelection()
									: setSelected(new Set(items.map((item) => item.mediaId)))
							}
						>
							{allSelected ? "Batal pilih semua" : "Pilih semua"}
						</Button>
						<Button
							variant="danger"
							leftIcon={<Trash2 size={16} aria-hidden="true" />}
							onClick={askBulkDelete}
							disabled={removing.size > 0}
						>
							Hapus
						</Button>
					</div>
				</div>
			) : (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<ChipTabs
						label="Jenis media"
						value={kind}
						options={KIND_TABS}
						disabled={uploading}
						onValueChange={(value) => {
							setKind(value);
							setPage(0);
						}}
					/>
					{uploadButton}
				</div>
			)}
			<input
				ref={fileInput}
				type="file"
				accept={config.accept}
				multiple
				className="sr-only"
				tabIndex={-1}
				aria-hidden="true"
				onChange={(event) => {
					const files = [...(event.target.files ?? [])];
					event.target.value = "";
					void handleFiles(files);
				}}
			/>
			{/* Drag-and-drop is a shortcut; the Unggah button stays the keyboard path. */}
			{/* biome-ignore lint/a11y/noStaticElementInteractions: pointer-only shortcut, button above is the accessible path */}
			<div
				className={cn(
					"flex flex-col items-center gap-1 rounded-xl border border-dashed px-4 py-5 text-center transition-all duration-200 motion-reduce:transition-none",
					dragging
						? "scale-[1.01] border-primary bg-primary-tint text-primary-text"
						: "border-border text-muted-foreground",
				)}
				onDragOver={(event) => {
					if (uploading || storageMissing) return;
					event.preventDefault();
					setDragging(true);
				}}
				onDragLeave={(event) => {
					if (!event.currentTarget.contains(event.relatedTarget as Node | null))
						setDragging(false);
				}}
				onDrop={(event) => {
					event.preventDefault();
					setDragging(false);
					if (uploading || storageMissing) return;
					const files = [...event.dataTransfer.files].filter((file) =>
						isAcceptedFile(file, config.accept),
					);
					if (files.length < event.dataTransfer.files.length)
						toast.error(`Hanya file ${config.noun} yang didukung.`);
					void handleFiles(files);
				}}
			>
				<Upload
					size={20}
					aria-hidden="true"
					className={cn(
						"transition-transform duration-200 motion-reduce:transition-none",
						dragging && "-translate-y-1",
					)}
				/>
				<p className="text-body">
					{dragging
						? `Lepas untuk mengunggah ${config.noun}`
						: `Seret ${config.noun} ke sini atau gunakan tombol Unggah`}
				</p>
				<p className="text-caption">
					{config.rule} File tetap privat sampai dipakai konten yang terbit.
				</p>
			</div>
			<CmsUploadQueue
				items={queue}
				noun={config.noun}
				onRetry={() => void handleFiles([...failedFiles.current])}
				onDismiss={() => setQueue([])}
			/>
			{storageMissing && (
				<p role="status" className="text-body text-warning">
					Penyimpanan media belum dikonfigurasi di server ini.
				</p>
			)}

			{mediaQuery.isPending ? (
				<ListSkeleton rows={4} label="Memuat media…" />
			) : mediaQuery.isError ? (
				<ListMessage
					alert
					title="Galeri belum bisa dimuat"
					description={cmsErrorMessage(mediaQuery.error)}
					action={
						<Button variant="outline" onClick={() => void mediaQuery.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : items.length === 0 ? (
				<ListMessage
					icon={kind === "IMAGE" ? <Images /> : <Video />}
					title={`Belum ada ${config.noun}`}
					description={`Unggah ${config.noun} agar bisa dipakai ulang di editor.`}
				/>
			) : (
				<section aria-labelledby="cms-gallery-label" className="space-y-2">
					<div className="flex flex-wrap items-baseline justify-between gap-2">
						<SectionLabel id="cms-gallery-label">
							{total} {config.noun}
						</SectionLabel>
						<p className="text-caption text-muted-foreground max-md:hidden">
							Centang untuk memilih banyak · Shift+klik untuk rentang · Esc
							untuk batal
						</p>
					</div>
					<ul className="grid select-none grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
						{items.map((item, index) => {
							const checked = selected.has(item.mediaId);
							const busy = removing.has(item.mediaId);
							const name = `${config.noun} ${mediaCaption(kind, item)}`;
							return (
								<li
									key={item.mediaId}
									className={cn(
										"group relative transition-opacity duration-200 motion-reduce:transition-none",
										busy && "pointer-events-none opacity-40",
									)}
									aria-busy={busy || undefined}
								>
									<button
										type="button"
										aria-label={
											selecting
												? `${checked ? "Batal pilih" : "Pilih"} ${name}`
												: `Lihat ${name}, diunggah ${formatWib(item.createdAt)}`
										}
										aria-pressed={selecting ? checked : undefined}
										className={cn(
											"focus-ring block w-full overflow-hidden rounded-xl border bg-surface text-left transition-[border-color,box-shadow,transform] duration-150 motion-reduce:transition-none",
											checked
												? "scale-[0.97] border-primary ring-2 ring-primary"
												: "border-border hover:border-primary",
										)}
										onClick={(event) => {
											// While selecting (or with Ctrl/⌘/Shift) a click selects,
											// as in Drive; otherwise it opens the preview.
											if (
												selecting ||
												event.shiftKey ||
												event.metaKey ||
												event.ctrlKey
											)
												toggleItem(index, event.shiftKey);
											else setPreview(item);
										}}
									>
										<MediaThumb kind={kind} url={item.previewUrl} />
										<span
											className={cn(
												"block space-y-0.5 p-2 text-caption",
												checked && "bg-primary-tint",
											)}
										>
											<span className="block text-foreground">
												{mediaCaption(kind, item)}
											</span>
											<span className="block text-muted-foreground">
												{formatWib(item.createdAt)}
											</span>
										</span>
									</button>
									{/* Sibling, not nested: a checkbox inside a button is invalid. */}
									<Checkbox
										checked={checked}
										onCheckedChange={(_, details) =>
											toggleItem(
												index,
												(details.event as MouseEvent).shiftKey === true,
											)
										}
										aria-label={`Pilih ${name}`}
										className={cn(
											"absolute top-2 left-2 z-10 size-6 rounded-full border-2 border-white bg-black/35 text-primary-foreground shadow-md backdrop-blur-sm transition-opacity duration-150 after:-inset-2 data-checked:border-primary motion-reduce:transition-none",
											selecting || checked
												? "opacity-100"
												: "opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100",
										)}
									/>
								</li>
							);
						})}
					</ul>
					<MediaPager
						page={page}
						totalPages={Math.ceil(total / GALLERY_PAGE_SIZE)}
						onPage={setPage}
					/>
				</section>
			)}

			<Dialog
				open={preview !== null}
				onOpenChange={(open) => {
					if (!open) setPreview(null);
				}}
			>
				<DialogContent className="min-[1200px]:max-w-3xl">
					<DialogTitle className="mb-1 text-title">
						Pratinjau {config.noun}
					</DialogTitle>
					<DialogDescription className="mb-4 text-caption text-muted-foreground">
						{preview &&
							`${mediaCaption(kind, preview)} · diunggah ${formatWib(preview.createdAt)}`}
					</DialogDescription>
					{preview?.previewUrl && brokenPreview !== preview.mediaId ? (
						kind === "IMAGE" ? (
							// biome-ignore lint/performance/noImgElement: private signed preview
							<img
								src={preview.previewUrl}
								alt="Pratinjau media"
								className="max-h-[60dvh] w-full rounded-lg object-contain"
								onError={() => setBrokenPreview(preview.mediaId)}
							/>
						) : (
							// biome-ignore lint/a11y/useMediaCaption: editorial upload has no caption track
							<video
								src={preview.previewUrl}
								controls
								playsInline
								className="max-h-[60dvh] w-full rounded-lg bg-black"
								onError={() => setBrokenPreview(preview.mediaId)}
							/>
						)
					) : (
						<p className="text-body text-muted-foreground">
							{preview?.previewUrl
								? "File tidak ditemukan di penyimpanan. Hapus saja item ini."
								: "Pratinjau tidak tersedia."}
						</p>
					)}
					<div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
						<Button
							variant="danger"
							leftIcon={<Trash2 size={16} aria-hidden="true" />}
							onClick={() => setConfirmDelete(true)}
						>
							Hapus {config.noun}
						</Button>
						<DialogClose render={<Button variant="outline" />}>
							Tutup
						</DialogClose>
					</div>
				</DialogContent>
			</Dialog>
			<ConfirmDialog
				open={confirmDelete}
				onOpenChange={(open) => {
					if (!deleting) setConfirmDelete(open);
				}}
				title={`Hapus ${config.noun} ini?`}
				description={`File akan dihapus permanen dari Galeri Media dan penyimpanan, dan tidak bisa dikembalikan. ${config.label} yang masih dipakai konten tidak bisa dihapus.`}
				confirmLabel="Hapus permanen"
				loading={deleting}
				onConfirm={() => void handleDelete()}
			/>
			<ConfirmDialog
				open={confirmBulk}
				onOpenChange={setConfirmBulk}
				title={`Hapus ${bulkCount} ${config.noun}?`}
				description={`File terpilih akan dihapus permanen dari Galeri Media dan penyimpanan, dan tidak bisa dikembalikan. ${config.label} yang masih dipakai konten (draft maupun terbit) dilewati dan tidak dihapus.`}
				confirmLabel={`Hapus ${bulkCount} permanen`}
				onConfirm={() => void handleBulkDelete()}
			/>
		</Page>
	);
}
