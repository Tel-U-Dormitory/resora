"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowUp,
	ImagePlus,
	Images,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Page, RefreshButton } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc, trpcClient } from "@/utils/trpc";
import { CmsMediaPickerSheet } from "./cms-media-picker";
import { CmsNav, CmsPublishBar } from "./cms-shared";
import { cmsErrorMessage, formatWib } from "./cms-ui";
import { uploadCmsImage } from "./cms-upload";

type TourGroupKey = "aerial" | "closeUps";

type TourDraftItem = {
	mediaId: string;
	previewUrl: string | null;
	title: string;
	narrative: string;
	focus: string;
	altText: string;
};

function tourSignature(aerial: TourDraftItem[], closeUps: TourDraftItem[]) {
	const strip = ({ previewUrl: _previewUrl, ...rest }: TourDraftItem) => rest;
	return JSON.stringify([aerial.map(strip), closeUps.map(strip)]);
}

/** "x% y%" to marker position; invalid input hides the marker. */
function focusPoint(focus: string) {
	const match = /^\s*(\d{1,3})%\s+(\d{1,3})%\s*$/.exec(focus);
	return match ? { left: `${match[1]}%`, top: `${match[2]}%` } : null;
}

export function CmsPhotoTourManager() {
	const queryClient = useQueryClient();
	const [groupTab, setGroupTab] = useState<TourGroupKey>("aerial");
	const [aerial, setAerial] = useState<TourDraftItem[]>([]);
	const [closeUps, setCloseUps] = useState<TourDraftItem[]>([]);
	const [pickerOpen, setPickerOpen] = useState(false);
	const [uploading, setUploading] = useState(0);
	const [uploadPercent, setUploadPercent] = useState(0);
	const fileInput = useRef<HTMLInputElement>(null);
	const loadedVersion = useRef<number | null>(null);
	const [baseline, setBaseline] = useState(() => tourSignature([], []));

	const detailQuery = useQuery({
		...trpc.cms.photoTourDetail.queryOptions(),
		meta: { errorHandledLocally: true },
	});
	const detail = detailQuery.data;

	useEffect(() => {
		if (!detail || loadedVersion.current === detail.version) return;
		loadedVersion.current = detail.version;
		const toDraft = (item: TourDraftItem): TourDraftItem => ({
			mediaId: item.mediaId,
			previewUrl: item.previewUrl,
			title: item.title,
			narrative: item.narrative,
			focus: item.focus,
			altText: item.altText,
		});
		const nextAerial = detail.aerial.map(toDraft);
		const nextCloseUps = detail.closeUps.map(toDraft);
		setAerial(nextAerial);
		setCloseUps(nextCloseUps);
		setBaseline(tourSignature(nextAerial, nextCloseUps));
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
				const uploaded = await uploadCmsImage(
					file,
					"Foto tur",
					(_stage, percent) => setUploadPercent(percent),
				);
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
	const dirty = tourSignature(aerial, closeUps) !== baseline;
	const status = detail?.status ?? "DRAFT";
	const missing = [
		aerial.length < 3 ? `${3 - aerial.length} foto udara` : null,
		closeUps.length < 2 ? `${2 - closeUps.length} foto dekat` : null,
	].filter(Boolean);
	const notReadyReason = readyToPublish
		? null
		: `Tambahkan ${missing.join(" dan ")} lagi untuk bisa menerbitkan.`;
	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending ||
		uploading > 0;

	return (
		<Page
			title="Tur Foto Asrama"
			subtitle="Foto udara (minimal 3) dan foto dekat (minimal 2) untuk beranda dan halaman asrama"
			toolbar={<CmsNav />}
			task
			actions={
				<RefreshButton
					label="Refresh tur foto"
					onClick={() => void invalidate()}
				/>
			}
		>
			{detail?.updatedAt && (
				<p className="text-caption text-muted-foreground">
					Terakhir diubah {formatWib(detail.updatedAt)}
				</p>
			)}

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

			<Tabs
				value={groupTab}
				onValueChange={(value) => setGroupTab(value as TourGroupKey)}
			>
				<TabsList aria-label="Grup foto">
					<TabsTrigger value="aerial">
						Foto udara ({aerial.length}/3)
					</TabsTrigger>
					<TabsTrigger value="closeUps">
						Foto dekat ({closeUps.length}/2)
					</TabsTrigger>
				</TabsList>
			</Tabs>

			<div className="flex flex-wrap gap-2">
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
					{uploading > 0 ? `Mengunggah… ${uploadPercent}%` : "Unggah foto baru"}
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
								<div className="relative overflow-hidden rounded-xl bg-surface-subtle">
									{item.previewUrl ? (
										<button
											type="button"
											aria-label={`Pilih titik fokus foto ${index + 1}`}
											className="focus-ring relative block w-full cursor-crosshair"
											onClick={(event) => {
												// Keyboard activation has no position; use the text field.
												if (!event.detail) return;
												const box = event.currentTarget.getBoundingClientRect();
												const percent = (value: number) =>
													Math.round(Math.min(1, Math.max(0, value)) * 100);
												const focus = `${percent((event.clientX - box.left) / box.width)}% ${percent((event.clientY - box.top) / box.height)}%`;
												setCurrentItems((prev) =>
													prev.map((row, i) =>
														i === index ? { ...row, focus } : row,
													),
												);
											}}
										>
											{/* biome-ignore lint/performance/noImgElement: private signed preview */}
											<img
												loading="lazy"
												decoding="async"
												src={item.previewUrl}
												alt={item.altText}
												className="block h-auto w-full"
											/>
											{focusPoint(item.focus) && (
												<span
													aria-hidden="true"
													style={focusPoint(item.focus) ?? undefined}
													className="pointer-events-none absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary shadow-lg"
												/>
											)}
										</button>
									) : (
										<div className="flex aspect-video items-center justify-center text-caption text-muted-foreground">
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
										Titik fokus (klik pada foto)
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
									<p className="font-normal text-caption text-muted-foreground">
										Bagian foto yang tetap terlihat saat dipotong.
									</p>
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

			<CmsPublishBar
				status={status}
				dirty={dirty}
				busy={busy || !detail}
				subject="tur foto"
				notReadyReason={status === "PUBLISHED" ? null : notReadyReason}
				saveLabel={status === "PUBLISHED" ? "Simpan perubahan" : "Simpan draft"}
				saveDisabled={!dirty}
				saving={saveMutation.isPending}
				onSave={() => saveMutation.mutate()}
				publishing={publishMutation.isPending}
				onPublish={() => publishMutation.mutate()}
				unpublishing={unpublishMutation.isPending}
				onUnpublish={() => unpublishMutation.mutateAsync()}
			/>
		</Page>
	);
}
