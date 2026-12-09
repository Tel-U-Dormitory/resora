"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowLeft,
	ArrowUp,
	CheckCircle2,
	EyeOff,
	ImagePlus,
	Images,
	RefreshCw,
	Send,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	ImageUploadError,
	prepareImageForUpload,
	putToPresignedUrl,
} from "@/utils/image-upload";
import { trpc, trpcClient } from "@/utils/trpc";
import { StatusPill } from "./cms-list";
import { CmsMediaPickerSheet } from "./cms-media-picker";
import { cmsErrorMessage, formatWib } from "./cms-ui";

type TourGroupKey = "aerial" | "closeUps";

type TourDraftItem = {
	mediaId: string;
	previewUrl: string | null;
	title: string;
	narrative: string;
	focus: string;
	altText: string;
};

async function uploadTourImage(file: File) {
	const blob = await prepareImageForUpload(file, "Foto tur");
	const intent = await trpcClient.cms.createUploadIntent.mutate({
		contentType: "image/jpeg",
	});
	if (!(await putToPresignedUrl(intent.upload, blob))) {
		throw new ImageUploadError(
			"Gambar gagal diunggah. Periksa koneksi lalu coba lagi.",
		);
	}
	return trpcClient.cms.completeUpload.mutate({
		uploadIntentId: intent.uploadIntentId,
	});
}

export function CmsPhotoTourManager() {
	const queryClient = useQueryClient();
	const [groupTab, setGroupTab] = useState<TourGroupKey>("aerial");
	const [aerial, setAerial] = useState<TourDraftItem[]>([]);
	const [closeUps, setCloseUps] = useState<TourDraftItem[]>([]);
	const [pickerOpen, setPickerOpen] = useState(false);
	const [uploading, setUploading] = useState(0);
	const fileInput = useRef<HTMLInputElement>(null);
	const loadedVersion = useRef<number | null>(null);

	const detailQuery = useQuery({
		...trpc.cms.photoTourDetail.queryOptions(),
		meta: { errorHandledLocally: true },
	});
	const detail = detailQuery.data;

	useEffect(() => {
		if (!detail || loadedVersion.current === detail.version) return;
		loadedVersion.current = detail.version;
		setAerial(
			detail.aerial.map((item) => ({
				mediaId: item.mediaId,
				previewUrl: item.previewUrl,
				title: item.title,
				narrative: item.narrative,
				focus: item.focus,
				altText: item.altText,
			})),
		);
		setCloseUps(
			detail.closeUps.map((item) => ({
				mediaId: item.mediaId,
				previewUrl: item.previewUrl,
				title: item.title,
				narrative: item.narrative,
				focus: item.focus,
				altText: item.altText,
			})),
		);
	}, [detail]);

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });

	const currentItems = groupTab === "aerial" ? aerial : closeUps;
	const setCurrentItems = groupTab === "aerial" ? setAerial : setCloseUps;

	const saveMutation = useMutation({
		mutationFn: async () => {
			if (!detail) return null;
			return trpcClient.cms.savePhotoTour.mutate({
				expectedVersion: detail.version,
				aerial: aerial.map((item) => ({
					mediaId: item.mediaId,
					title: item.title.trim(),
					narrative: item.narrative.trim(),
					focus: item.focus.trim(),
					altText: item.altText.trim(),
				})),
				closeUps: closeUps.map((item) => ({
					mediaId: item.mediaId,
					title: item.title.trim(),
					narrative: item.narrative.trim(),
					focus: item.focus.trim(),
					altText: item.altText.trim(),
				})),
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Tur foto disimpan.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const publishMutation = useMutation({
		mutationFn: async () => {
			if (!detail) return null;
			const saved = await trpcClient.cms.savePhotoTour.mutate({
				expectedVersion: detail.version,
				aerial: aerial.map((item) => ({
					mediaId: item.mediaId,
					title: item.title.trim(),
					narrative: item.narrative.trim(),
					focus: item.focus.trim(),
					altText: item.altText.trim(),
				})),
				closeUps: closeUps.map((item) => ({
					mediaId: item.mediaId,
					title: item.title.trim(),
					narrative: item.narrative.trim(),
					focus: item.focus.trim(),
					altText: item.altText.trim(),
				})),
			});
			return trpcClient.cms.publishPhotoTour.mutate({
				expectedVersion: saved.version,
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Tur foto diterbitkan ke website.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const unpublishMutation = useMutation({
		mutationFn: async () => {
			if (!detail) return null;
			return trpcClient.cms.unpublishPhotoTour.mutate({
				expectedVersion: detail.version,
			});
		},
		onSuccess: async (result) => {
			if (!result) return;
			toast.success("Tur foto ditarik dari website.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const retrySyncMutation = useMutation({
		mutationFn: () => trpcClient.cms.retryMediaSync.mutate(),
		onSuccess: async () => {
			toast.success("Sinkronisasi media dijalankan ulang.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	async function handleUpload(files: FileList | null) {
		if (!files?.length) return;
		for (const file of [...files]) {
			setUploading((n) => n + 1);
			try {
				const uploaded = await uploadTourImage(file);
				setCurrentItems((prev) => [
					...prev,
					{
						mediaId: uploaded.mediaId,
						previewUrl: uploaded.previewUrl,
						title: "Foto Asrama",
						narrative: "",
						focus: "50% 50%",
						altText: "Foto kawasan asrama Telkom University",
					},
				]);
			} catch (error) {
				toast.error(cmsErrorMessage(error));
			} finally {
				setUploading((n) => n - 1);
			}
		}
		if (fileInput.current) fileInput.current.value = "";
	}

	function moveItem(index: number, target: number) {
		setCurrentItems((prev) => {
			const next = [...prev];
			const [moved] = next.splice(index, 1);
			if (!moved) return prev;
			next.splice(target, 0, moved);
			return next;
		});
	}

	const readyToPublish = aerial.length >= 3 && closeUps.length >= 2;
	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending ||
		uploading > 0;

	return (
		<Page
			title="Tur Foto Asrama"
			subtitle="Kelola grup foto udara (min 3) dan foto dekat (min 2) untuk hero, HomeScenes, cover, dan halaman /asrama"
			actions={
				<AppBarAction
					label="Perbarui tur foto"
					icon={<RefreshCw aria-hidden="true" />}
					onClick={() => void invalidate()}
				/>
			}
		>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<Link
					href="/cms"
					className="inline-flex items-center gap-1.5 text-body text-link underline"
				>
					<ArrowLeft className="h-4 w-4" aria-hidden="true" />
					Kembali ke CMS
				</Link>
				{detail && (
					<div className="flex items-center gap-2">
						<StatusPill status={detail.status} />
						<span className="text-caption text-muted-foreground">
							v{detail.version}
							{detail.updatedAt ? ` · ${formatWib(detail.updatedAt)}` : ""}
						</span>
					</div>
				)}
			</div>

			{detail && detail.pendingMediaSync > 0 && (
				<div
					role="status"
					className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-body"
				>
					<span className="flex items-center gap-2">
						<TriangleAlert
							className="h-4 w-4 shrink-0 text-warning"
							aria-hidden="true"
						/>
						{detail.pendingMediaSync} media publik belum selesai sinkron.
					</span>
					<Button
						type="button"
						size="sm"
						variant="outline"
						loading={retrySyncMutation.isPending}
						onClick={() => retrySyncMutation.mutate()}
					>
						Sinkronkan ulang
					</Button>
				</div>
			)}

			<div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-subtle px-4 py-3 text-caption">
				<span className="flex items-center gap-2">
					{readyToPublish ? (
						<CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
					) : (
						<TriangleAlert
							className="h-4 w-4 text-warning"
							aria-hidden="true"
						/>
					)}
					Kesiapan terbit: Aerial <strong>{aerial.length}/3</strong> · Close-ups{" "}
					<strong>{closeUps.length}/2</strong>
				</span>
				<div className="flex flex-wrap gap-2">
					<Button
						type="button"
						variant="outline"
						disabled={busy}
						loading={saveMutation.isPending}
						onClick={() => saveMutation.mutate()}
					>
						Simpan draft
					</Button>
					{detail?.status === "PUBLISHED" ? (
						<Button
							type="button"
							variant="outline"
							disabled={busy}
							loading={unpublishMutation.isPending}
							leftIcon={<EyeOff size={15} aria-hidden="true" />}
							onClick={() => unpublishMutation.mutate()}
						>
							Tarik dari website
						</Button>
					) : (
						<Button
							type="button"
							disabled={busy || !readyToPublish}
							loading={publishMutation.isPending}
							leftIcon={<Send size={15} aria-hidden="true" />}
							onClick={() => publishMutation.mutate()}
						>
							Terbitkan
						</Button>
					)}
				</div>
			</div>

			<Tabs
				value={groupTab}
				onValueChange={(value) => setGroupTab(value as TourGroupKey)}
			>
				<TabsList className="mb-4">
					<TabsTrigger value="aerial">
						Foto Udara / Aerial ({aerial.length})
					</TabsTrigger>
					<TabsTrigger value="closeUps">
						Foto Dekat / Close-ups ({closeUps.length})
					</TabsTrigger>
				</TabsList>
			</Tabs>

			<div className="mb-4 flex flex-wrap gap-2">
				<input
					ref={fileInput}
					type="file"
					accept="image/jpeg,image/png,image/webp"
					multiple
					className="sr-only"
					onChange={(event) => void handleUpload(event.target.files)}
				/>
				<Button
					type="button"
					variant="outline"
					leftIcon={<ImagePlus size={16} aria-hidden="true" />}
					loading={uploading > 0}
					disabled={busy}
					onClick={() => fileInput.current?.click()}
				>
					{uploading > 0 ? "Mengunggah…" : "Unggah foto baru"}
				</Button>
				<Button
					type="button"
					variant="outline"
					leftIcon={<Images size={16} aria-hidden="true" />}
					disabled={busy}
					onClick={() => setPickerOpen(true)}
				>
					Pilih dari Media CMS
				</Button>
			</div>

			{currentItems.length === 0 ? (
				<p className="rounded-2xl border border-border border-dashed p-6 text-center text-body text-muted-foreground">
					Belum ada foto pada grup ini. Unggah atau pilih dari Media CMS.
				</p>
			) : (
				<ul className="space-y-4">
					{currentItems.map((item, index) => (
						<li
							key={`${item.mediaId}-${index}`}
							className="grid gap-4 rounded-2xl border border-border bg-surface p-4 md:grid-cols-[220px_1fr]"
						>
							<div className="space-y-2">
								<div className="relative aspect-video overflow-hidden rounded-xl bg-surface-subtle">
									{item.previewUrl ? (
										// biome-ignore lint/performance/noImgElement: private signed preview
										<img
											src={item.previewUrl}
											alt={item.altText}
											style={{ objectPosition: item.focus }}
											className="h-full w-full object-cover"
										/>
									) : (
										<div className="flex h-full items-center justify-center text-caption text-muted-foreground">
											Tanpa pratinjau
										</div>
									)}
									<span className="absolute top-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-caption text-white">
										#{index + 1}
									</span>
								</div>
								<div className="flex justify-end gap-1">
									<IconAction
										label={`Geser foto ${index + 1} ke atas`}
										tooltip="Geser ke atas"
										disabled={index === 0}
										icon={<ArrowUp size={15} aria-hidden="true" />}
										onClick={() => moveItem(index, index - 1)}
									/>
									<IconAction
										label={`Geser foto ${index + 1} ke bawah`}
										tooltip="Geser ke bawah"
										disabled={index === currentItems.length - 1}
										icon={<ArrowDown size={15} aria-hidden="true" />}
										onClick={() => moveItem(index, index + 1)}
									/>
									<IconAction
										label={`Hapus foto ${index + 1}`}
										tooltip="Hapus dari grup"
										tone="danger"
										icon={<Trash2 size={15} aria-hidden="true" />}
										onClick={() =>
											setCurrentItems((prev) =>
												prev.filter((_, i) => i !== index),
											)
										}
									/>
								</div>
							</div>

							<div className="grid gap-3 sm:grid-cols-2">
								<div className="space-y-1">
									<Label htmlFor={`tour-title-${groupTab}-${index}`}>
										Judul foto
									</Label>
									<Input
										id={`tour-title-${groupTab}-${index}`}
										value={item.title}
										maxLength={120}
										onChange={(e) =>
											setCurrentItems((prev) =>
												prev.map((row, i) =>
													i === index ? { ...row, title: e.target.value } : row,
												),
											)
										}
									/>
								</div>
								<div className="space-y-1">
									<Label htmlFor={`tour-focus-${groupTab}-${index}`}>
										Titik fokus CSS (0..100%)
									</Label>
									<Input
										id={`tour-focus-${groupTab}-${index}`}
										value={item.focus}
										placeholder="58% 45%"
										onChange={(e) =>
											setCurrentItems((prev) =>
												prev.map((row, i) =>
													i === index ? { ...row, focus: e.target.value } : row,
												),
											)
										}
									/>
								</div>
								<div className="space-y-1 sm:col-span-2">
									<Label htmlFor={`tour-alt-${groupTab}-${index}`}>
										Teks alternatif (wajib)
									</Label>
									<Input
										id={`tour-alt-${groupTab}-${index}`}
										value={item.altText}
										maxLength={200}
										onChange={(e) =>
											setCurrentItems((prev) =>
												prev.map((row, i) =>
													i === index
														? { ...row, altText: e.target.value }
														: row,
												),
											)
										}
									/>
								</div>
								<div className="space-y-1 sm:col-span-2">
									<Label htmlFor={`tour-narrative-${groupTab}-${index}`}>
										Narasi (opsional)
									</Label>
									<Textarea
										id={`tour-narrative-${groupTab}-${index}`}
										rows={2}
										maxLength={600}
										value={item.narrative}
										onChange={(e) =>
											setCurrentItems((prev) =>
												prev.map((row, i) =>
													i === index
														? { ...row, narrative: e.target.value }
														: row,
												),
											)
										}
									/>
								</div>
							</div>
						</li>
					))}
				</ul>
			)}

			<CmsMediaPickerSheet
				open={pickerOpen}
				onOpenChange={setPickerOpen}
				selectedIds={new Set(currentItems.map((m) => m.mediaId))}
				onSelect={(selected) =>
					setCurrentItems((prev) => [
						...prev,
						{
							mediaId: selected.mediaId,
							previewUrl: selected.previewUrl,
							title: "Foto Asrama",
							narrative: "",
							focus: "50% 50%",
							altText: "Foto kawasan asrama Telkom University",
						},
					])
				}
			/>
		</Page>
	);
}
