"use client";

import {
	ArrowClockwise,
	FileVideo,
	ImageSquare,
	Paperclip,
	X,
} from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { ProgressBar } from "@resora/ui/components/gauge";
import { IconButton } from "@resora/ui/components/icon-button";
import { useMutation } from "@tanstack/react-query";
import * as React from "react";
import {
	EVIDENCE_ACCEPT,
	EVIDENCE_MAX_COUNT,
	prepareEvidence,
} from "@/features/attendance/evidence-upload";
import { putWithProgress } from "@/lib/unggah";
import { trpc } from "@/utils/trpc";
import type { PreparedEvidence } from "./evidence-upload";

type Status = "preparing" | "uploading" | "done" | "error";

export type EvidenceItem = {
	id: string;
	name: string;
	kind: "image" | "video";
	status: Status;
	progress: number;
	mediaId?: string;
	error?: string;
	prepared?: PreparedEvidence;
};

const messageOf = (error: unknown) =>
	error instanceof Error
		? error.message
		: "Unggahannya tersandung. Coba lagi, ya.";

/** Alur: kompres di perangkat → excuseUploadIntent → PUT ke R2 → completeExcuseUpload. */
export function useEvidenceUploads() {
	const [items, setItems] = React.useState<EvidenceItem[]>([]);
	const intent = useMutation(
		trpc.attendance.excuseUploadIntent.mutationOptions(),
	);
	const complete = useMutation(
		trpc.attendance.completeExcuseUpload.mutationOptions(),
	);

	const patch = React.useCallback(
		(id: string, next: Partial<EvidenceItem>) =>
			setItems((list) =>
				list.map((item) => (item.id === id ? { ...item, ...next } : item)),
			),
		[],
	);

	const upload = React.useCallback(
		async (id: string, prepared: PreparedEvidence) => {
			patch(id, { status: "uploading", progress: 0, error: undefined });
			try {
				const created = await intent.mutateAsync({
					contentType: prepared.contentType as never,
				});
				await putWithProgress(created.upload, prepared.blob, (fraction) =>
					patch(id, { progress: fraction }),
				);
				const media = await complete.mutateAsync({
					uploadIntentId: created.uploadIntentId,
				});
				patch(id, { status: "done", progress: 1, mediaId: media.mediaId });
			} catch (error) {
				patch(id, { status: "error", error: messageOf(error) });
			}
		},
		[complete, intent, patch],
	);

	const add = React.useCallback(
		async (files: FileList | File[]) => {
			const room = EVIDENCE_MAX_COUNT - items.length;
			for (const file of Array.from(files).slice(0, Math.max(0, room))) {
				const id = crypto.randomUUID();
				setItems((list) => [
					...list,
					{
						id,
						name: file.name,
						kind: file.type.startsWith("video/") ? "video" : "image",
						status: "preparing",
						progress: 0,
					},
				]);
				try {
					const prepared = await prepareEvidence(file);
					patch(id, { prepared, kind: prepared.kind });
					void upload(id, prepared);
				} catch (error) {
					patch(id, { status: "error", error: messageOf(error) });
				}
			}
		},
		[items.length, patch, upload],
	);

	const retry = React.useCallback(
		(id: string) => {
			const item = items.find((entry) => entry.id === id);
			if (item?.prepared) void upload(id, item.prepared);
		},
		[items, upload],
	);
	const remove = React.useCallback(
		(id: string) => setItems((list) => list.filter((item) => item.id !== id)),
		[],
	);

	return {
		items,
		add,
		retry,
		remove,
		mediaIds: items.flatMap((item) => (item.mediaId ? [item.mediaId] : [])),
		busy: items.some(
			(item) => item.status === "preparing" || item.status === "uploading",
		),
		hasError: items.some((item) => item.status === "error"),
		full: items.length >= EVIDENCE_MAX_COUNT,
	};
}

export function EvidenceUploader({
	uploads,
	error,
}: {
	uploads: ReturnType<typeof useEvidenceUploads>;
	error?: string | null;
}) {
	const inputRef = React.useRef<HTMLInputElement>(null);
	return (
		<div className="grid gap-2" data-testid="evidence-uploader">
			<div className="flex items-center justify-between gap-3">
				<span className="rs-text-label text-[var(--rs-ink)]">
					Bukti foto atau video
				</span>
				<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
					{uploads.items.length}/{EVIDENCE_MAX_COUNT}
				</span>
			</div>
			<input
				ref={inputRef}
				type="file"
				accept={EVIDENCE_ACCEPT}
				multiple
				hidden
				data-testid="evidence-input"
				aria-label="Pilih bukti"
				onChange={(event) => {
					if (event.target.files) void uploads.add(event.target.files);
					event.target.value = "";
				}}
			/>
			{uploads.items.length > 0 && (
				<ul className="grid gap-2">
					{uploads.items.map((item) => (
						<li
							key={item.id}
							className="grid grid-cols-1 gap-1.5 rounded-rs-md border border-[var(--rs-line)] bg-[var(--rs-surface-2)] p-3"
						>
							<div className="flex items-center gap-3">
								<span className="text-[var(--rs-ink-muted)]" aria-hidden="true">
									{item.kind === "video" ? (
										<FileVideo size={20} />
									) : (
										<ImageSquare size={20} />
									)}
								</span>
								<span className="rs-text-item min-w-0 flex-1 truncate text-[var(--rs-ink)]">
									{item.name}
								</span>
								{item.status === "error" && item.prepared && (
									<IconButton
										label="Coba unggah lagi"
										icon={<ArrowClockwise size={18} weight="bold" />}
										onClick={() => uploads.retry(item.id)}
									/>
								)}
								<IconButton
									label={`Hapus ${item.name}`}
									icon={<X size={18} weight="bold" />}
									disabled={item.status === "uploading"}
									onClick={() => uploads.remove(item.id)}
								/>
							</div>
							{(item.status === "uploading" || item.status === "preparing") && (
								<>
									<ProgressBar
										ariaLabel={`Progres unggah ${item.name}`}
										value={
											item.status === "preparing" ? 0 : item.progress * 100
										}
									/>
									<span className="rs-text-meta text-[var(--rs-ink-muted)]">
										{item.status === "preparing"
											? "Mengompres di perangkat…"
											: `Mengunggah ${Math.round(item.progress * 100)}%`}
									</span>
								</>
							)}
							{item.status === "done" && (
								<span className="rs-text-meta text-[var(--rs-success-ink)]">
									Terunggah
								</span>
							)}
							{item.status === "error" && (
								<span
									role="alert"
									className="rs-text-meta text-[var(--rs-danger-ink)]"
								>
									{item.error}
								</span>
							)}
						</li>
					))}
				</ul>
			)}
			<Button
				variant="secondary"
				leadingIcon={<Paperclip size={18} />}
				disabled={uploads.full}
				onClick={() => inputRef.current?.click()}
			>
				{uploads.items.length === 0 ? "Tambah bukti" : "Tambah lagi"}
			</Button>
			<p className="rs-text-meta text-[var(--rs-ink-muted)]">
				Foto dikompres otomatis. Video maksimal 60 detik dan 15 MB.
			</p>
			{error && (
				<p role="alert" className="rs-text-meta text-[var(--rs-danger-ink)]">
					{error}
				</p>
			)}
		</div>
	);
}
