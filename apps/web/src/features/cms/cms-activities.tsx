"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowLeft,
	ArrowUp,
	Calendar,
	EyeOff,
	ImagePlus,
	Images,
	Play,
	Plus,
	RefreshCw,
	Search,
	Send,
	Star,
	Trash2,
	Video,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
	ImageUploadError,
	prepareImageForUpload,
	putToPresignedUrl,
} from "@/utils/image-upload";
import { trpc, trpcClient } from "@/utils/trpc";
import { useDebouncedValue } from "@/utils/use-debounced-value";
import { StatusPill } from "./cms-list";
import { CmsMediaPickerSheet } from "./cms-media-picker";
import {
	CMS_MAX_IMAGES,
	CMS_STATUSES,
	type CmsStatus,
	cmsErrorMessage,
	type EditorDraftTarget,
	formatWib,
	PublishAfterCreateError,
	persistEditorDraft,
	publishEditorDraft,
	statusLabel,
	toParagraphs,
} from "./cms-ui";

type ActivityImage = {
	mediaId: string;
	altText: string;
	previewUrl: string | null;
};

type ActivityVideoDraft =
	| {
			sourceKind: "YOUTUBE_VIDEO";
			youtubeUrl: string;
			title: string;
			caption: string;
	  }
	| {
			sourceKind: "UPLOADED_VIDEO";
			mediaId: string;
			title: string;
			caption: string;
	  };

type ActivityDraft = {
	title: string;
	summary: string;
	startsAtLocal: string;
	description: string;
	media: ActivityImage[];
	videos: ActivityVideoDraft[];
};

const MAX_ACTIVITY_VIDEOS = 3;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

async function uploadActivityVideo(file: File) {
	if (file.type && file.type !== "video/mp4") {
		throw new Error("Hanya file video MP4 (H.264/AAC) yang didukung.");
	}
	if (file.size > MAX_VIDEO_BYTES) {
		throw new Error("Ukuran video melebihi batas maksimum 100 MB.");
	}
	const intent = await trpcClient.cms.createVideoUploadIntent.mutate({
		contentType: "video/mp4",
	});
	if (!(await putToPresignedUrl(intent.upload, file))) {
		throw new Error("Video gagal diunggah. Periksa koneksi lalu coba lagi.");
	}
	return trpcClient.cms.completeVideoUpload.mutate({
		uploadIntentId: intent.uploadIntentId,
	});
}

function isoToWibLocalInput(iso: string | Date | null | undefined) {
	if (!iso) return "";
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return "";
	const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
	return new Date(wibMs).toISOString().slice(0, 16);
}

function wibLocalInputToIso(localValue: string) {
	const trimmed = localValue.trim();
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) return null;
	return `${trimmed}:00+07:00`;
}

async function uploadActivityImage(file: File) {
	const blob = await prepareImageForUpload(file, "Gambar kegiatan");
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

export function CmsActivityList() {
	const queryClient = useQueryClient();
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState<CmsStatus | "">("");
	const query = useDebouncedValue(search.trim());

	const listQuery = useQuery({
		...trpc.cms.activities.queryOptions({
			query: query.length ? query : undefined,
			status: status || undefined,
			limit: 30,
			offset: 0,
		}),
		meta: { errorHandledLocally: true },
	});

	const items = listQuery.data?.items ?? [];

	return (
		<Page
			title="Kegiatan Editorial Website"
			subtitle="Kelola agenda & dokumentasi kegiatan manual untuk landing page (tanpa Events operasional)"
			actions={
				<AppBarAction
					label="Perbarui daftar kegiatan"
					icon={<RefreshCw aria-hidden="true" />}
					onClick={() =>
						void queryClient.invalidateQueries({
							queryKey: trpc.cms.pathKey(),
						})
					}
				/>
			}
			fab={
				<Fab
					href={"/cms/events/new" as Route}
					icon={<Plus aria-hidden="true" />}
					label="Tambah kegiatan"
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
				<div className="flex flex-wrap items-center gap-2">
					<div className="relative">
						<Search
							size={15}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							aria-label="Cari kegiatan"
							placeholder="Cari judul kegiatan…"
							className="pl-8"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
						/>
					</div>
					<Select
						aria-label="Filter status kegiatan"
						value={status}
						onChange={(e) => setStatus(e.target.value as CmsStatus | "")}
					>
						<option value="">Semua status</option>
						{CMS_STATUSES.map((s) => (
							<option key={s} value={s}>
								{statusLabel(s)}
							</option>
						))}
					</Select>
				</div>
			</div>

			<SectionLabel>
				Daftar kegiatan ({listQuery.data?.total ?? 0})
			</SectionLabel>

			{listQuery.isPending ? (
				<ListSkeleton rows={5} />
			) : listQuery.isError ? (
				<ListMessage
					tone="danger"
					title="Gagal memuat kegiatan"
					description={cmsErrorMessage(listQuery.error)}
				/>
			) : items.length === 0 ? (
				<ListMessage
					title="Belum ada kegiatan editorial"
					description="Klik tombol tambah untuk menulis kegiatan baru."
				/>
			) : (
				<ListGroup>
					{items.map((item) => (
						<ListRow
							key={item.id}
							href={`/cms/events/${item.id}` as Route}
							leading={<Calendar className="h-5 w-5 text-muted-foreground" />}
							title={item.title}
							supporting={item.summary ?? "Tanpa ringkasan"}
							meta={`Mulai: ${formatWib(item.startsAt)} · v${item.version}`}
							trailing={<StatusPill status={item.status} />}
						/>
					))}
				</ListGroup>
			)}
		</Page>
	);
}

const emptyActivity: ActivityDraft = {
	title: "",
	summary: "",
	startsAtLocal: "",
	description: "",
	media: [],
	videos: [],
};

export function CmsActivityEditor({ contentId }: { contentId?: string }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [tab, setTab] = useState<"write" | "preview">("write");
	const [draft, setDraft] = useState<ActivityDraft>(emptyActivity);
	const [baseline, setBaseline] = useState<ActivityDraft>(emptyActivity);
	const [createdTarget, setCreatedTarget] = useState<EditorDraftTarget | null>(
		null,
	);
	const [pickerOpen, setPickerOpen] = useState(false);
	const [uploading, setUploading] = useState(0);
	const [youtubeInput, setYoutubeInput] = useState("");
	const fileInput = useRef<HTMLInputElement>(null);
	const videoInput = useRef<HTMLInputElement>(null);
	const loadedVersion = useRef<number | null>(null);

	const detailQuery = useQuery({
		...trpc.cms.activityDetail.queryOptions({ contentId: contentId ?? "" }),
		enabled: Boolean(contentId),
		meta: { errorHandledLocally: true },
	});
	const detail = detailQuery.data;

	useEffect(() => {
		if (!detail || loadedVersion.current === detail.version) return;
		loadedVersion.current = detail.version;
		const next: ActivityDraft = {
			title: detail.title,
			summary: detail.summary ?? "",
			startsAtLocal: isoToWibLocalInput(detail.startsAt),
			description: detail.description,
			media: detail.media.map((m) => ({
				mediaId: m.mediaId,
				altText: m.altText,
				previewUrl: m.previewUrl,
			})),
			videos: (detail.videos ?? []).map(
				(v): ActivityVideoDraft =>
					v.sourceKind === "YOUTUBE_VIDEO"
						? {
								sourceKind: "YOUTUBE_VIDEO",
								youtubeUrl: `https://youtu.be/${v.youtubeId ?? ""}`,
								title: v.title ?? "",
								caption: v.caption ?? "",
							}
						: {
								sourceKind: "UPLOADED_VIDEO",
								mediaId: v.mediaId ?? "",
								title: v.title ?? "",
								caption: v.caption ?? "",
							},
			),
		};
		setDraft(next);
		setBaseline(next);
	}, [detail]);

	const currentTarget: EditorDraftTarget | null = contentId
		? detail
			? { id: contentId, version: detail.version }
			: null
		: createdTarget;

	function buildPayload() {
		const startsAt = wibLocalInputToIso(draft.startsAtLocal);
		if (!startsAt) return null;
		return {
			title: draft.title.trim(),
			summary: draft.summary.trim() || null,
			startsAt,
			description: draft.description.trim(),
			media: draft.media.map((m) => ({
				mediaId: m.mediaId,
				altText: m.altText.trim(),
			})),
			videos: draft.videos.map((v) =>
				v.sourceKind === "YOUTUBE_VIDEO"
					? {
							sourceKind: "YOUTUBE_VIDEO" as const,
							youtubeUrl: v.youtubeUrl.trim(),
							title: v.title.trim() || null,
							caption: v.caption.trim() || null,
							posterMediaId: null,
						}
					: {
							sourceKind: "UPLOADED_VIDEO" as const,
							mediaId: v.mediaId,
							title: v.title.trim() || null,
							caption: v.caption.trim() || null,
							posterMediaId: null,
						},
			),
		};
	}

	const dirty = JSON.stringify(draft) !== JSON.stringify(baseline);
	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });

	function validate() {
		if (draft.title.trim().length < 3) return "Judul minimal 3 karakter.";
		if (!wibLocalInputToIso(draft.startsAtLocal))
			return "Tanggal dan waktu mulai kegiatan wajib diisi.";
		if (!draft.description.trim()) return "Deskripsi kegiatan wajib diisi.";
		return null;
	}

	const saveMutation = useMutation({
		mutationFn: async () => {
			const problem = validate();
			if (problem) {
				toast.error(problem);
				setTab("write");
				return null;
			}
			const data = buildPayload();
			if (!data || (contentId && !currentTarget)) return null;
			const saved = await persistEditorDraft({
				target: currentTarget,
				dirty,
				payload: data,
				create: (input) => trpcClient.cms.createActivity.mutate(input),
				update: (input) => trpcClient.cms.updateActivity.mutate(input),
				onTargetChange: (next) => {
					if (!contentId) setCreatedTarget(next);
					loadedVersion.current = next.version;
				},
				onBaselineSynced: () => setBaseline(draft),
			});
			return saved;
		},
		onSuccess: async (saved) => {
			if (!saved) return;
			toast.success(
				contentId ? "Perubahan kegiatan disimpan." : "Draft kegiatan disimpan.",
			);
			await invalidate();
			if (!contentId) router.replace(`/cms/events/${saved.id}` as Route);
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const publishMutation = useMutation({
		mutationFn: async () => {
			const problem = validate();
			if (problem) {
				toast.error(problem);
				setTab("write");
				return null;
			}
			const data = buildPayload();
			if (!data || (contentId && !currentTarget)) return null;
			const { target } = await publishEditorDraft({
				target: currentTarget,
				dirty,
				payload: data,
				create: (input) => trpcClient.cms.createActivity.mutate(input),
				update: (input) => trpcClient.cms.updateActivity.mutate(input),
				publish: (input) => trpcClient.cms.publishActivity.mutate(input),
				onTargetChange: (next) => {
					if (!contentId) setCreatedTarget(next);
					loadedVersion.current = next.version;
				},
				onBaselineSynced: () => setBaseline(draft),
			});
			return target.id;
		},
		onSuccess: async (id) => {
			if (!id) return;
			toast.success("Kegiatan diterbitkan ke website.");
			await invalidate();
			if (!contentId) router.replace(`/cms/events/${id}` as Route);
		},
		onError: async (error) => {
			if (error instanceof PublishAfterCreateError) {
				await invalidate();
				toast.error(
					`Draft kegiatan tersimpan, tetapi gagal diterbitkan: ${cmsErrorMessage(error.causeError)}`,
				);
				return;
			}
			toast.error(cmsErrorMessage(error));
		},
	});

	const unpublishMutation = useMutation({
		mutationFn: async () => {
			if (!currentTarget) return null;
			return trpcClient.cms.unpublishActivity.mutate({
				contentId: currentTarget.id,
				expectedVersion: currentTarget.version,
			});
		},
		onSuccess: async (res) => {
			if (!res) return;
			toast.success("Kegiatan ditarik dari website.");
			await invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	async function handleFiles(files: FileList | null) {
		if (!files?.length) return;
		const room = CMS_MAX_IMAGES - draft.media.length;
		for (const file of [...files].slice(0, Math.max(0, room))) {
			setUploading((n) => n + 1);
			try {
				const uploaded = await uploadActivityImage(file);
				setDraft((prev) => ({
					...prev,
					media: [
						...prev.media,
						{
							mediaId: uploaded.mediaId,
							altText: "",
							previewUrl: uploaded.previewUrl,
						},
					],
				}));
			} catch (error) {
				toast.error(cmsErrorMessage(error));
			} finally {
				setUploading((n) => n - 1);
			}
		}
		if (fileInput.current) fileInput.current.value = "";
	}

	async function handleVideoFiles(files: FileList | null) {
		if (!files?.length) return;
		const room = MAX_ACTIVITY_VIDEOS - draft.videos.length;
		for (const file of [...files].slice(0, Math.max(0, room))) {
			setUploading((n) => n + 1);
			try {
				const uploaded = await uploadActivityVideo(file);
				setDraft((prev) => ({
					...prev,
					videos: [
						...prev.videos,
						{
							sourceKind: "UPLOADED_VIDEO",
							mediaId: uploaded.mediaId,
							title: file.name.replace(/\.mp4$/i, ""),
							caption: "",
						},
					],
				}));
				toast.success("Video MP4 terverifikasi dan siap dilampirkan.");
			} catch (error) {
				toast.error(cmsErrorMessage(error));
			} finally {
				setUploading((n) => n - 1);
			}
		}
		if (videoInput.current) videoInput.current.value = "";
	}

	function addYouTubeVideo() {
		const url = youtubeInput.trim();
		if (!url) return;
		if (draft.videos.length >= MAX_ACTIVITY_VIDEOS) {
			toast.warning(`Maksimal ${MAX_ACTIVITY_VIDEOS} video per kegiatan.`);
			return;
		}
		setDraft((prev) => ({
			...prev,
			videos: [
				...prev.videos,
				{
					sourceKind: "YOUTUBE_VIDEO",
					youtubeUrl: url,
					title: "",
					caption: "",
				},
			],
		}));
		setYoutubeInput("");
	}

	function moveVideo(index: number, target: number) {
		setDraft((prev) => {
			const next = [...prev.videos];
			const [moved] = next.splice(index, 1);
			if (!moved) return prev;
			next.splice(target, 0, moved);
			return { ...prev, videos: next };
		});
	}

	function moveImage(index: number, target: number) {
		setDraft((prev) => {
			const next = [...prev.media];
			const [moved] = next.splice(index, 1);
			if (!moved) return prev;
			next.splice(target, 0, moved);
			return { ...prev, media: next };
		});
	}

	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending ||
		uploading > 0;
	const paragraphs = useMemo(
		() => toParagraphs(draft.description),
		[draft.description],
	);

	return (
		<Page
			title={contentId ? "Edit Kegiatan" : "Kegiatan Baru"}
			subtitle="Konten editorial kegiatan untuk landing page (foto & teks; video menyusul P07)"
		>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<Link
					href={"/cms/events" as Route}
					className="inline-flex items-center gap-1.5 text-body text-link underline"
				>
					<ArrowLeft className="h-4 w-4" aria-hidden="true" />
					Kembali ke daftar kegiatan
				</Link>
				<div className="flex flex-wrap items-center gap-2">
					{detail && <StatusPill status={detail.status} />}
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
							disabled={busy}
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
				value={tab}
				onValueChange={(value) => setTab(value as "write" | "preview")}
			>
				<TabsList className="mb-4">
					<TabsTrigger value="write">Editor</TabsTrigger>
					<TabsTrigger value="preview">Pratinjau</TabsTrigger>
				</TabsList>
			</Tabs>

			{tab === "preview" ? (
				<Card>
					<CardContent className="space-y-4 pt-6">
						<p className="text-caption text-muted-foreground">
							Mulai:{" "}
							{formatWib(wibLocalInputToIso(draft.startsAtLocal) ?? undefined)}
						</p>
						<h2 className="font-semibold text-title">
							{draft.title.trim() || "(Tanpa judul)"}
						</h2>
						{draft.summary.trim() && (
							<p className="text-body text-text-secondary">{draft.summary}</p>
						)}
						<div className="space-y-3">
							{paragraphs.map((p, i) => (
								<p key={`${i}-${p.slice(0, 12)}`} className="text-body">
									{p}
								</p>
							))}
						</div>
					</CardContent>
				</Card>
			) : (
				<div className="space-y-4">
					<div className="space-y-1.5">
						<Label htmlFor="act-title">Judul kegiatan</Label>
						<Input
							id="act-title"
							maxLength={200}
							value={draft.title}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, title: e.target.value }))
							}
						/>
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="act-starts">Tanggal & waktu mulai (WIB)</Label>
						<Input
							id="act-starts"
							type="datetime-local"
							value={draft.startsAtLocal}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, startsAtLocal: e.target.value }))
							}
						/>
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="act-summary">Ringkasan (opsional)</Label>
						<Textarea
							id="act-summary"
							rows={2}
							maxLength={400}
							value={draft.summary}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, summary: e.target.value }))
							}
						/>
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="act-desc">Deskripsi kegiatan (plain text)</Label>
						<Textarea
							id="act-desc"
							rows={10}
							maxLength={50_000}
							value={draft.description}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, description: e.target.value }))
							}
						/>
					</div>

					<fieldset className="space-y-3">
						<legend className="text-label">
							Foto kegiatan ({draft.media.length}/{CMS_MAX_IMAGES}, foto pertama
							menjadi cover)
						</legend>
						{draft.media.length > 0 && (
							<ul className="grid gap-3 sm:grid-cols-2">
								{draft.media.map((item, index) => (
									<li
										key={item.mediaId}
										className="space-y-2 rounded-xl border border-border bg-surface p-2.5"
									>
										<div className="relative aspect-video overflow-hidden rounded-lg bg-surface-subtle">
											{item.previewUrl ? (
												// biome-ignore lint/performance/noImgElement: private signed preview
												<img
													src={item.previewUrl}
													alt={item.altText || `Foto ${index + 1}`}
													className="h-full w-full object-cover"
												/>
											) : (
												<div className="flex h-full items-center justify-center text-caption text-muted-foreground">
													Tanpa pratinjau
												</div>
											)}
											{index === 0 && (
												<span className="absolute top-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-caption text-white">
													Cover
												</span>
											)}
										</div>
										<Input
											placeholder="Teks alternatif gambar"
											maxLength={200}
											value={item.altText}
											onChange={(e) =>
												setDraft((prev) => ({
													...prev,
													media: prev.media.map((m) =>
														m.mediaId === item.mediaId
															? { ...m, altText: e.target.value }
															: m,
													),
												}))
											}
										/>
										<div className="flex justify-end gap-1">
											{index > 0 && (
												<IconAction
													label="Jadikan cover"
													tooltip="Jadikan cover"
													icon={<Star size={15} aria-hidden="true" />}
													onClick={() => moveImage(index, 0)}
												/>
											)}
											<IconAction
												label="Geser ke atas"
												tooltip="Geser ke atas"
												disabled={index === 0}
												icon={<ArrowUp size={15} aria-hidden="true" />}
												onClick={() => moveImage(index, index - 1)}
											/>
											<IconAction
												label="Geser ke bawah"
												tooltip="Geser ke bawah"
												disabled={index === draft.media.length - 1}
												icon={<ArrowDown size={15} aria-hidden="true" />}
												onClick={() => moveImage(index, index + 1)}
											/>
											<IconAction
												label="Lepas foto"
												tooltip="Lepas foto"
												tone="danger"
												icon={<Trash2 size={15} aria-hidden="true" />}
												onClick={() =>
													setDraft((prev) => ({
														...prev,
														media: prev.media.filter(
															(m) => m.mediaId !== item.mediaId,
														),
													}))
												}
											/>
										</div>
									</li>
								))}
							</ul>
						)}
						<input
							ref={fileInput}
							type="file"
							accept="image/jpeg,image/png,image/webp"
							multiple
							className="sr-only"
							onChange={(e) => void handleFiles(e.target.files)}
						/>
						<div className="flex flex-wrap gap-2">
							<Button
								type="button"
								variant="outline"
								leftIcon={<ImagePlus size={16} aria-hidden="true" />}
								loading={uploading > 0}
								disabled={busy || draft.media.length >= CMS_MAX_IMAGES}
								onClick={() => fileInput.current?.click()}
							>
								{uploading > 0 ? "Mengunggah…" : "Unggah foto"}
							</Button>
							<Button
								type="button"
								variant="outline"
								leftIcon={<Images size={16} aria-hidden="true" />}
								disabled={busy || draft.media.length >= CMS_MAX_IMAGES}
								onClick={() => setPickerOpen(true)}
							>
								Pilih dari Media CMS
							</Button>
						</div>
					</fieldset>

					<fieldset className="space-y-3">
						<legend className="text-label">
							Video kegiatan ({draft.videos.length}/{MAX_ACTIVITY_VIDEOS} —
							YouTube atau MP4 maks 100 MB / 5 menit)
						</legend>
						{draft.videos.length > 0 && (
							<ul className="space-y-3">
								{draft.videos.map((video, index) => (
									<li
										key={
											video.sourceKind === "UPLOADED_VIDEO"
												? video.mediaId
												: `${video.youtubeUrl}-${index}`
										}
										className="space-y-2 rounded-xl border border-border bg-surface p-3"
									>
										<div className="flex items-center justify-between gap-2">
											<span className="inline-flex items-center gap-1.5 font-medium text-caption text-foreground">
												{video.sourceKind === "YOUTUBE_VIDEO" ? (
													<>
														<Play size={15} aria-hidden="true" />
														YouTube: {video.youtubeUrl}
													</>
												) : (
													<>
														<Video size={15} aria-hidden="true" />
														Video MP4 terunggah ({video.mediaId.slice(0, 8)}…)
													</>
												)}
											</span>
											<div className="flex gap-1">
												<IconAction
													label="Geser video ke atas"
													tooltip="Geser ke atas"
													disabled={index === 0}
													icon={<ArrowUp size={15} aria-hidden="true" />}
													onClick={() => moveVideo(index, index - 1)}
												/>
												<IconAction
													label="Geser video ke bawah"
													tooltip="Geser ke bawah"
													disabled={index === draft.videos.length - 1}
													icon={<ArrowDown size={15} aria-hidden="true" />}
													onClick={() => moveVideo(index, index + 1)}
												/>
												<IconAction
													label="Hapus video"
													tooltip="Hapus video"
													tone="danger"
													icon={<Trash2 size={15} aria-hidden="true" />}
													onClick={() =>
														setDraft((prev) => ({
															...prev,
															videos: prev.videos.filter((_, i) => i !== index),
														}))
													}
												/>
											</div>
										</div>
										<div className="grid gap-2 sm:grid-cols-2">
											<Input
												placeholder="Judul video (opsional)"
												maxLength={140}
												value={video.title}
												onChange={(e) =>
													setDraft((prev) => ({
														...prev,
														videos: prev.videos.map((v, i) =>
															i === index ? { ...v, title: e.target.value } : v,
														),
													}))
												}
											/>
											<Input
												placeholder="Keterangan / caption (opsional)"
												maxLength={300}
												value={video.caption}
												onChange={(e) =>
													setDraft((prev) => ({
														...prev,
														videos: prev.videos.map((v, i) =>
															i === index
																? { ...v, caption: e.target.value }
																: v,
														),
													}))
												}
											/>
										</div>
									</li>
								))}
							</ul>
						)}
						<div className="flex flex-wrap items-center gap-2">
							<Input
								aria-label="Tautan YouTube"
								placeholder="https://youtu.be/... atau https://www.youtube.com/watch?v=..."
								className="max-w-md"
								value={youtubeInput}
								disabled={busy || draft.videos.length >= MAX_ACTIVITY_VIDEOS}
								onChange={(e) => setYoutubeInput(e.target.value)}
							/>
							<Button
								type="button"
								variant="outline"
								leftIcon={<Play size={16} aria-hidden="true" />}
								disabled={
									busy ||
									!youtubeInput.trim() ||
									draft.videos.length >= MAX_ACTIVITY_VIDEOS
								}
								onClick={addYouTubeVideo}
							>
								Tambah YouTube
							</Button>
							<input
								ref={videoInput}
								type="file"
								accept="video/mp4"
								className="sr-only"
								onChange={(e) => void handleVideoFiles(e.target.files)}
							/>
							<Button
								type="button"
								variant="outline"
								leftIcon={<Video size={16} aria-hidden="true" />}
								loading={uploading > 0}
								disabled={busy || draft.videos.length >= MAX_ACTIVITY_VIDEOS}
								onClick={() => videoInput.current?.click()}
							>
								Unggah MP4
							</Button>
						</div>
					</fieldset>
				</div>
			)}

			<CmsMediaPickerSheet
				open={pickerOpen}
				onOpenChange={setPickerOpen}
				selectedIds={new Set(draft.media.map((m) => m.mediaId))}
				onSelect={(selected) =>
					setDraft((prev) => {
						if (
							prev.media.length >= CMS_MAX_IMAGES ||
							prev.media.some((m) => m.mediaId === selected.mediaId)
						)
							return prev;
						return {
							...prev,
							media: [
								...prev.media,
								{
									mediaId: selected.mediaId,
									altText: "",
									previewUrl: selected.previewUrl,
								},
							],
						};
					})
				}
			/>
		</Page>
	);
}
