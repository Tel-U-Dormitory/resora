"use client";

import {
	type CleanDormMediaContentType,
	cleanDormImageTypes,
	cleanDormMaxMediaBytes,
	cleanDormMaxMediaPerSection,
	cleanDormMediaTypes,
	type InspectionDescriptions,
	type InspectionRatings,
	inspectionCriteria,
	inspectionDescriptionLimit,
} from "@resora/api/modules/clean-dorm/clean-dorm.contracts";
import type { AppRouter } from "@resora/api/routers/index";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import type { inferRouterOutputs } from "@trpc/server";
import {
	ArrowLeft,
	CheckCircle2,
	Film,
	ImagePlus,
	Loader2,
	Star,
	Trash2,
	TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatEventSchedule } from "@/components/event-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { queryErrorMessage } from "@/utils/request-error";
import { getPersonalTrpc } from "@/utils/trpc";
import { CleanDormError, CleanDormLoading, PeriodBadge } from "./presentation";

type Inspection = inferRouterOutputs<AppRouter>["cleanDorm"]["inspectionDraft"];
type PresentedMedia = NonNullable<
	Inspection["draft"]
>["media"]["bathroom"][number];
type Target = { periodId: string; roomId: string };
type MediaSectionKey = "bathroom" | "bedroom" | "odor";

type LocalMediaItem = {
	key: string;
	mediaId?: string;
	mediaKind: "IMAGE" | "VIDEO";
	previewUrl: string | null;
	sizeBytes: number;
	status: "uploading" | "ready" | "error";
	errorMessage?: string;
};

const criteria = Object.keys(inspectionCriteria) as (keyof InspectionRatings)[];
const ratingLabels = ["Sangat Buruk", "Buruk", "Cukup", "Baik", "Sangat Baik"];
const scoreFormat = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 2,
});
const acceptMediaAttr = cleanDormMediaTypes.join(",");
const maxEdge = 1600;

function formatBytes(bytes: number) {
	if (bytes >= 1024 * 1024) {
		return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
	}
	return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function toLocalMediaItems(items: PresentedMedia[]): LocalMediaItem[] {
	return items.map((item) => ({
		key: item.id,
		mediaId: item.id,
		mediaKind: item.mediaKind,
		previewUrl: item.url,
		sizeBytes: item.sizeBytes,
		status: "ready",
	}));
}

async function prepareImageBlob(file: File): Promise<Blob> {
	try {
		const bitmap = await createImageBitmap(file, {
			imageOrientation: "from-image",
		});
		const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
		const canvas = document.createElement("canvas");
		canvas.width = Math.round(bitmap.width * scale);
		canvas.height = Math.round(bitmap.height * scale);
		canvas
			.getContext("2d")
			?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
		bitmap.close();
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/jpeg", 0.85),
		);
		if (blob && blob.size <= cleanDormMaxMediaBytes) return blob;
	} catch {
		/* Fall back to original file below. */
	}
	return file;
}

function inferMediaContentType(file: File): CleanDormMediaContentType | null {
	if ((cleanDormMediaTypes as readonly string[]).includes(file.type)) {
		return file.type as CleanDormMediaContentType;
	}
	const lower = file.name.toLowerCase();
	if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
	if (lower.endsWith(".png")) return "image/png";
	if (lower.endsWith(".webp")) return "image/webp";
	if (lower.endsWith(".mp4")) return "video/mp4";
	if (lower.endsWith(".webm")) return "video/webm";
	if (lower.endsWith(".mov")) return "video/quicktime";
	return null;
}

function StarRating({
	id,
	label,
	value,
	disabled,
	onChange,
}: {
	id: string;
	label: string;
	value: number | null;
	disabled: boolean;
	onChange: (next: number) => void;
}) {
	return (
		<div className="space-y-2">
			<fieldset
				id={id}
				aria-label={label}
				className="flex flex-wrap items-center gap-1.5"
			>
				{ratingLabels.map((text, index) => {
					const scoreValue = index + 1;
					const checked = value === scoreValue;
					const filled = value !== null && scoreValue <= value;
					const inputId = `${id}-${scoreValue}`;
					return (
						<label
							key={scoreValue}
							htmlFor={inputId}
							className={cn(
								"inline-flex min-h-11 min-w-11 cursor-pointer flex-col items-center justify-center rounded-xl border px-2.5 py-1.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-offset-2",
								disabled && "pointer-events-none opacity-50",
								checked
									? "border-warning bg-warning-tint text-warning"
									: filled
										? "border-warning/40 bg-warning-tint/60 text-warning"
										: "border-border bg-surface text-muted-foreground hover:border-border-control hover:bg-surface-subtle",
							)}
						>
							<input
								id={inputId}
								type="radio"
								name={id}
								value={scoreValue}
								checked={checked}
								disabled={disabled}
								aria-label={`${scoreValue} · ${text}`}
								onChange={() => onChange(scoreValue)}
								className="sr-only"
							/>
							<Star
								aria-hidden="true"
								className={cn("size-5", filled ? "fill-current" : "")}
							/>
							<span className="font-semibold text-[11px] leading-tight">
								{scoreValue}
							</span>
						</label>
					);
				})}
			</fieldset>
			<p className="text-muted-foreground text-xs">
				{value !== null
					? `Dipilih: ${value} · ${ratingLabels[value - 1]}`
					: "Belum dinilai (pilih 1–5 bintang)"}
			</p>
		</div>
	);
}

function SectionMediaUpload({
	title,
	hint,
	required,
	items,
	editable,
	attachmentsAvailable,
	onAddFiles,
	onRemove,
}: {
	title: string;
	hint: string;
	required?: boolean;
	items: LocalMediaItem[];
	editable: boolean;
	attachmentsAvailable: boolean;
	onAddFiles: (files: FileList | null) => void;
	onRemove: (key: string) => void;
}) {
	const inputRef = useRef<HTMLInputElement>(null);
	const remaining = cleanDormMaxMediaPerSection - items.length;

	function handleChange(event: ChangeEvent<HTMLInputElement>) {
		onAddFiles(event.target.files);
		event.target.value = "";
	}

	return (
		<div className="space-y-3 rounded-xl border border-border bg-surface-subtle/60 p-3.5">
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div className="space-y-0.5">
					<p className="font-medium text-sm">
						{title}{" "}
						{required ? (
							<span className="text-danger">*</span>
						) : (
							<span className="font-normal text-muted-foreground text-xs">
								(opsional)
							</span>
						)}
					</p>
					<p className="text-muted-foreground text-xs">{hint}</p>
				</div>
				{editable && attachmentsAvailable && remaining > 0 && (
					<div>
						<input
							ref={inputRef}
							type="file"
							accept={acceptMediaAttr}
							multiple
							className="sr-only"
							onChange={handleChange}
						/>
						<Button
							type="button"
							variant="outline"
							size="sm"
							leftIcon={<ImagePlus aria-hidden="true" className="size-4" />}
							onClick={() => inputRef.current?.click()}
						>
							Tambah foto/video ({items.length}/{cleanDormMaxMediaPerSection})
						</Button>
					</div>
				)}
			</div>
			{!attachmentsAvailable && editable && (
				<p className="rounded-lg border border-warning/30 bg-warning-tint px-3 py-2 text-warning text-xs">
					Penyimpanan media R2 belum dikonfigurasi pada server ini. Unggah
					foto/video tidak tersedia.
				</p>
			)}
			{items.length > 0 && (
				<ul className="grid gap-3 sm:grid-cols-2">
					{items.map((item) => (
						<li
							key={item.key}
							className="relative overflow-hidden rounded-xl border border-border bg-surface p-2"
						>
							{item.previewUrl ? (
								item.mediaKind === "VIDEO" ? (
									<video
										src={item.previewUrl}
										controls
										preload="metadata"
										className="h-36 w-full rounded-lg bg-black/90 object-contain"
									>
										<track kind="captions" />
									</video>
								) : (
									<img
										src={item.previewUrl}
										alt={title}
										className="h-36 w-full rounded-lg object-cover"
									/>
								)
							) : (
								<div className="flex h-36 items-center justify-center rounded-lg bg-surface-subtle text-muted-foreground text-xs">
									Pratinjau tidak tersedia
								</div>
							)}
							<div className="mt-2 flex items-center justify-between gap-2 px-1">
								<div className="flex min-w-0 items-center gap-1.5 text-muted-foreground text-xs">
									{item.mediaKind === "VIDEO" ? (
										<Film aria-hidden="true" className="size-3.5 shrink-0" />
									) : (
										<ImagePlus
											aria-hidden="true"
											className="size-3.5 shrink-0"
										/>
									)}
									<span className="truncate">
										{item.mediaKind === "VIDEO" ? "Video" : "Foto"} ·{" "}
										{formatBytes(item.sizeBytes)}
									</span>
								</div>
								{editable && (
									<button
										type="button"
										aria-label={`Hapus lampiran ${title}`}
										onClick={() => onRemove(item.key)}
										className="focus-ring inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-danger hover:bg-danger-tint"
									>
										<Trash2 aria-hidden="true" className="size-4" />
									</button>
								)}
							</div>
							{item.status === "uploading" && (
								<div className="absolute inset-0 flex items-center justify-center gap-2 bg-surface/80 font-medium text-xs">
									<Loader2
										aria-hidden="true"
										className="size-4 animate-spin text-primary"
									/>
									Mengunggah…
								</div>
							)}
							{item.status === "error" && (
								<p className="mt-1 rounded bg-danger-tint px-2 py-1 text-danger text-xs">
									{item.errorMessage ?? "Gagal mengunggah file."}
								</p>
							)}
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

function InspectionDraftForm({
	userId,
	target,
	inspection,
	reload,
}: {
	userId: string;
	target: Target;
	inspection: Inspection;
	reload: () => void;
}) {
	const trpc = getPersonalTrpc(userId);
	const api = trpc.cleanDorm;
	const queryClient = useQueryClient();
	const [draft, setDraft] = useState(inspection.draft);
	const [ratings, setRatings] = useState<InspectionRatings>(
		draft?.ratings ?? {
			bathroom: null,
			room: null,
			odor: null,
		},
	);
	const [descriptions, setDescriptions] = useState<InspectionDescriptions>(
		draft?.descriptions ?? {
			bathroom: null,
			room: null,
			odor: null,
		},
	);
	const [hasResidentConflict, setHasResidentConflict] = useState<
		boolean | null
	>(draft?.hasResidentConflict ?? null);
	const [conflictDescription, setConflictDescription] = useState(
		draft?.conflictDescription ?? "",
	);
	const [mediaBySection, setMediaBySection] = useState<{
		bathroom: LocalMediaItem[];
		bedroom: LocalMediaItem[];
		odor: LocalMediaItem[];
	}>(() => ({
		bathroom: toLocalMediaItems(draft?.media.bathroom ?? []),
		bedroom: toLocalMediaItems(draft?.media.bedroom ?? []),
		odor: toLocalMediaItems(draft?.media.odor ?? []),
	}));
	const [confirmFinalize, setConfirmFinalize] = useState(false);

	const save = useMutation(api.saveInspectionDraft.mutationOptions());
	const finalize = useMutation(api.finalizeInspection.mutationOptions());
	const uploadIntent = useMutation(api.uploadIntent.mutationOptions());
	const completeUpload = useMutation(api.completeUpload.mutationOptions());

	const readyMediaIds = (items: LocalMediaItem[]) =>
		items.flatMap((item) =>
			item.status === "ready" && item.mediaId ? [item.mediaId] : [],
		);
	const sameIdList = (a: string[], b: string[]) =>
		a.length === b.length && a.every((value, index) => value === b[index]);

	const hasUnsavedChanges =
		!draft ||
		criteria.some(
			(criterion) => ratings[criterion] !== draft.ratings[criterion],
		) ||
		criteria.some(
			(criterion) =>
				(descriptions[criterion] ?? "") !==
				(draft.descriptions[criterion] ?? ""),
		) ||
		hasResidentConflict !== draft.hasResidentConflict ||
		(hasResidentConflict === false ? "" : conflictDescription) !==
			(draft.conflictDescription ?? "") ||
		!sameIdList(
			readyMediaIds(mediaBySection.bathroom),
			draft.media.bathroom.map((m) => m.id),
		) ||
		!sameIdList(
			readyMediaIds(mediaBySection.bedroom),
			draft.media.bedroom.map((m) => m.id),
		) ||
		!sameIdList(
			readyMediaIds(mediaBySection.odor),
			draft.media.odor.map((m) => m.id),
		);

	const uploading = (["bathroom", "bedroom", "odor"] as const).some((sec) =>
		mediaBySection[sec].some((item) => item.status === "uploading"),
	);
	const activeError = finalize.error ?? save.error;
	const code =
		activeError instanceof TRPCClientError ? activeError.data?.code : undefined;
	const blocked =
		code === "PRECONDITION_FAILED" ||
		code === "FORBIDDEN" ||
		code === "UNAUTHORIZED";
	const editable =
		inspection.period.status === "OPEN" && !draft?.finalizedAt && !blocked;

	const allRatingsFilled = criteria.every(
		(criterion) => ratings[criterion] !== null,
	);
	const conflictValid =
		hasResidentConflict === false ||
		(hasResidentConflict === true && conflictDescription.trim().length > 0);
	const requiredMediaPresent =
		readyMediaIds(mediaBySection.bathroom).length >= 1 &&
		readyMediaIds(mediaBySection.bedroom).length >= 1;
	const readyToFinalize =
		allRatingsFilled && conflictValid && requiredMediaPresent;
	const canFinalize = Boolean(
		editable && draft && !hasUnsavedChanges && !uploading && readyToFinalize,
	);
	const busy = save.isPending || finalize.isPending || uploading;

	async function uploadSectionFile(section: MediaSectionKey, file: File) {
		const detectedType = inferMediaContentType(file);
		const isImage =
			detectedType !== null &&
			(cleanDormImageTypes as readonly string[]).includes(detectedType);
		const tempKey = crypto.randomUUID();
		const previewUrl = detectedType ? URL.createObjectURL(file) : null;
		const initialKind: "IMAGE" | "VIDEO" = isImage ? "IMAGE" : "VIDEO";

		const setItem = (updater: (item: LocalMediaItem) => LocalMediaItem) => {
			setMediaBySection((current) => ({
				...current,
				[section]: current[section].map((item) =>
					item.key === tempKey ? updater(item) : item,
				),
			}));
		};

		if (!detectedType) {
			setMediaBySection((current) => ({
				...current,
				[section]: [
					...current[section],
					{
						key: tempKey,
						mediaKind: initialKind,
						previewUrl: null,
						sizeBytes: file.size,
						status: "error",
						errorMessage:
							"Format file harus JPG, PNG, WebP, MP4, WebM, atau MOV.",
					},
				],
			}));
			return;
		}

		setMediaBySection((current) => ({
			...current,
			[section]: [
				...current[section],
				{
					key: tempKey,
					mediaKind: initialKind,
					previewUrl,
					sizeBytes: file.size,
					status: "uploading",
				},
			],
		}));

		try {
			const payload: Blob = isImage ? await prepareImageBlob(file) : file;
			if (payload.size < 1 || payload.size > cleanDormMaxMediaBytes) {
				throw new Error("Ukuran file maksimal 10 MB per file.");
			}
			const contentType = (
				isImage && payload.type ? payload.type : detectedType
			) as CleanDormMediaContentType;
			const intent = await uploadIntent.mutateAsync({ contentType });
			const response = await fetch(intent.upload.url, {
				method: intent.upload.method,
				headers: intent.upload.headers,
				body: payload,
			});
			if (!response.ok) {
				throw new Error("Gagal mengunggah file ke penyimpanan.");
			}
			const completed = await completeUpload.mutateAsync({
				uploadIntentId: intent.uploadIntentId,
			});
			setItem((item) => ({
				...item,
				mediaId: completed.mediaId,
				mediaKind: completed.mediaKind,
				sizeBytes: completed.sizeBytes,
				previewUrl: completed.url ?? item.previewUrl,
				status: "ready",
			}));
		} catch (error) {
			const message =
				error instanceof TRPCClientError
					? error.message
					: error instanceof Error
						? error.message
						: "Gagal mengunggah file.";
			setItem((item) => ({
				...item,
				status: "error",
				errorMessage: message,
			}));
		}
	}

	function handleAddFiles(section: MediaSectionKey, files: FileList | null) {
		if (!files || !editable || !inspection.attachmentsAvailable) return;
		const existingCount = mediaBySection[section].length;
		const slots = Math.max(0, cleanDormMaxMediaPerSection - existingCount);
		for (const file of [...files].slice(0, slots)) {
			void uploadSectionFile(section, file);
		}
	}

	function handleRemoveMedia(section: MediaSectionKey, key: string) {
		if (!editable) return;
		setMediaBySection((current) => ({
			...current,
			[section]: current[section].filter((item) => item.key !== key),
		}));
	}

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editable || busy || code === "CONFLICT") return;
		finalize.reset();
		setConfirmFinalize(false);
		save.mutate(
			{
				...target,
				version: draft?.version ?? null,
				ratings,
				descriptions: {
					bathroom: descriptions.bathroom ?? null,
					room: descriptions.room ?? null,
					odor: descriptions.odor ?? null,
				},
				hasResidentConflict,
				conflictDescription:
					hasResidentConflict === false ? null : conflictDescription,
				media: {
					bathroom: readyMediaIds(mediaBySection.bathroom),
					bedroom: readyMediaIds(mediaBySection.bedroom),
					odor: readyMediaIds(mediaBySection.odor),
				},
			},
			{
				onSuccess(saved) {
					setDraft(saved);
					setDescriptions(saved.descriptions);
					setHasResidentConflict(saved.hasResidentConflict);
					setConflictDescription(saved.conflictDescription ?? "");
					setMediaBySection({
						bathroom: toLocalMediaItems(saved.media.bathroom),
						bedroom: toLocalMediaItems(saved.media.bedroom),
						odor: toLocalMediaItems(saved.media.odor),
					});
					void queryClient.invalidateQueries({ queryKey: api.pathKey() });
				},
			},
		);
	}

	function handleFinalize() {
		if (!canFinalize || !draft || busy || code === "CONFLICT") return;
		save.reset();
		finalize.mutate(
			{ ...target, version: draft.version },
			{
				onSuccess(finalized) {
					setDraft(finalized);
					setConfirmFinalize(false);
					void queryClient.invalidateQueries({ queryKey: api.pathKey() });
				},
			},
		);
	}

	return (
		<Card className="resora-panel min-w-0">
			<CardHeader className="space-y-3 border-border border-b pb-5">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="min-w-0 space-y-1">
						<h2 className="wrap-break-word font-bold text-lg">
							{inspection.roomLabel}
						</h2>
						<p className="wrap-break-word text-muted-foreground text-sm">
							{inspection.buildingName} · {inspection.floorLabel}
						</p>
					</div>
					<PeriodBadge status={inspection.period.status} />
				</div>
				<div className="grid gap-2 rounded-xl border border-border bg-surface-subtle p-3 text-sm sm:grid-cols-2">
					<div>
						<span className="block text-muted-foreground text-xs">
							Nama Senior Resident
						</span>
						<span className="font-semibold text-foreground">
							{inspection.inspectorName}
						</span>
					</div>
					<div>
						<span className="block text-muted-foreground text-xs">
							Asal Gedung
						</span>
						<span className="font-semibold text-foreground">
							{inspection.buildingName}
						</span>
					</div>
					<div className="sm:col-span-2">
						<span className="block text-muted-foreground text-xs">
							Periode Inspeksi
						</span>
						<span className="font-medium text-foreground">
							{inspection.period.name} ·{" "}
							{formatEventSchedule(
								inspection.period.startsAt,
								inspection.period.endsAt,
							)}
						</span>
					</div>
				</div>
				<p className="text-muted-foreground text-xs">
					Skala penilaian: 1 = Sangat Buruk · 2 = Buruk · 3 = Cukup · 4 = Baik ·
					5 = Sangat Baik
				</p>
			</CardHeader>
			<CardContent className="space-y-5">
				{!editable && !blocked && (
					<p
						className={`rounded-xl border p-3 text-sm ${draft?.finalizedAt ? "border-success/30 bg-success-tint font-medium text-success" : "border-border bg-surface-subtle"}`}
					>
						{draft?.finalizedAt
							? "Laporan ini sudah dikirim dan dikunci."
							: "Pencatatan hanya dapat disimpan selama periode berlangsung."}
					</p>
				)}
				{!editable && !draft && !activeError ? (
					<EmptyState compact title="Belum ada laporan inspeksi." />
				) : (
					<form className="space-y-6" onSubmit={submit}>
						{/* 1. Kondisi kebersihan toilet */}
						<section className="space-y-3 rounded-xl border border-border p-4">
							<h3 className="font-semibold text-base">
								{inspectionCriteria.bathroom}{" "}
								<span className="text-danger">*</span>
							</h3>
							<StarRating
								id="rating-bathroom"
								label={inspectionCriteria.bathroom}
								value={ratings.bathroom}
								disabled={!editable || busy}
								onChange={(value) =>
									setRatings((current) => ({ ...current, bathroom: value }))
								}
							/>
							<label
								htmlFor="desc-bathroom"
								className="grid gap-1.5 font-medium text-sm"
							>
								Deskripsi (opsional)
								<Textarea
									id="desc-bathroom"
									rows={2}
									disabled={!editable || busy}
									value={descriptions.bathroom ?? ""}
									maxLength={inspectionDescriptionLimit}
									placeholder="Catatan kondisi toilet / kamar mandi…"
									onChange={(event) =>
										setDescriptions((current) => ({
											...current,
											bathroom: event.target.value,
										}))
									}
								/>
							</label>
							<SectionMediaUpload
								title="Foto / video kebersihan toilet"
								hint="Wajib min. 1, maks. 2 file (foto JPG/PNG/WebP atau video MP4/WebM/MOV, maks. 10 MB/file). Diusahakan tampak dari sisi ruangan."
								required
								items={mediaBySection.bathroom}
								editable={editable}
								attachmentsAvailable={inspection.attachmentsAvailable}
								onAddFiles={(files) => handleAddFiles("bathroom", files)}
								onRemove={(key) => handleRemoveMedia("bathroom", key)}
							/>
						</section>

						{/* 2. Kondisi kebersihan kamar tidur */}
						<section className="space-y-3 rounded-xl border border-border p-4">
							<h3 className="font-semibold text-base">
								{inspectionCriteria.room} <span className="text-danger">*</span>
							</h3>
							<StarRating
								id="rating-room"
								label={inspectionCriteria.room}
								value={ratings.room}
								disabled={!editable || busy}
								onChange={(value) =>
									setRatings((current) => ({ ...current, room: value }))
								}
							/>
							<label
								htmlFor="desc-room"
								className="grid gap-1.5 font-medium text-sm"
							>
								Deskripsi (opsional)
								<Textarea
									id="desc-room"
									rows={2}
									disabled={!editable || busy}
									value={descriptions.room ?? ""}
									maxLength={inspectionDescriptionLimit}
									placeholder="Catatan kondisi kamar tidur…"
									onChange={(event) =>
										setDescriptions((current) => ({
											...current,
											room: event.target.value,
										}))
									}
								/>
							</label>
							<SectionMediaUpload
								title="Foto / video kondisi kamar tidur"
								hint="Wajib min. 1, maks. 2 file (foto JPG/PNG/WebP atau video MP4/WebM/MOV, maks. 10 MB/file). Diusahakan tampak dari sisi ruangan."
								required
								items={mediaBySection.bedroom}
								editable={editable}
								attachmentsAvailable={inspection.attachmentsAvailable}
								onAddFiles={(files) => handleAddFiles("bedroom", files)}
								onRemove={(key) => handleRemoveMedia("bedroom", key)}
							/>
						</section>

						{/* 3. Aroma ruangan */}
						<section className="space-y-3 rounded-xl border border-border p-4">
							<h3 className="font-semibold text-base">
								{inspectionCriteria.odor} <span className="text-danger">*</span>
							</h3>
							<StarRating
								id="rating-odor"
								label={inspectionCriteria.odor}
								value={ratings.odor}
								disabled={!editable || busy}
								onChange={(value) =>
									setRatings((current) => ({ ...current, odor: value }))
								}
							/>
							<label
								htmlFor="desc-odor"
								className="grid gap-1.5 font-medium text-sm"
							>
								Deskripsi (opsional)
								<Textarea
									id="desc-odor"
									rows={2}
									disabled={!editable || busy}
									value={descriptions.odor ?? ""}
									maxLength={inspectionDescriptionLimit}
									placeholder="Catatan aroma ruangan…"
									onChange={(event) =>
										setDescriptions((current) => ({
											...current,
											odor: event.target.value,
										}))
									}
								/>
							</label>
							<SectionMediaUpload
								title="Foto / video pendukung aroma ruangan"
								hint="Maks. 2 file (foto JPG/PNG/WebP atau video MP4/WebM/MOV, maks. 10 MB/file)."
								items={mediaBySection.odor}
								editable={editable}
								attachmentsAvailable={inspection.attachmentsAvailable}
								onAddFiles={(files) => handleAddFiles("odor", files)}
								onRemove={(key) => handleRemoveMedia("odor", key)}
							/>
						</section>

						{/* 4. Konflik antar penghuni */}
						<section className="space-y-3 rounded-xl border border-border p-4">
							<h3 className="font-semibold text-base">
								Apakah di kamar tersebut terdapat konflik antar penghuni?{" "}
								<span className="text-danger">*</span>
							</h3>
							<fieldset
								aria-label="Apakah di kamar tersebut terdapat konflik antar penghuni?"
								className="grid gap-2"
							>
								{[
									{ value: false, label: "Tidak" },
									{
										value: true,
										label: "Iya (Jika iya berikan kendala di bagian deskripsi)",
									},
								].map((option) => {
									const selected = hasResidentConflict === option.value;
									const inputId = `resident-conflict-${String(option.value)}`;
									return (
										<label
											key={String(option.value)}
											htmlFor={inputId}
											className={cn(
												"flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-offset-2",
												(!editable || busy) && "pointer-events-none opacity-50",
												selected
													? "border-primary bg-primary-tint font-semibold text-foreground"
													: "border-border bg-surface hover:bg-surface-subtle",
											)}
										>
											<input
												id={inputId}
												type="radio"
												name="resident-conflict"
												checked={selected}
												disabled={!editable || busy}
												onChange={() => setHasResidentConflict(option.value)}
												className="sr-only"
											/>
											<span
												aria-hidden="true"
												className={cn(
													"flex size-4 shrink-0 items-center justify-center rounded-full border",
													selected
														? "border-primary bg-primary"
														: "border-border-control bg-surface",
												)}
											>
												{selected && (
													<span className="size-1.5 rounded-full bg-primary-foreground" />
												)}
											</span>
											<span>{option.label}</span>
										</label>
									);
								})}
							</fieldset>
							<label
								htmlFor="conflict-description"
								className="grid gap-1.5 font-medium text-sm"
							>
								<span>
									Deskripsi kendala yang terjadi{" "}
									{hasResidentConflict === true && (
										<span className="text-danger">*</span>
									)}
								</span>
								<Textarea
									id="conflict-description"
									rows={2}
									disabled={!editable || busy || hasResidentConflict === false}
									value={
										hasResidentConflict === false ? "" : conflictDescription
									}
									maxLength={inspectionDescriptionLimit}
									placeholder={
										hasResidentConflict === true
											? "Jelaskan kendala konflik antar penghuni…"
											: "Diisi apabila terdapat konflik antar penghuni."
									}
									onChange={(event) =>
										setConflictDescription(event.target.value)
									}
								/>
							</label>
						</section>

						<p role="status" className="text-muted-foreground text-sm">
							{draft?.score != null
								? `${draft.finalizedAt ? "Nilai final" : "Nilai draf tersimpan"} ${scoreFormat.format(draft.score)} dari 5.`
								: "Nilai tersedia setelah ketiga penilaian disimpan."}
						</p>

						{editable && (
							<div className="space-y-3">
								{!readyToFinalize && (
									<div className="flex items-start gap-2 rounded-xl border border-border bg-surface-subtle p-3 text-muted-foreground text-xs">
										<TriangleAlert
											aria-hidden="true"
											className="mt-0.5 size-4 shrink-0 text-warning"
										/>
										<span>
											Untuk mengirim laporan final, lengkapi ketiga bintang
											penilaian, status konflik penghuni (serta deskripsi jika
											Iya), dan minimal 1 foto/video kebersihan toilet serta 1
											foto/video kamar tidur.
										</span>
									</div>
								)}
								<div className="flex flex-wrap items-center gap-2">
									<Button
										type="submit"
										loading={save.isPending}
										disabled={busy || code === "CONFLICT"}
										className="min-h-11 w-full sm:w-auto"
									>
										{save.isPending ? "Menyimpan…" : "Simpan draf"}
									</Button>
									{!confirmFinalize && (
										<Button
											type="button"
											variant="outline"
											disabled={!canFinalize || busy || code === "CONFLICT"}
											leftIcon={
												<CheckCircle2 aria-hidden="true" className="size-4" />
											}
											className="min-h-11 w-full sm:w-auto"
											onClick={() => setConfirmFinalize(true)}
										>
											Kirim laporan
										</Button>
									)}
								</div>
								{draft && hasUnsavedChanges && readyToFinalize && (
									<p className="text-muted-foreground text-xs">
										Simpan perubahan draf terlebih dahulu untuk mengaktifkan
										kirim laporan.
									</p>
								)}
								{confirmFinalize && (
									<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/30 bg-warning-tint p-3 text-sm">
										<p className="text-foreground">
											Laporan yang sudah dikirim tidak dapat diubah lagi. Yakin
											kirim laporan ini?
										</p>
										<div className="flex flex-wrap gap-2">
											<Button
												type="button"
												variant="outline"
												size="sm"
												disabled={busy}
												onClick={() => setConfirmFinalize(false)}
											>
												Batal
											</Button>
											<Button
												type="button"
												size="sm"
												loading={finalize.isPending}
												disabled={busy}
												onClick={handleFinalize}
											>
												{finalize.isPending ? "Mengirim…" : "Ya, kirim laporan"}
											</Button>
										</div>
									</div>
								)}
							</div>
						)}

						{finalize.isSuccess && (
							<p
								role="status"
								className="rounded-xl bg-[var(--success-tint)] p-3 text-sm text-success"
							>
								Laporan kebersihan kamar berhasil dikirim.
							</p>
						)}
						{save.isSuccess && !hasUnsavedChanges && !finalize.isSuccess && (
							<p
								role="status"
								className="rounded-xl bg-[var(--success-tint)] p-3 text-sm text-success"
							>
								Draf disimpan.
							</p>
						)}
					</form>
				)}
				{activeError && (
					<>
						<CleanDormError
							message={
								code === "CONFLICT" ||
								code === "PRECONDITION_FAILED" ||
								code === "BAD_REQUEST"
									? activeError.message
									: queryErrorMessage(activeError)
							}
						/>
						{(blocked || code === "CONFLICT") && (
							<Button variant="outline" onClick={reload}>
								Muat ulang draf
							</Button>
						)}
					</>
				)}
			</CardContent>
		</Card>
	);
}

export function CleanDormInspection({
	userId,
	periodId,
	roomId,
}: Target & { userId: string }) {
	const api = getPersonalTrpc(userId).cleanDorm;
	const target = { periodId, roomId };
	const query = useQuery({
		...api.inspectionDraft.queryOptions(target),
		meta: { errorHandledLocally: true },
		refetchOnMount: "always",
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
	});

	return (
		<section className="resora-page min-w-0 space-y-6">
			<header className="space-y-2">
				<Link
					href={`/kebersihan-kamar?periode=${encodeURIComponent(periodId)}`}
					className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl px-2 font-semibold text-link text-sm hover:bg-muted"
				>
					<ArrowLeft aria-hidden="true" className="size-4" />
					Kebersihan Kamar
				</Link>
				<h1 className="font-bold text-2xl tracking-tight">
					Laporan Mingguan Dorm Cleaning
				</h1>
			</header>
			<div className="max-w-[var(--form-max-width)]">
				{!query.isFetchedAfterMount || query.isPending ? (
					<CleanDormLoading label="Memuat formulir inspeksi kamar…" />
				) : query.isError ? (
					<CleanDormError
						message={queryErrorMessage(query.error)}
						busy={query.isFetching}
						retry={() => query.refetch()}
					/>
				) : (
					<InspectionDraftForm
						key={query.dataUpdatedAt}
						userId={userId}
						target={target}
						inspection={query.data}
						reload={() => query.refetch()}
					/>
				)}
			</div>
		</section>
	);
}
