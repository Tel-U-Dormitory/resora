"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowUp,
	Calendar,
	Images,
	Play,
	Plus,
	Trash2,
	Video,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChipTabs } from "@/components/native/chip-tabs";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { Fab, Page, RefreshButton } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc, trpcClient } from "@/utils/trpc";
import { useDebouncedValue } from "@/utils/use-debounced-value";
import { CmsMediaPickerSheet } from "./cms-media-picker";
import {
	type CmsEditorImage,
	CmsImageField,
	CmsNav,
	CmsPublishBar,
	EditorCard,
	FieldHint,
	SearchField,
	StatusPill,
} from "./cms-shared";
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
import { uploadCmsImage, uploadCmsVideo } from "./cms-upload";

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
	media: CmsEditorImage[];
	videos: ActivityVideoDraft[];
};

const MAX_ACTIVITY_VIDEOS = 3;
const ACTIVITY_PAGE_SIZE = 20;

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

const STATUS_TABS = [
	{ value: "" as const, label: "Semua" },
	...CMS_STATUSES.map((code) => ({ value: code, label: statusLabel(code) })),
] as const;

export function CmsActivityList() {
	const queryClient = useQueryClient();
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState<CmsStatus | "">("");
	const [page, setPage] = useState(0);
	const query = useDebouncedValue(search.trim());

	const listQuery = useQuery({
		...trpc.cms.activities.queryOptions({
			query: query.length ? query : undefined,
			status: status || undefined,
			limit: ACTIVITY_PAGE_SIZE,
			offset: page * ACTIVITY_PAGE_SIZE,
		}),
		meta: { errorHandledLocally: true },
	});

	const items = listQuery.data?.items ?? [];
	const total = listQuery.data?.total ?? 0;
	const totalPages = Math.max(1, Math.ceil(total / ACTIVITY_PAGE_SIZE));
	const hasFilters = Boolean(search || status);

	return (
		<Page
			title="Kegiatan"
			subtitle="Agenda dan dokumentasi kegiatan yang tampil di website asrama"
			toolbar={<CmsNav />}
			actions={
				<RefreshButton
					label="Refresh daftar kegiatan"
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
			<div className="flex flex-col gap-3">
				<SearchField
					label="Cari kegiatan"
					placeholder="Cari judul kegiatan…"
					value={search}
					onChange={(value) => {
						setSearch(value);
						setPage(0);
					}}
				/>
				<ChipTabs
					label="Status kegiatan"
					value={status}
					options={STATUS_TABS}
					onValueChange={(value) => {
						setStatus(value);
						setPage(0);
					}}
				/>
			</div>

			{listQuery.isPending ? (
				<ListSkeleton rows={5} label="Memuat kegiatan…" />
			) : listQuery.isError ? (
				<ListMessage
					alert
					title="Kegiatan belum bisa dimuat"
					description={cmsErrorMessage(listQuery.error)}
					action={
						<Button variant="outline" onClick={() => void listQuery.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : items.length === 0 ? (
				<ListMessage
					icon={<Calendar />}
					title={
						hasFilters ? "Tidak ada kegiatan yang cocok" : "Belum ada kegiatan"
					}
					description={
						hasFilters
							? "Ubah kata kunci atau status untuk melihat kegiatan lain."
							: "Tambahkan kegiatan pertama untuk ditampilkan di website."
					}
					action={
						hasFilters ? (
							<Button
								variant="tonal"
								size="sm"
								onClick={() => {
									setSearch("");
									setStatus("");
									setPage(0);
								}}
							>
								Hapus filter
							</Button>
						) : undefined
					}
				/>
			) : (
				<section aria-labelledby="cms-activity-label" className="space-y-2">
					<SectionLabel id="cms-activity-label">{total} kegiatan</SectionLabel>
					<ListGroup label="Daftar kegiatan">
						{items.map((item) => (
							<ListRow
								key={item.id}
								href={`/cms/events/${item.id}` as Route}
								leading={<Calendar />}
								tone="primary"
								overline={`Mulai ${formatWib(item.startsAt)}`}
								title={item.title}
								supporting={item.summary ?? "Tanpa ringkasan"}
								trailing={<StatusPill status={item.status} />}
								chevron
							/>
						))}
					</ListGroup>
				</section>
			)}

			{totalPages > 1 && (
				<nav
					aria-label="Halaman daftar kegiatan"
					className="flex items-center justify-between gap-3 text-body"
				>
					<span className="text-muted-foreground tabular-nums">
						Halaman {page + 1} dari {totalPages}
					</span>
					<div className="flex gap-2">
						<Button
							variant="outline"
							size="sm"
							disabled={page === 0}
							onClick={() => setPage((value) => value - 1)}
						>
							Sebelumnya
						</Button>
						<Button
							variant="outline"
							size="sm"
							disabled={page + 1 >= totalPages}
							onClick={() => setPage((value) => value + 1)}
						>
							Berikutnya
						</Button>
					</div>
				</nav>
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
	const [attempted, setAttempted] = useState(false);
	const [videoPickerOpen, setVideoPickerOpen] = useState(false);
	const [uploading, setUploading] = useState(0);
	const [uploadPercent, setUploadPercent] = useState(0);
	const [youtubeInput, setYoutubeInput] = useState("");
	const videoInput = useRef<HTMLInputElement>(null);
	const loadedVersion = useRef<number | null>(null);

	const detailQuery = useQuery({
		...trpc.cms.activityDetail.queryOptions({ contentId: contentId ?? "" }),
		enabled: Boolean(contentId),
		meta: { errorHandledLocally: true },
	});
	const detail = detailQuery.data;

	// Apply the server's answer at once (new version/status), so the buttons are
	// usable right away; the background refetch only fills in names and history.
	function patchDetail(patch: {
		version: number;
		status?: "DRAFT" | "PUBLISHED" | "UNPUBLISHED";
	}) {
		if (!contentId) return;
		loadedVersion.current = patch.version;
		queryClient.setQueryData(
			trpc.cms.activityDetail.queryKey({ contentId }),
			(old) => (old ? { ...old, ...patch } : old),
		);
	}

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

	// Shows the inline errors and moves focus to the first field to fix.
	function reportProblem(problem: string) {
		toast.error(problem);
		setTab("write");
		setAttempted(true);
		const field =
			draft.title.trim().length < 3
				? "act-title"
				: draft.description.trim()
					? null
					: "act-desc";
		if (field)
			requestAnimationFrame(() => document.getElementById(field)?.focus());
	}

	const saveMutation = useMutation({
		mutationFn: async () => {
			const problem = validate();
			if (problem) {
				reportProblem(problem);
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
					patchDetail({ version: next.version });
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
			patchDetail({ version: saved.version });
			void invalidate();
			if (!contentId) router.replace(`/cms/events/${saved.id}` as Route);
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const publishMutation = useMutation({
		mutationFn: async () => {
			const problem = validate();
			if (problem) {
				reportProblem(problem);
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
					patchDetail({ version: next.version });
				},
				onBaselineSynced: () => setBaseline(draft),
			});
			return target;
		},
		onSuccess: (target) => {
			if (!target) return;
			toast.success("Kegiatan diterbitkan ke website.");
			patchDetail({ version: target.version, status: "PUBLISHED" });
			void invalidate();
			if (!contentId) router.replace(`/cms/events/${target.id}` as Route);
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
			patchDetail({ version: res.version, status: "UNPUBLISHED" });
			void invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const deleteMutation = useMutation({
		mutationFn: async (confirmation: string | undefined) => {
			if (!currentTarget) return null;
			return trpcClient.cms.deleteContent.mutate({
				contentId: currentTarget.id,
				expectedVersion: currentTarget.version,
				confirmation,
			});
		},
		onSuccess: async (res) => {
			if (!res) return;
			toast.success("Kegiatan dihapus.");
			router.replace("/cms/events" as Route);
			void invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	async function handleFiles(files: FileList | null) {
		if (!files?.length) return;
		const room = CMS_MAX_IMAGES - draft.media.length;
		for (const file of [...files].slice(0, Math.max(0, room))) {
			setUploading((n) => n + 1);
			try {
				const uploaded = await uploadCmsImage(
					file,
					"Gambar kegiatan",
					(_stage, percent) => setUploadPercent(percent),
				);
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
	}

	async function handleVideoFiles(files: FileList | null) {
		if (!files?.length) return;
		const room = MAX_ACTIVITY_VIDEOS - draft.videos.length;
		for (const file of [...files].slice(0, Math.max(0, room))) {
			setUploading((n) => n + 1);
			try {
				const uploaded = await uploadCmsVideo(file, (_stage, percent) =>
					setUploadPercent(percent),
				);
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

	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending ||
		deleteMutation.isPending ||
		uploading > 0;
	const paragraphs = useMemo(
		() => toParagraphs(draft.description),
		[draft.description],
	);

	const pageTitle = contentId ? "Edit kegiatan" : "Kegiatan baru";
	if (contentId && detailQuery.isPending)
		return (
			<Page title={pageTitle} back={"/cms/events" as Route}>
				<ListSkeleton rows={4} label="Memuat kegiatan…" />
			</Page>
		);
	if (contentId && detailQuery.isError)
		return (
			<Page title={pageTitle} back={"/cms/events" as Route}>
				<ListMessage
					alert
					title="Kegiatan belum bisa dimuat"
					description={cmsErrorMessage(detailQuery.error)}
					action={
						<Button
							variant="outline"
							onClick={() => void detailQuery.refetch()}
						>
							Coba lagi
						</Button>
					}
				/>
			</Page>
		);

	const status = detail?.status ?? "DRAFT";
	const titleError =
		attempted && draft.title.trim().length < 3
			? "Judul minimal 3 karakter."
			: null;
	const startsError =
		attempted && !wibLocalInputToIso(draft.startsAtLocal)
			? "Tanggal dan waktu mulai wajib diisi."
			: null;
	const descriptionError =
		attempted && !draft.description.trim()
			? "Deskripsi kegiatan wajib diisi."
			: null;

	return (
		<Page title={pageTitle} back={"/cms/events" as Route} task>
			<Tabs
				value={tab}
				onValueChange={(value) => setTab(value as "write" | "preview")}
			>
				<TabsList aria-label="Mode editor kegiatan">
					<TabsTrigger value="write">Tulis</TabsTrigger>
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
						{draft.media[0]?.previewUrl && (
							// biome-ignore lint/performance/noImgElement: private signed preview
							<img
								loading="lazy"
								decoding="async"
								src={draft.media[0].previewUrl}
								alt={draft.media[0].altText}
								className="w-full max-w-2xl rounded-xl object-cover"
							/>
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
					<EditorCard title="Informasi kegiatan">
						<div className="space-y-1.5">
							<Label htmlFor="act-title">Judul kegiatan</Label>
							<Input
								id="act-title"
								maxLength={200}
								aria-invalid={titleError ? true : undefined}
								value={draft.title}
								onChange={(e) =>
									setDraft((prev) => ({ ...prev, title: e.target.value }))
								}
							/>
							<FieldHint
								error={titleError}
								length={draft.title.length}
								max={200}
							/>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="act-starts">Tanggal & waktu mulai (WIB)</Label>
							<Input
								id="act-starts"
								type="datetime-local"
								value={draft.startsAtLocal}
								onChange={(e) =>
									setDraft((prev) => ({
										...prev,
										startsAtLocal: e.target.value,
									}))
								}
							/>
							{startsError && <FieldHint error={startsError} />}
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
							<FieldHint length={draft.summary.length} max={400}>
								Tampil di daftar kegiatan website.
							</FieldHint>
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="act-desc">Deskripsi kegiatan</Label>
							<Textarea
								id="act-desc"
								rows={10}
								maxLength={50_000}
								aria-invalid={descriptionError ? true : undefined}
								value={draft.description}
								onChange={(e) =>
									setDraft((prev) => ({ ...prev, description: e.target.value }))
								}
							/>
							<FieldHint error={descriptionError}>
								Pisahkan paragraf dengan satu baris kosong.
							</FieldHint>
						</div>
					</EditorCard>

					<CmsImageField
						images={draft.media}
						onChange={(update) =>
							setDraft((prev) => ({ ...prev, media: update(prev.media) }))
						}
						onFiles={handleFiles}
						uploading={uploading > 0}
						uploadPercent={uploadPercent}
						busy={busy}
					/>

					<EditorCard
						title={`Video (${draft.videos.length}/${MAX_ACTIVITY_VIDEOS})`}
						description="Tautan YouTube, atau berkas MP4 maksimal 100 MB dan 5 menit."
					>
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
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										addYouTubeVideo();
									}
								}}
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
								{uploading > 0 ? `Mengunggah… ${uploadPercent}%` : "Unggah MP4"}
							</Button>
							<Button
								type="button"
								variant="outline"
								leftIcon={<Images size={16} aria-hidden="true" />}
								disabled={busy || draft.videos.length >= MAX_ACTIVITY_VIDEOS}
								onClick={() => setVideoPickerOpen(true)}
							>
								Pilih dari Media CMS
							</Button>
						</div>
					</EditorCard>
				</div>
			)}

			<CmsMediaPickerSheet
				kind="VIDEO"
				open={videoPickerOpen}
				onOpenChange={setVideoPickerOpen}
				selectedIds={
					new Set(
						draft.videos.flatMap((v) =>
							v.sourceKind === "UPLOADED_VIDEO" ? [v.mediaId] : [],
						),
					)
				}
				onSelect={(selected) =>
					setDraft((prev) =>
						prev.videos.length >= MAX_ACTIVITY_VIDEOS
							? prev
							: {
									...prev,
									videos: [
										...prev.videos,
										{
											sourceKind: "UPLOADED_VIDEO",
											mediaId: selected.mediaId,
											title: "",
											caption: "",
										},
									],
								},
					)
				}
			/>
			<CmsPublishBar
				status={status}
				dirty={dirty}
				busy={busy}
				subject="kegiatan"
				saveLabel={contentId ? "Simpan perubahan" : "Simpan draft"}
				saveDisabled={Boolean(contentId) && !dirty}
				saving={saveMutation.isPending}
				onSave={() => saveMutation.mutate()}
				publishing={publishMutation.isPending}
				onPublish={() => publishMutation.mutate()}
				unpublishing={unpublishMutation.isPending}
				onUnpublish={() => unpublishMutation.mutateAsync()}
				deleting={deleteMutation.isPending}
				onDelete={
					contentId
						? (confirmation) => deleteMutation.mutateAsync(confirmation)
						: undefined
				}
			/>
		</Page>
	);
}
