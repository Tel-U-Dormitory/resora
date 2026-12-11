"use client";

import {
	type ExcuseMediaContentType,
	excuseMaxMediaBytes,
	excuseMaxMediaCount,
	excuseMaxVideoSeconds,
	excuseVideoTypes,
} from "@resora/api/modules/attendance/attendance.contracts";
import { ImageIcon, Paperclip, Video, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { eventErrorMessage } from "@/components/event-feedback";
import { Button } from "@/components/ui/button";
import {
	ImageUploadError,
	prepareImageForUpload,
	putToPresignedUrl,
} from "@/utils/image-upload";
import { trpcClient } from "@/utils/trpc";
import {
	compressVideoForUpload,
	VideoCompressError,
} from "@/utils/video-compress";

// Evidence images are only for verification: small and readable is enough.
const IMAGE_MAX_EDGE = 1280;
const IMAGE_QUALITY = 0.7;
/** Guard against reading huge raw camera files into the page. */
const RAW_VIDEO_MAX_BYTES = 400 * 1024 * 1024;

export type EvidenceKind = "IMAGE" | "VIDEO";

export type EvidenceItem = {
	key: string;
	name: string;
	kind: EvidenceKind;
	status: "processing" | "uploading" | "ready" | "error";
	progress: number;
	mediaId: string | null;
	previewUrl: string | null;
	sizeBytes: number | null;
	error: string | null;
};

export type ExistingEvidence = {
	id: string;
	mediaKind: string;
	sizeBytes: number;
};

const uploadErrorMessages: Record<string, string> = {
	EXCUSE_STORAGE_UNAVAILABLE:
		"Penyimpanan bukti sedang tidak tersedia. Coba beberapa saat lagi.",
	EXCUSE_MEDIA_INVALID:
		"File bukti tidak valid. Unggah foto (JPG/PNG/WebP) atau video (MP4/WebM/MOV) yang utuh.",
	EXCUSE_UPLOAD_EXPIRED: "Sesi unggah kedaluwarsa. Unggah ulang file Anda.",
	EXCUSE_UPLOAD_NOT_FOUND:
		"Sesi unggah tidak ditemukan. Unggah ulang file Anda.",
};

function uploadErrorMessage(error: unknown) {
	if (error instanceof ImageUploadError || error instanceof VideoCompressError)
		return error.message;
	if (error instanceof Error && uploadErrorMessages[error.message])
		return uploadErrorMessages[error.message] ?? error.message;
	return eventErrorMessage(error);
}

function videoContentType(file: File) {
	if ((excuseVideoTypes as readonly string[]).includes(file.type))
		return file.type;
	const lower = file.name.toLowerCase();
	if (lower.endsWith(".mp4") || lower.endsWith(".m4v")) return "video/mp4";
	if (lower.endsWith(".webm")) return "video/webm";
	if (lower.endsWith(".mov")) return "video/quicktime";
	return null;
}

function kindOf(file: File): EvidenceKind | null {
	if (file.type.startsWith("image/")) return "IMAGE";
	if (file.type.startsWith("video/") || videoContentType(file)) return "VIDEO";
	return null;
}

export function formatBytes(bytes: number) {
	if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
	return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** State and upload pipeline for the excuse evidence picker. */
export function useExcuseEvidence() {
	const [items, setItems] = useState<EvidenceItem[]>([]);
	const itemsRef = useRef(items);
	itemsRef.current = items;
	const queue = useRef<Promise<void>>(Promise.resolve());
	const urls = useRef(new Set<string>());

	useEffect(
		() => () => {
			for (const url of urls.current) URL.revokeObjectURL(url);
		},
		[],
	);

	const patch = useCallback((key: string, next: Partial<EvidenceItem>) => {
		setItems((prev) =>
			prev.map((item) => (item.key === key ? { ...item, ...next } : item)),
		);
	}, []);

	const process = useCallback(
		async (key: string, file: File, kind: EvidenceKind) => {
			try {
				let payload: Blob;
				let contentType: string;
				if (kind === "IMAGE") {
					payload = await prepareImageForUpload(file, "Foto bukti", {
						maxEdge: IMAGE_MAX_EDGE,
						quality: IMAGE_QUALITY,
					});
					contentType = "image/jpeg";
				} else {
					if (file.size > RAW_VIDEO_MAX_BYTES)
						throw new VideoCompressError(
							"Ukuran video terlalu besar untuk diproses. Gunakan video yang lebih pendek.",
						);
					const typed = videoContentType(file);
					const source =
						typed && typed !== file.type
							? new File([file], file.name, { type: typed })
							: file;
					const result = await compressVideoForUpload(source, {
						maxSeconds: excuseMaxVideoSeconds,
						maxBytes: excuseMaxMediaBytes,
						acceptedTypes: excuseVideoTypes,
						onProgress: (ratio) =>
							patch(key, { progress: Math.round(ratio * 100) }),
					});
					payload = result.blob;
					contentType = result.contentType;
				}
				const previewUrl = URL.createObjectURL(payload);
				urls.current.add(previewUrl);
				patch(key, {
					status: "uploading",
					progress: 100,
					previewUrl,
					sizeBytes: payload.size,
				});
				const intent = await trpcClient.attendance.excuseUploadIntent.mutate({
					contentType: contentType as ExcuseMediaContentType,
				});
				if (!(await putToPresignedUrl(intent.upload, payload)))
					throw new Error("Unggahan gagal. Periksa koneksi lalu coba lagi.");
				const media = await trpcClient.attendance.completeExcuseUpload.mutate({
					uploadIntentId: intent.uploadIntentId,
				});
				patch(key, { status: "ready", mediaId: media.mediaId });
			} catch (error) {
				patch(key, { status: "error", error: uploadErrorMessage(error) });
			}
		},
		[patch],
	);

	const addFiles = useCallback(
		(files: FileList | File[]) => {
			const slots = excuseMaxMediaCount - itemsRef.current.length;
			const accepted: { item: EvidenceItem; file: File }[] = [];
			const rejected: string[] = [];
			for (const file of Array.from(files)) {
				const kind = kindOf(file);
				if (!kind) {
					rejected.push(file.name);
					continue;
				}
				if (accepted.length >= slots) break;
				accepted.push({
					file,
					item: {
						key: crypto.randomUUID(),
						name: file.name,
						kind,
						status: "processing",
						progress: 0,
						mediaId: null,
						previewUrl: null,
						sizeBytes: null,
						error: null,
					},
				});
			}
			const added = accepted.map(({ item }) => item);
			itemsRef.current = [...itemsRef.current, ...added];
			setItems((prev) => [...prev, ...added]);
			// Process one file at a time: video compression is CPU heavy.
			for (const { item, file } of accepted) {
				queue.current = queue.current.then(() =>
					process(item.key, file, item.kind),
				);
			}
			return { rejected };
		},
		[process],
	);

	const remove = useCallback((key: string) => {
		setItems((prev) => {
			const target = prev.find((item) => item.key === key);
			if (target?.previewUrl) {
				URL.revokeObjectURL(target.previewUrl);
				urls.current.delete(target.previewUrl);
			}
			return prev.filter((item) => item.key !== key);
		});
	}, []);

	/** Start over, optionally with evidence already attached to a request. */
	const reset = useCallback((existing: ExistingEvidence[] = []) => {
		for (const url of urls.current) URL.revokeObjectURL(url);
		urls.current.clear();
		setItems(
			existing.map((media, index) => ({
				key: media.id,
				name: `Bukti ${index + 1}`,
				kind: media.mediaKind === "VIDEO" ? "VIDEO" : "IMAGE",
				status: "ready",
				progress: 100,
				mediaId: media.id,
				previewUrl: null,
				sizeBytes: media.sizeBytes,
				error: null,
			})),
		);
	}, []);

	const mediaIds = items.flatMap((item) =>
		item.status === "ready" && item.mediaId ? [item.mediaId] : [],
	);
	const busy = items.some(
		(item) => item.status === "processing" || item.status === "uploading",
	);
	return { items, addFiles, remove, reset, mediaIds, busy };
}

export type ExcuseEvidence = ReturnType<typeof useExcuseEvidence>;

export function ExcuseEvidencePicker({
	id,
	evidence,
	disabled = false,
}: {
	id: string;
	evidence: ExcuseEvidence;
	disabled?: boolean;
}) {
	const inputRef = useRef<HTMLInputElement>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const full = evidence.items.length >= excuseMaxMediaCount;

	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<label htmlFor={id} className="text-label">
					Bukti Foto / Video <span className="text-danger">*</span>
				</label>
				<span className="text-caption text-text-secondary tabular-nums">
					{evidence.items.length}/{excuseMaxMediaCount}
				</span>
			</div>
			<input
				ref={inputRef}
				id={id}
				type="file"
				accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,.mov"
				multiple
				className="sr-only"
				disabled={disabled || full}
				onChange={(event) => {
					const files = event.target.files;
					if (files?.length) {
						const { rejected } = evidence.addFiles(files);
						setNotice(
							rejected.length
								? `Dilewati (bukan foto/video): ${rejected.join(", ")}`
								: null,
						);
					}
					event.target.value = "";
				}}
			/>
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={disabled || full}
				leftIcon={<Paperclip className="size-4" aria-hidden="true" />}
				onClick={() => inputRef.current?.click()}
			>
				Tambah foto / video
			</Button>
			<p className="text-caption text-text-secondary">
				Wajib min. 1 file, maks. {excuseMaxMediaCount}. Video maks.{" "}
				{excuseMaxVideoSeconds} detik. File dikompres otomatis sebelum diunggah,
				jadi biarkan halaman tetap terbuka.
			</p>
			{notice && <p className="text-caption text-warning">{notice}</p>}
			{evidence.items.length > 0 && (
				<ul className="grid gap-2">
					{evidence.items.map((item) => (
						<li
							key={item.key}
							className="flex items-center gap-3 rounded-xl border border-border p-2"
						>
							<div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-subtle">
								{item.previewUrl && item.kind === "IMAGE" ? (
									// biome-ignore lint/performance/noImgElement: Local blob preview.
									<img
										src={item.previewUrl}
										alt=""
										className="size-full object-cover"
									/>
								) : item.kind === "VIDEO" ? (
									<Video className="size-5 text-text-secondary" aria-hidden />
								) : (
									<ImageIcon
										className="size-5 text-text-secondary"
										aria-hidden
									/>
								)}
							</div>
							<div className="min-w-0 flex-1">
								<p className="truncate text-foreground text-label">
									{item.name}
								</p>
								<p
									className={`text-caption ${item.status === "error" ? "text-danger" : "text-text-secondary"}`}
									aria-live="polite"
								>
									{item.status === "processing"
										? item.kind === "VIDEO"
											? `Mengompres video… ${item.progress}%`
											: "Mengompres foto…"
										: item.status === "uploading"
											? "Mengunggah…"
											: item.status === "error"
												? item.error
												: `Siap${item.sizeBytes ? ` · ${formatBytes(item.sizeBytes)}` : ""}`}
								</p>
								{item.status === "processing" && item.kind === "VIDEO" && (
									<div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-subtle">
										<div
											className="h-full bg-primary transition-[width]"
											style={{ width: `${item.progress}%` }}
										/>
									</div>
								)}
							</div>
							<button
								type="button"
								className="n-icon-btn shrink-0"
								aria-label={`Hapus ${item.name}`}
								disabled={
									disabled ||
									item.status === "processing" ||
									item.status === "uploading"
								}
								onClick={() => evidence.remove(item.key)}
							>
								<X className="size-4" aria-hidden="true" />
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
