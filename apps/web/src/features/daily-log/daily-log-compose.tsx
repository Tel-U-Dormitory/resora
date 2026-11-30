"use client";

import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { Textarea } from "@resora/ui/components/textarea";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Building2,
	CalendarDays,
	ImagePlus,
	Lock,
	TriangleAlert,
	UsersRound,
	X,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
} from "@/components/native/list";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc, trpcClient } from "@/utils/trpc";
import { Field } from "./daily-log-feed";
import { Avatar } from "./daily-log-post";
import {
	DAILY_LOG_ACTIVITY_LABELS,
	DAILY_LOG_ACTIVITY_TYPES,
	DAILY_LOG_BODY_MAX,
	DAILY_LOG_CONTEXT_LABELS,
	DAILY_LOG_SUMMARY_MAX,
	type DailyLogActivityType,
	type DailyLogContextType,
	dailyLogErrorMessage,
} from "./daily-log-ui";

type Photo = {
	key: string;
	preview: string;
	mediaId?: string;
	status: "uploading" | "ready" | "error";
};

type FormState = {
	contextType: DailyLogContextType;
	buildingId: string;
	departmentCode: string;
	eventId: string;
	activityDate: string;
	activityType: DailyLogActivityType;
	location: string;
	summary: string;
	body: string;
	isRestricted: boolean;
};

const MAX_EDGE = 1600;

/**
 * Downsize on the device before upload. Re-encoding through a canvas also drops
 * EXIF metadata such as GPS position (FR-LOG-006 privacy note).
 */
async function prepareImage(file: File): Promise<Blob> {
	try {
		const bitmap = await createImageBitmap(file, {
			imageOrientation: "from-image",
		});
		const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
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
		if (blob) return blob;
	} catch {
		/* Fall back to the original file below. */
	}
	return file;
}

async function uploadPhoto(file: File) {
	const blob = await prepareImage(file);
	const contentType = blob.type as "image/jpeg" | "image/png" | "image/webp";
	if (!["image/jpeg", "image/png", "image/webp"].includes(contentType))
		throw new Error("DAILY_LOG_IMAGE_INVALID");
	const intent = await trpcClient.dailyLog.uploadIntent.mutate({ contentType });
	const response = await fetch(intent.upload.url, {
		method: intent.upload.method,
		headers: intent.upload.headers,
		body: blob,
	});
	if (!response.ok) throw new Error("DAILY_LOG_UPLOAD_INVALID");
	return trpcClient.dailyLog.completeUpload.mutate({
		uploadIntentId: intent.uploadIntentId,
	});
}

export function DailyLogCompose({
	logId,
	authorName,
	userId,
}: {
	logId?: string;
	authorName: string;
	userId: string;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const fileInput = useRef<HTMLInputElement>(null);
	const formId = useId();
	const options = useQuery({
		...trpc.dailyLog.composeOptions.queryOptions(),
		meta: { errorHandledLocally: true },
	});
	const existing = useQuery({
		...trpc.dailyLog.detail.queryOptions({ logId: logId ?? "" }),
		enabled: Boolean(logId),
		meta: { errorHandledLocally: true },
	});
	const [form, setForm] = useState<FormState | null>(null);
	const [photos, setPhotos] = useState<Photo[]>([]);
	const [touched, setTouched] = useState(false);

	// Initialise once from the server data (new report or existing one).
	useEffect(() => {
		if (form || !options.data) return;
		if (logId && !existing.data) return;
		const item = existing.data;
		setForm({
			contextType: item?.context.type ?? "GEDUNG",
			buildingId: item?.context.buildingId ?? options.data.ownBuildingId,
			departmentCode:
				item?.context.departmentCode ?? options.data.ownDepartmentCode,
			eventId: item?.context.eventId ?? options.data.events[0]?.id ?? "",
			activityDate: item?.activityDate ?? options.data.today,
			activityType: item?.activityType ?? "PENDAMPINGAN",
			location: item?.location ?? "",
			summary: item?.summary ?? "",
			body: item?.body ?? "",
			isRestricted: item?.isRestricted ?? false,
		});
		setPhotos(
			(item?.media ?? []).map((media) => ({
				key: media.id,
				preview: media.url ?? "",
				mediaId: media.id,
				status: "ready",
			})),
		);
	}, [form, options.data, existing.data, logId]);

	const save = useMutation({
		mutationFn: async (submit: boolean) => {
			if (!form) throw new Error("not ready");
			const context =
				form.contextType === "GEDUNG"
					? { type: "GEDUNG" as const, buildingId: form.buildingId }
					: form.contextType === "DEPARTEMEN"
						? {
								type: "DEPARTEMEN" as const,
								departmentCode: form.departmentCode,
							}
						: { type: "KEGIATAN" as const, eventId: form.eventId };
			const content = {
				context,
				activityDate: form.activityDate,
				activityType: form.activityType,
				location: form.location.trim(),
				summary: form.summary.trim(),
				body: form.body.trim(),
				isRestricted: form.isRestricted,
				mediaIds: photos.flatMap((photo) =>
					photo.status === "ready" && photo.mediaId ? [photo.mediaId] : [],
				),
				submit,
			};
			if (logId && existing.data)
				return trpcClient.dailyLog.update.mutate({
					...content,
					logId,
					expectedVersion: existing.data.version,
				});
			return trpcClient.dailyLog.create.mutate(content);
		},
		onSuccess: async (result, submit) => {
			await queryClient.invalidateQueries({ queryKey: ["dailyLog"] });
			await queryClient.invalidateQueries({
				queryKey: trpc.dailyLog.pathKey(),
			});
			const submitted = existing.data?.status === "SUBMITTED";
			toast.success(
				submitted
					? "Koreksi disimpan dan tercatat di riwayat."
					: submit
						? "Berita acara terkirim."
						: "Draf disimpan. Hanya kamu yang dapat melihatnya.",
			);
			router.replace(`/berita-acara/${result.logId}` as Route);
		},
		onError: (error) => toast.error(dailyLogErrorMessage(error)),
	});

	if (options.isPending || (logId && existing.isPending))
		return (
			<Page title="Tulis berita acara" back="/berita-acara">
				<ListSkeleton rows={4} label="Menyiapkan formulir…" />
			</Page>
		);
	const loadError = options.error ?? existing.error;
	if (loadError || !options.data)
		return (
			<Page title="Tulis berita acara" back="/berita-acara">
				<ListMessage
					alert
					tone="danger"
					icon={<TriangleAlert aria-hidden="true" />}
					title="Formulir tidak dapat dibuka"
					description={dailyLogErrorMessage(loadError)}
					action={
						<Button
							variant="outline"
							onClick={() => {
								void options.refetch();
								if (logId) void existing.refetch();
							}}
						>
							Coba lagi
						</Button>
					}
				/>
			</Page>
		);
	if (!form) return null;

	const opts = options.data;
	const isSubmitted = existing.data?.status === "SUBMITTED";
	const uploading = photos.some((photo) => photo.status === "uploading");
	const errors = {
		summary:
			form.summary.trim().length < 3
				? "Tulis ringkasan minimal 3 karakter."
				: null,
		location: form.location.trim().length < 2 ? "Isi lokasi kegiatan." : null,
		context:
			form.contextType === "KEGIATAN" && !form.eventId
				? "Pilih kegiatan yang kamu ikuti."
				: null,
	};
	const invalid = Object.values(errors).some(Boolean);
	const update = (patch: Partial<FormState>) => setForm({ ...form, ...patch });

	const addFiles = (files: FileList | null) => {
		if (!files) return;
		const room = opts.maxImages - photos.length;
		const picked = [...files].slice(0, Math.max(0, room));
		if (files.length > room)
			toast.message(`Maksimal ${opts.maxImages} foto per laporan.`);
		for (const file of picked) {
			const key = crypto.randomUUID();
			const preview = URL.createObjectURL(file);
			setPhotos((current) => [
				...current,
				{ key, preview, status: "uploading" },
			]);
			uploadPhoto(file)
				.then((done) =>
					setPhotos((current) =>
						current.map((photo) =>
							photo.key === key
								? { ...photo, mediaId: done.mediaId, status: "ready" }
								: photo,
						),
					),
				)
				.catch((error) => {
					toast.error(dailyLogErrorMessage(error));
					setPhotos((current) =>
						current.map((photo) =>
							photo.key === key ? { ...photo, status: "error" } : photo,
						),
					);
				});
		}
	};

	const submit = (send: boolean) => {
		setTouched(true);
		if (invalid || uploading) return;
		save.mutate(send);
	};

	const contextIcons = {
		GEDUNG: <Building2 size={14} aria-hidden="true" />,
		DEPARTEMEN: <UsersRound size={14} aria-hidden="true" />,
		KEGIATAN: <CalendarDays size={14} aria-hidden="true" />,
	};

	return (
		<Page
			title={
				!logId
					? "Tulis berita acara"
					: isSubmitted
						? "Koreksi laporan"
						: "Sunting draf"
			}
			back={logId ? (`/berita-acara/${logId}` as Route) : "/berita-acara"}
		>
			<form
				id={formId}
				className="grid w-full max-w-[40rem] gap-5 min-[1200px]:mx-auto"
				noValidate
				onSubmit={(event) => {
					event.preventDefault();
					submit(true);
				}}
			>
				{isSubmitted && (
					<p className="rounded-xl bg-[var(--info-tint)] px-3 py-2 text-[var(--info)] text-sm leading-5">
						Laporan ini sudah terkirim. Koreksi akan tercatat di riwayat
						perubahan dan terlihat oleh pengawas.
					</p>
				)}

				<div className="flex items-start gap-3">
					<Avatar name={authorName} userId={userId} />
					<div className="grid min-w-0 flex-1 gap-1.5">
						<label htmlFor={`${formId}-summary`} className="sr-only">
							Ringkasan aktivitas
						</label>
						<Textarea
							id={`${formId}-summary`}
							rows={2}
							maxLength={DAILY_LOG_SUMMARY_MAX}
							placeholder="Apa aktivitas atau kejadian hari ini?"
							value={form.summary}
							aria-invalid={touched && Boolean(errors.summary)}
							aria-describedby={`${formId}-summary-hint`}
							onChange={(event) =>
								update({ summary: event.target.value.replace(/\n/g, " ") })
							}
							className="min-h-16 resize-none border-0 bg-transparent px-0 font-semibold text-base shadow-none focus-visible:ring-0 dark:bg-transparent"
						/>
						<p
							id={`${formId}-summary-hint`}
							className={cn(
								"text-xs",
								touched && errors.summary
									? "text-danger"
									: "text-text-secondary",
							)}
						>
							{touched && errors.summary
								? errors.summary
								: `${form.summary.length}/${DAILY_LOG_SUMMARY_MAX} · ringkasan tampil sebagai judul`}
						</p>
					</div>
				</div>

				<Field label="Uraian (opsional)" id={`${formId}-body`}>
					<Textarea
						id={`${formId}-body`}
						rows={5}
						maxLength={DAILY_LOG_BODY_MAX}
						placeholder="Ceritakan kronologi, siapa yang didampingi (tanpa data pribadi berlebihan), dan hasilnya."
						value={form.body}
						onChange={(event) => update({ body: event.target.value })}
					/>
				</Field>

				<section aria-labelledby={`${formId}-photos`} className="grid gap-2">
					<SectionLabel id={`${formId}-photos`}>
						Foto dokumentasi ({photos.length}/{opts.maxImages})
					</SectionLabel>
					{opts.attachmentsAvailable ? (
						<div className="bal-thumbs">
							{photos.map((photo, index) => (
								<div key={photo.key} className="bal-thumb">
									{photo.preview && (
										// biome-ignore lint/performance/noImgElement: local object URL preview
										<img src={photo.preview} alt={`Foto ${index + 1}`} />
									)}
									{photo.status !== "ready" && (
										<span className="bal-thumb-busy" role="status">
											{photo.status === "uploading" ? "Mengunggah…" : "Gagal"}
										</span>
									)}
									<button
										type="button"
										className="bal-thumb-remove"
										aria-label={`Hapus foto ${index + 1}`}
										onClick={() =>
											setPhotos((current) =>
												current.filter((item) => item.key !== photo.key),
											)
										}
									>
										<X size={16} aria-hidden="true" />
									</button>
								</div>
							))}
							{photos.length < opts.maxImages && (
								<button
									type="button"
									className="bal-thumb-add"
									onClick={() => fileInput.current?.click()}
								>
									<ImagePlus size={22} aria-hidden="true" />
									Tambah
								</button>
							)}
							<input
								ref={fileInput}
								type="file"
								accept="image/jpeg,image/png,image/webp"
								multiple
								hidden
								onChange={(event) => {
									addFiles(event.target.files);
									event.target.value = "";
								}}
							/>
						</div>
					) : (
						<p className="rounded-xl bg-surface-subtle px-3 py-2 text-sm text-text-secondary leading-5">
							Lampiran foto belum tersedia di server ini. Laporan tetap dapat
							dikirim tanpa foto.
						</p>
					)}
					<p className="text-text-secondary text-xs leading-5">
						Hindari foto yang memperlihatkan wajah atau data pribadi penghuni.
						Foto hanya untuk internal dan tidak otomatis dipublikasikan.
					</p>
				</section>

				<fieldset className="grid gap-2 border-0 p-0">
					<legend className="mb-2 font-semibold text-sm">Konteks</legend>
					<div className="n-chip-row">
						{(["GEDUNG", "DEPARTEMEN", "KEGIATAN"] as const).map((code) => (
							<button
								key={code}
								type="button"
								aria-pressed={form.contextType === code}
								className="n-chip"
								onClick={() => update({ contextType: code })}
							>
								{contextIcons[code]}
								{DAILY_LOG_CONTEXT_LABELS[code]}
							</button>
						))}
					</div>
					{form.contextType === "GEDUNG" && (
						<Select
							aria-label="Gedung"
							value={form.buildingId}
							onChange={(event) => update({ buildingId: event.target.value })}
						>
							{opts.buildings.map((building) => (
								<option key={building.id} value={building.id}>
									{building.name}
								</option>
							))}
						</Select>
					)}
					{form.contextType === "DEPARTEMEN" && (
						<Select
							aria-label="Departemen"
							value={form.departmentCode}
							onChange={(event) =>
								update({ departmentCode: event.target.value })
							}
						>
							{opts.departments.map((department) => (
								<option key={department.code} value={department.code}>
									Departemen {department.name}
								</option>
							))}
						</Select>
					)}
					{form.contextType === "KEGIATAN" &&
						(opts.events.length ? (
							<Select
								aria-label="Kegiatan"
								value={form.eventId}
								onChange={(event) => update({ eventId: event.target.value })}
							>
								{opts.events.map((event) => (
									<option key={event.id} value={event.id}>
										{event.title}
									</option>
								))}
							</Select>
						) : (
							<p className="text-danger text-sm">
								Belum ada kegiatan yang mengundangmu. Pilih Gedung atau
								Departemen.
							</p>
						))}
				</fieldset>

				<fieldset className="grid gap-2 border-0 p-0">
					<legend className="mb-2 font-semibold text-sm">
						Jenis aktivitas
					</legend>
					<div className="flex flex-wrap gap-2">
						{DAILY_LOG_ACTIVITY_TYPES.map((code) => (
							<button
								key={code}
								type="button"
								aria-pressed={form.activityType === code}
								className="n-chip"
								onClick={() => update({ activityType: code })}
							>
								{DAILY_LOG_ACTIVITY_LABELS[code]}
							</button>
						))}
					</div>
				</fieldset>

				<div className="grid gap-3 min-[420px]:grid-cols-2">
					<Field label="Tanggal aktivitas" id={`${formId}-date`}>
						<Input
							id={`${formId}-date`}
							type="date"
							required
							max={opts.today}
							value={form.activityDate}
							onChange={(event) => update({ activityDate: event.target.value })}
						/>
					</Field>
					<Field
						label="Lokasi"
						id={`${formId}-location`}
						hint={
							touched && errors.location ? (
								<span className="text-danger">{errors.location}</span>
							) : undefined
						}
					>
						<Input
							id={`${formId}-location`}
							maxLength={120}
							placeholder="mis. Lobi Gedung 3"
							value={form.location}
							aria-invalid={touched && Boolean(errors.location)}
							onChange={(event) => update({ location: event.target.value })}
						/>
					</Field>
				</div>

				<ListGroup label="Akses laporan">
					<ListRow
						leading={<Lock />}
						tone={form.isRestricted ? "danger" : "neutral"}
						title="Laporan terbatas"
						supporting="Hanya kamu dan pengawas (Pimpinan SR/KADEP) yang dapat melihat. Gunakan untuk kejadian sensitif."
						pressed={form.isRestricted}
						onClick={() => update({ isRestricted: !form.isRestricted })}
					/>
				</ListGroup>

				<div className="bal-compose-bar">
					{isSubmitted ? (
						<Button
							type="submit"
							className="h-12 flex-1"
							disabled={save.isPending || uploading}
						>
							{save.isPending ? "Menyimpan…" : "Simpan koreksi"}
						</Button>
					) : (
						<>
							<Button
								type="button"
								variant="outline"
								className="h-12 flex-1"
								disabled={save.isPending || uploading}
								onClick={() => submit(false)}
							>
								Simpan draf
							</Button>
							<Button
								type="submit"
								className="h-12 flex-1"
								disabled={save.isPending || uploading}
							>
								{save.isPending
									? "Mengirim…"
									: uploading
										? "Mengunggah foto…"
										: "Kirim laporan"}
							</Button>
						</>
					)}
				</div>
			</form>
		</Page>
	);
}
