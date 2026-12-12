"use client";

import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowDown,
	ArrowLeft,
	ArrowUp,
	EyeOff,
	ImagePlus,
	Images,
	Send,
	Star,
	Trash2,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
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
import { StatusPill } from "./cms-list";
import { CmsMediaPickerSheet } from "./cms-media-picker";
import {
	auditActionLabel,
	CMS_CATEGORIES,
	CMS_CATEGORY_LABELS,
	CMS_MAX_IMAGES,
	type CmsCategory,
	type CmsSection,
	cmsErrorMessage,
	contentTypeLabel,
	type EditorDraftTarget,
	formatWib,
	PublishAfterCreateError,
	persistEditorDraft,
	publishEditorDraft,
	toParagraphs,
} from "./cms-ui";

type EditorImage = {
	mediaId: string;
	altText: string;
	previewUrl: string | null;
};

type Draft = {
	section: CmsSection;
	category: CmsCategory | null;
	title: string;
	summary: string;
	body: string;
	media: EditorImage[];
};

const emptyDraft: Draft = {
	section: "ARTIKEL",
	category: "BERITA",
	title: "",
	summary: "",
	body: "",
	media: [],
};

function payload(draft: Draft) {
	return {
		section: draft.section,
		category: draft.section === "PRESTASI" ? null : draft.category,
		title: draft.title.trim(),
		summary: draft.summary.trim() || null,
		body: draft.body.trim(),
		media: draft.media.map((item) => ({
			mediaId: item.mediaId,
			altText: item.altText.trim(),
		})),
	};
}

function sameDraft(a: Draft, b: Draft) {
	return JSON.stringify(payload(a)) === JSON.stringify(payload(b));
}

function validate(draft: Draft) {
	if (draft.title.trim().length < 3) return "Judul minimal 3 karakter.";
	if (!draft.body.trim()) return "Isi konten wajib diisi.";
	if (draft.section === "ARTIKEL" && !draft.category)
		return "Pilih kategori artikel.";
	return null;
}

async function uploadImage(file: File) {
	const blob = await prepareImageForUpload(file, "Gambar");
	const intent = await trpcClient.cms.createUploadIntent.mutate({
		contentType: "image/jpeg",
	});
	if (!(await putToPresignedUrl(intent.upload, blob)))
		throw new ImageUploadError(
			"Gambar gagal diunggah. Periksa koneksi lalu coba lagi.",
		);
	return trpcClient.cms.completeUpload.mutate({
		uploadIntentId: intent.uploadIntentId,
	});
}

export function CmsEditor({ contentId }: { contentId?: string }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [tab, setTab] = useState<"write" | "preview">("write");
	const [draft, setDraft] = useState<Draft>(emptyDraft);
	const [baseline, setBaseline] = useState<Draft>(emptyDraft);
	const [uploading, setUploading] = useState(0);
	const [confirmUnpublish, setConfirmUnpublish] = useState(false);
	const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
	const [createdTarget, setCreatedTarget] = useState<EditorDraftTarget | null>(
		null,
	);
	const fileInput = useRef<HTMLInputElement>(null);
	const loadedVersion = useRef<number | null>(null);

	const activeContentId = contentId ?? createdTarget?.id;

	const detailQuery = useQuery({
		...trpc.cms.detail.queryOptions({ contentId: contentId ?? "" }),
		enabled: Boolean(contentId),
		meta: { errorHandledLocally: true },
	});
	const detail = detailQuery.data;

	const currentTarget: EditorDraftTarget | null = contentId
		? detail
			? { id: contentId, version: detail.version }
			: null
		: createdTarget;

	// Reset the form only when a new server version arrives, never over local edits.
	useEffect(() => {
		if (!detail || loadedVersion.current === detail.version) return;
		loadedVersion.current = detail.version;
		const next: Draft = {
			section: detail.section,
			category: detail.category,
			title: detail.title,
			summary: detail.summary ?? "",
			body: detail.body,
			media: detail.media.map((item) => ({
				mediaId: item.mediaId,
				altText: item.altText,
				previewUrl: item.previewUrl,
			})),
		};
		setDraft(next);
		setBaseline(next);
	}, [detail]);

	const dirty = !sameDraft(draft, baseline);
	useEffect(() => {
		if (!dirty) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);

	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: trpc.cms.pathKey() });

	function reportMediaSync(result: {
		mediaSync: {
			pendingPublish: number;
			pendingWithdrawal: number;
			failed?: boolean;
		} | null;
	}) {
		const sync = result.mediaSync;
		if (sync && (sync.failed || sync.pendingPublish || sync.pendingWithdrawal))
			toast.warning(
				"Status tersimpan, tetapi sebagian gambar belum sinkron ke website. Gunakan Sinkronkan ulang di daftar konten.",
			);
	}

	async function save(): Promise<EditorDraftTarget | null> {
		const problem = validate(draft);
		if (problem) {
			toast.error(problem);
			setTab("write");
			return null;
		}
		if (contentId && !currentTarget) return null;
		const saved = await persistEditorDraft({
			target: currentTarget,
			dirty,
			payload: payload(draft),
			create: (data) => trpcClient.cms.create.mutate(data),
			update: (data) => trpcClient.cms.update.mutate(data),
			onTargetChange: (next) => {
				if (!contentId) setCreatedTarget(next);
				loadedVersion.current = next.version;
			},
			onBaselineSynced: () => setBaseline(draft),
		});
		if (saved.updateResult) reportMediaSync(saved.updateResult);
		return { id: saved.id, version: saved.version };
	}

	const saveMutation = useMutation({
		mutationFn: save,
		onSuccess: async (saved) => {
			if (!saved) return;
			toast.success(
				activeContentId ? "Perubahan disimpan." : "Draft disimpan.",
			);
			await invalidate();
			if (!contentId) router.replace(`/cms/${saved.id}`);
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const publishMutation = useMutation({
		mutationFn: async () => {
			const problem = validate(draft);
			if (problem) {
				toast.error(problem);
				setTab("write");
				return null;
			}
			if (contentId && !currentTarget) return null;
			const { target, publishResult } = await publishEditorDraft({
				target: currentTarget,
				dirty,
				payload: payload(draft),
				create: (data) => trpcClient.cms.create.mutate(data),
				update: (data) => trpcClient.cms.update.mutate(data),
				publish: (data) => trpcClient.cms.publish.mutate(data),
				onTargetChange: (next) => {
					if (!contentId) setCreatedTarget(next);
					loadedVersion.current = next.version;
				},
				onBaselineSynced: () => setBaseline(draft),
				onUpdateResult: (updated) => reportMediaSync(updated),
			});
			reportMediaSync(publishResult);
			return target.id;
		},
		onSuccess: async (id) => {
			if (!id) return;
			toast.success("Konten diterbitkan ke website.");
			await invalidate();
			if (!contentId) router.replace(`/cms/${id}`);
		},
		onError: async (error) => {
			if (error instanceof PublishAfterCreateError) {
				await invalidate();
				toast.error(
					`Draft sudah tersimpan, tetapi gagal diterbitkan: ${cmsErrorMessage(error.causeError)} Coba terbitkan ulang tanpa membuat draft baru.`,
				);
				return;
			}
			toast.error(cmsErrorMessage(error));
		},
	});

	const unpublishMutation = useMutation({
		mutationFn: async () => {
			if (!contentId || !detail) return;
			const result = await trpcClient.cms.unpublish.mutate({
				contentId,
				expectedVersion: detail.version,
			});
			reportMediaSync(result);
		},
		onSuccess: async () => {
			setConfirmUnpublish(false);
			toast.success("Konten ditarik dari website.");
			await invalidate();
		},
		onError: (error) => {
			setConfirmUnpublish(false);
			toast.error(cmsErrorMessage(error));
		},
	});

	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending ||
		uploading > 0;

	async function handleFiles(files: FileList | null) {
		if (!files?.length) return;
		const room = CMS_MAX_IMAGES - draft.media.length;
		const selected = [...files].slice(0, Math.max(0, room));
		if (files.length > room)
			toast.warning(`Maksimal ${CMS_MAX_IMAGES} gambar per konten.`);
		for (const file of selected) {
			setUploading((value) => value + 1);
			try {
				const uploaded = await uploadImage(file);
				setDraft((current) => ({
					...current,
					media: [
						...current.media,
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
				setUploading((value) => value - 1);
			}
		}
		if (fileInput.current) fileInput.current.value = "";
	}

	function moveImage(index: number, target: number) {
		setDraft((current) => {
			const media = [...current.media];
			const [item] = media.splice(index, 1);
			if (!item) return current;
			media.splice(target, 0, item);
			return { ...current, media };
		});
	}

	const paragraphs = useMemo(() => toParagraphs(draft.body), [draft.body]);

	if (contentId && detailQuery.isPending)
		return (
			<section className="resora-page">
				<p role="status" className="text-body text-muted-foreground">
					Memuat konten…
				</p>
			</section>
		);
	if (contentId && detailQuery.isError)
		return (
			<section className="resora-page space-y-3">
				<p role="alert" className="text-body text-danger">
					{cmsErrorMessage(detailQuery.error)}
				</p>
				<Link href="/cms" className="text-body text-link underline">
					Kembali ke daftar konten
				</Link>
			</section>
		);

	const status = detail?.status ?? "DRAFT";
	const canPublish = status !== "PUBLISHED";

	return (
		<section className="resora-page space-y-5">
			<header className="space-y-3">
				<Link
					href="/cms"
					className="focus-ring inline-flex items-center gap-1.5 rounded-lg text-body text-muted-foreground hover:text-foreground"
				>
					<ArrowLeft size={16} aria-hidden="true" /> Daftar konten
				</Link>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="min-w-0 space-y-1">
						<div className="flex flex-wrap items-center gap-2">
							<h1 className="text-foreground text-title">
								{contentId ? "Edit konten" : "Tulis konten"}
							</h1>
							<StatusPill status={status} />
							{dirty && (
								<span className="font-normal text-caption text-muted-foreground">
									Perubahan belum disimpan
								</span>
							)}
						</div>
						<p className="font-normal text-caption text-muted-foreground">
							{status === "PUBLISHED"
								? "Konten ini tampil di website. Perubahan yang disimpan langsung terlihat publik."
								: "Draft dan pratinjau hanya terlihat oleh editor CMS."}
						</p>
					</div>
					<div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
						{status === "PUBLISHED" && (
							<Button
								variant="outline"
								leftIcon={<EyeOff size={16} aria-hidden="true" />}
								disabled={busy}
								onClick={() => setConfirmUnpublish(true)}
							>
								Tarik dari website
							</Button>
						)}
						<Button
							variant={canPublish ? "outline" : "primary"}
							loading={saveMutation.isPending}
							disabled={busy || (Boolean(contentId) && !dirty)}
							onClick={() => saveMutation.mutate()}
						>
							{contentId ? "Simpan perubahan" : "Simpan draft"}
						</Button>
						{canPublish && (
							<Button
								leftIcon={<Send size={16} aria-hidden="true" />}
								loading={publishMutation.isPending}
								disabled={busy}
								onClick={() => publishMutation.mutate()}
							>
								{dirty ? "Simpan & terbitkan" : "Terbitkan"}
							</Button>
						)}
					</div>
				</div>
			</header>

			<div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
				<div className="min-w-0 space-y-4">
					<Tabs
						value={tab}
						onValueChange={(next) => setTab(next as "write" | "preview")}
					>
						<TabsList aria-label="Mode editor konten">
							<TabsTrigger value="write">Tulis</TabsTrigger>
							<TabsTrigger value="preview">Pratinjau</TabsTrigger>
						</TabsList>
					</Tabs>

					{tab === "write" ? (
						<Card>
							<CardContent className="grid gap-4 p-4 sm:p-5">
								<div className="grid gap-4 sm:grid-cols-2">
									<div className="space-y-1.5">
										<Label htmlFor="cms-section">Bagian</Label>
										<Select
											id="cms-section"
											value={draft.section}
											onChange={(event) => {
												const section = event.target.value as CmsSection;
												setDraft((current) => ({
													...current,
													section,
													category:
														section === "PRESTASI"
															? null
															: (current.category ?? "BERITA"),
												}));
											}}
										>
											<option value="ARTIKEL">Artikel</option>
											<option value="PRESTASI">Prestasi mahasiswa</option>
										</Select>
									</div>
									{draft.section === "ARTIKEL" && (
										<div className="space-y-1.5">
											<Label htmlFor="cms-category">Kategori</Label>
											<Select
												id="cms-category"
												value={draft.category ?? ""}
												onChange={(event) =>
													setDraft((current) => ({
														...current,
														category: event.target.value as CmsCategory,
													}))
												}
											>
												{CMS_CATEGORIES.map((code) => (
													<option key={code} value={code}>
														{CMS_CATEGORY_LABELS[code]}
													</option>
												))}
											</Select>
										</div>
									)}
								</div>
								{draft.section === "PRESTASI" && (
									<p className="font-normal text-caption text-muted-foreground">
										Publikasi prestasi dikelola langsung di CMS. Jangan
										mengunggah berkas bukti internal atau data pribadi yang
										tidak untuk publik.
									</p>
								)}
								<div className="space-y-1.5">
									<Label htmlFor="cms-title">Judul</Label>
									<Input
										id="cms-title"
										value={draft.title}
										maxLength={200}
										required
										onChange={(event) =>
											setDraft((current) => ({
												...current,
												title: event.target.value,
											}))
										}
									/>
								</div>
								<div className="space-y-1.5">
									<Label htmlFor="cms-summary">
										Ringkasan{" "}
										<span className="font-normal text-muted-foreground">
											(opsional)
										</span>
									</Label>
									<Textarea
										id="cms-summary"
										rows={2}
										maxLength={400}
										value={draft.summary}
										className="min-h-16"
										onChange={(event) =>
											setDraft((current) => ({
												...current,
												summary: event.target.value,
											}))
										}
									/>
									<p className="font-normal text-caption text-muted-foreground">
										Tampil di kartu daftar dan saat tautan dibagikan.
									</p>
								</div>
								<div className="space-y-1.5">
									<Label htmlFor="cms-body">Isi</Label>
									<Textarea
										id="cms-body"
										rows={12}
										maxLength={50_000}
										value={draft.body}
										className="min-h-64 text-body"
										onChange={(event) =>
											setDraft((current) => ({
												...current,
												body: event.target.value,
											}))
										}
									/>
									<p className="font-normal text-caption text-muted-foreground">
										Pisahkan paragraf dengan satu baris kosong.
									</p>
								</div>

								<fieldset className="space-y-3">
									<legend className="text-label">
										Gambar{" "}
										<span className="font-normal text-muted-foreground">
											({draft.media.length}/{CMS_MAX_IMAGES}, gambar pertama
											menjadi sampul)
										</span>
									</legend>
									{draft.media.length > 0 && (
										<ul className="grid gap-3 sm:grid-cols-2">
											{draft.media.map((item, index) => (
												<li
													key={item.mediaId}
													className="space-y-2 rounded-xl border border-border bg-surface p-2.5"
												>
													<div className="relative overflow-hidden rounded-lg bg-surface-subtle">
														{item.previewUrl ? (
															// Short-lived signed private URL; not optimised or cached by Next.
															// biome-ignore lint/performance/noImgElement: private signed preview
															<img
																src={item.previewUrl}
																alt={item.altText || `Gambar ${index + 1}`}
																className="aspect-video w-full object-cover"
															/>
														) : (
															<div className="flex aspect-video items-center justify-center font-normal text-caption text-muted-foreground">
																Pratinjau tidak tersedia
															</div>
														)}
														{index === 0 && (
															<span className="absolute top-2 left-2 rounded-md bg-black/65 px-2 py-0.5 text-caption text-white">
																Sampul
															</span>
														)}
													</div>
													<Input
														aria-label={`Teks alternatif gambar ${index + 1}`}
														placeholder="Teks alternatif (deskripsi gambar)"
														maxLength={200}
														value={item.altText}
														onChange={(event) =>
															setDraft((current) => ({
																...current,
																media: current.media.map((media) =>
																	media.mediaId === item.mediaId
																		? { ...media, altText: event.target.value }
																		: media,
																),
															}))
														}
													/>
													<div className="flex justify-end gap-1">
														{index > 0 && (
															<IconAction
																label={`Jadikan gambar ${index + 1} sampul`}
																tooltip="Jadikan sampul"
																icon={<Star size={15} aria-hidden="true" />}
																onClick={() => moveImage(index, 0)}
															/>
														)}
														<IconAction
															label={`Geser gambar ${index + 1} ke atas`}
															tooltip="Geser ke atas"
															disabled={index === 0}
															icon={<ArrowUp size={15} aria-hidden="true" />}
															onClick={() => moveImage(index, index - 1)}
														/>
														<IconAction
															label={`Geser gambar ${index + 1} ke bawah`}
															tooltip="Geser ke bawah"
															disabled={index === draft.media.length - 1}
															icon={<ArrowDown size={15} aria-hidden="true" />}
															onClick={() => moveImage(index, index + 1)}
														/>
														<IconAction
															label={`Lepas gambar ${index + 1}`}
															tooltip="Lepas gambar"
															tone="danger"
															icon={<Trash2 size={15} aria-hidden="true" />}
															onClick={() =>
																setDraft((current) => ({
																	...current,
																	media: current.media.filter(
																		(media) => media.mediaId !== item.mediaId,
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
										id="cms-images"
										type="file"
										accept="image/jpeg,image/png,image/webp"
										multiple
										className="sr-only"
										onChange={(event) => void handleFiles(event.target.files)}
									/>
									<div className="flex flex-wrap gap-2">
										<Button
											variant="outline"
											leftIcon={<ImagePlus size={16} aria-hidden="true" />}
											loading={uploading > 0}
											disabled={busy || draft.media.length >= CMS_MAX_IMAGES}
											onClick={() => fileInput.current?.click()}
										>
											{uploading > 0 ? "Mengunggah gambar…" : "Tambah gambar"}
										</Button>
										<Button
											type="button"
											variant="outline"
											leftIcon={<Images size={16} aria-hidden="true" />}
											disabled={busy || draft.media.length >= CMS_MAX_IMAGES}
											onClick={() => setMediaPickerOpen(true)}
										>
											Pilih dari Media CMS
										</Button>
									</div>
									<CmsMediaPickerSheet
										open={mediaPickerOpen}
										onOpenChange={setMediaPickerOpen}
										selectedIds={new Set(draft.media.map((m) => m.mediaId))}
										onSelect={(selected) =>
											setDraft((current) => {
												if (
													current.media.length >= CMS_MAX_IMAGES ||
													current.media.some(
														(m) => m.mediaId === selected.mediaId,
													)
												)
													return current;
												return {
													...current,
													media: [
														...current.media,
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
									<p className="font-normal text-caption text-muted-foreground">
										JPG, PNG, atau WebP maksimal 10 MB. Gambar diperkecil
										otomatis dan hanya menjadi publik saat konten diterbitkan.
									</p>
								</fieldset>
							</CardContent>
						</Card>
					) : (
						<Card>
							<CardContent className="p-4 sm:p-6">
								<article className="mx-auto max-w-2xl space-y-4">
									<p className="text-caption text-primary uppercase tracking-wide">
										{contentTypeLabel(draft.section, draft.category)}
									</p>
									<h2 className="text-foreground text-headline">
										{draft.title || "Judul konten"}
									</h2>
									{draft.summary && (
										<p className="text-body text-muted-foreground">
											{draft.summary}
										</p>
									)}
									{draft.media[0]?.previewUrl && (
										// biome-ignore lint/performance/noImgElement: private signed preview
										<img
											src={draft.media[0].previewUrl}
											alt={draft.media[0].altText}
											className="w-full rounded-xl object-cover"
										/>
									)}
									<div className="space-y-3 text-body text-foreground">
										{paragraphs.length ? (
											paragraphs.map((paragraph, index) => (
												<p
													key={`${index}-${paragraph.slice(0, 16)}`}
													className="whitespace-pre-line"
												>
													{paragraph}
												</p>
											))
										) : (
											<p className="text-muted-foreground">
												Isi konten akan tampil di sini.
											</p>
										)}
									</div>
									{draft.media.length > 1 && (
										<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
											{draft.media.slice(1).map((item) =>
												item.previewUrl ? (
													// biome-ignore lint/performance/noImgElement: private signed preview
													<img
														key={item.mediaId}
														src={item.previewUrl}
														alt={item.altText}
														className="aspect-square w-full rounded-lg object-cover"
													/>
												) : null,
											)}
										</div>
									)}
									<p className="border-border border-t pt-3 font-normal text-caption text-muted-foreground">
										Pratinjau privat. Tampilan akhir mengikuti desain website
										asrama.
									</p>
								</article>
							</CardContent>
						</Card>
					)}
				</div>

				<aside className="space-y-4">
					<Card>
						<CardContent className="space-y-3 p-4 text-body">
							<h2 className="text-subtitle">Informasi konten</h2>
							<dl className="grid gap-2.5">
								<InfoRow
									label="Status"
									value={<StatusPill status={status} />}
								/>
								{detail && (
									<>
										<InfoRow
											label="Dibuat"
											value={`${formatWib(detail.createdAt)}${detail.createdByName ? ` · ${detail.createdByName}` : ""}`}
										/>
										<InfoRow
											label="Terakhir diubah"
											value={`${formatWib(detail.updatedAt)}${detail.updatedByName ? ` · ${detail.updatedByName}` : ""}`}
										/>
										{detail.publishedAt && (
											<InfoRow
												label="Diterbitkan"
												value={`${formatWib(detail.publishedAt)}${detail.publishedByName ? ` · ${detail.publishedByName}` : ""}`}
											/>
										)}
										{detail.status === "UNPUBLISHED" && (
											<InfoRow
												label="Ditarik"
												value={formatWib(detail.unpublishedAt)}
											/>
										)}
										<InfoRow
											label="Slug tautan"
											value={
												<code className="break-all font-normal text-caption">
													{detail.slug}
												</code>
											}
										/>
									</>
								)}
							</dl>
							{detail && !detail.storageAvailable && (
								<p className="font-normal text-caption text-muted-foreground">
									Penyimpanan gambar belum dikonfigurasi di server ini.
								</p>
							)}
						</CardContent>
					</Card>
					{detail && detail.audits.length > 0 && (
						<Card>
							<CardContent className="space-y-3 p-4 text-body">
								<h2 className="text-subtitle">Riwayat</h2>
								<ol className="space-y-2.5">
									{detail.audits.map((audit) => (
										<li key={audit.id} className="space-y-0.5">
											<p className="font-medium text-foreground">
												{auditActionLabel[audit.action] ?? audit.action}
												{audit.actorName ? ` · ${audit.actorName}` : ""}
											</p>
											<p className="font-normal text-caption text-muted-foreground">
												{formatWib(audit.createdAt)}
											</p>
										</li>
									))}
								</ol>
							</CardContent>
						</Card>
					)}
				</aside>
			</div>

			<Dialog open={confirmUnpublish} onOpenChange={setConfirmUnpublish}>
				<DialogContent>
					<DialogTitle className="mb-2 text-title">
						Tarik konten dari website?
					</DialogTitle>
					<DialogDescription className="text-body text-muted-foreground">
						Konten dan gambarnya berhenti tampil di website. Salinan yang sudah
						diunduh atau dibagikan orang lain tidak bisa ditarik. Anda dapat
						menerbitkannya lagi kapan saja.
					</DialogDescription>
					<div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
						<DialogClose
							render={
								<Button
									variant="outline"
									disabled={unpublishMutation.isPending}
								/>
							}
						>
							Batal
						</DialogClose>
						<Button
							variant="danger"
							loading={unpublishMutation.isPending}
							onClick={() => unpublishMutation.mutate()}
						>
							Tarik dari website
						</Button>
					</div>
				</DialogContent>
			</Dialog>
		</section>
	);
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="flex flex-col gap-0.5">
			<dt className="font-normal text-caption text-muted-foreground">
				{label}
			</dt>
			<dd className="text-foreground">{value}</dd>
		</div>
	);
}
