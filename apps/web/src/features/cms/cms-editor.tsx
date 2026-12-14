"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ListMessage, ListSkeleton } from "@/components/native/list";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	type CmsEditorImage,
	CmsImageField,
	CmsPublishBar,
	EditorCard,
	FieldHint,
} from "./cms-shared";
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
import { uploadCmsImage } from "./cms-upload";

type Draft = {
	section: CmsSection;
	category: CmsCategory | null;
	title: string;
	summary: string;
	body: string;
	media: CmsEditorImage[];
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

export function CmsEditor({ contentId }: { contentId?: string }) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const [tab, setTab] = useState<"write" | "preview">("write");
	const [draft, setDraft] = useState<Draft>(emptyDraft);
	const [baseline, setBaseline] = useState<Draft>(emptyDraft);
	const [uploading, setUploading] = useState(0);
	const [uploadPercent, setUploadPercent] = useState(0);
	const [attempted, setAttempted] = useState(false);
	const [createdTarget, setCreatedTarget] = useState<EditorDraftTarget | null>(
		null,
	);
	const loadedVersion = useRef<number | null>(null);

	const activeContentId = contentId ?? createdTarget?.id;

	const detailQuery = useQuery({
		...trpc.cms.detail.queryOptions({ contentId: contentId ?? "" }),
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
		queryClient.setQueryData(trpc.cms.detail.queryKey({ contentId }), (old) =>
			old ? { ...old, ...patch } : old,
		);
	}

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

	// Shows the inline errors and moves focus to the first field to fix.
	function reportProblem(problem: string) {
		toast.error(problem);
		setTab("write");
		setAttempted(true);
		const field = draft.title.trim().length < 3 ? "cms-title" : "cms-body";
		requestAnimationFrame(() => document.getElementById(field)?.focus());
	}

	async function save(): Promise<EditorDraftTarget | null> {
		const problem = validate(draft);
		if (problem) {
			reportProblem(problem);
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
				patchDetail({ version: next.version });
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
			patchDetail({ version: saved.version });
			void invalidate();
			if (!contentId) router.replace(`/cms/${saved.id}`);
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const publishMutation = useMutation({
		mutationFn: async () => {
			const problem = validate(draft);
			if (problem) {
				reportProblem(problem);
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
					patchDetail({ version: next.version });
				},
				onBaselineSynced: () => setBaseline(draft),
				onUpdateResult: (updated) => reportMediaSync(updated),
			});
			reportMediaSync(publishResult);
			return target;
		},
		onSuccess: (target) => {
			if (!target) return;
			toast.success("Konten diterbitkan ke website.");
			patchDetail({ version: target.version, status: "PUBLISHED" });
			void invalidate();
			if (!contentId) router.replace(`/cms/${target.id}`);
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
			return result;
		},
		onSuccess: (result) => {
			if (!result) return;
			toast.success("Konten ditarik dari website.");
			patchDetail({ version: result.version, status: "UNPUBLISHED" });
			void invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const deleteMutation = useMutation({
		mutationFn: async (confirmation: string | undefined) => {
			if (!contentId || !detail) return;
			const result = await trpcClient.cms.deleteContent.mutate({
				contentId,
				expectedVersion: detail.version,
				confirmation,
			});
			reportMediaSync(result);
		},
		onSuccess: async () => {
			toast.success("Konten dihapus.");
			router.replace("/cms");
			void invalidate();
		},
		onError: (error) => toast.error(cmsErrorMessage(error)),
	});

	const busy =
		saveMutation.isPending ||
		publishMutation.isPending ||
		unpublishMutation.isPending ||
		deleteMutation.isPending ||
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
				const uploaded = await uploadCmsImage(
					file,
					undefined,
					(_stage, percent) => setUploadPercent(percent),
				);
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
	}

	const paragraphs = useMemo(() => toParagraphs(draft.body), [draft.body]);

	const pageTitle = contentId ? "Edit konten" : "Tulis konten";
	if (contentId && detailQuery.isPending)
		return (
			<Page title={pageTitle} back="/cms">
				<ListSkeleton rows={4} label="Memuat konten…" />
			</Page>
		);
	if (contentId && detailQuery.isError)
		return (
			<Page title={pageTitle} back="/cms">
				<ListMessage
					alert
					title="Konten belum bisa dimuat"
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
	const bodyError =
		attempted && !draft.body.trim() ? "Isi konten wajib diisi." : null;

	return (
		<Page title={pageTitle} back="/cms" task>
			<div
				className={
					detail
						? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"
						: "grid gap-5"
				}
			>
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
						<>
							<EditorCard title="Isi konten">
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
										placeholder="Contoh: Penerimaan penghuni baru 2026"
										aria-invalid={titleError ? true : undefined}
										aria-describedby="cms-title-hint"
										onChange={(event) =>
											setDraft((current) => ({
												...current,
												title: event.target.value,
											}))
										}
									/>
									<FieldHint
										id="cms-title-hint"
										error={titleError}
										length={draft.title.length}
										max={200}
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
									<FieldHint length={draft.summary.length} max={400}>
										Tampil di kartu daftar dan saat tautan dibagikan.
									</FieldHint>
								</div>
								<div className="space-y-1.5">
									<Label htmlFor="cms-body">Isi</Label>
									<Textarea
										id="cms-body"
										rows={12}
										maxLength={50_000}
										aria-invalid={bodyError ? true : undefined}
										value={draft.body}
										className="min-h-64 text-body"
										onChange={(event) =>
											setDraft((current) => ({
												...current,
												body: event.target.value,
											}))
										}
									/>
									<FieldHint error={bodyError}>
										Pisahkan paragraf dengan satu baris kosong.
									</FieldHint>
								</div>
							</EditorCard>
							<CmsImageField
								images={draft.media}
								onChange={(update) =>
									setDraft((current) => ({
										...current,
										media: update(current.media),
									}))
								}
								onFiles={handleFiles}
								uploading={uploading > 0}
								uploadPercent={uploadPercent}
								busy={busy}
							/>
						</>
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
											loading="lazy"
											decoding="async"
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
														loading="lazy"
														decoding="async"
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
					{detail && (
						<Card>
							<CardContent className="space-y-3 p-4 text-body">
								<h2 className="text-subtitle">Informasi konten</h2>
								<dl className="grid gap-2.5">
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
												label="Alamat tautan (slug)"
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
					)}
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

			<CmsPublishBar
				status={status}
				dirty={dirty}
				busy={busy}
				subject="konten"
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
