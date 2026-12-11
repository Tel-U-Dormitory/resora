"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ExternalLink, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	eventErrorMessage,
	formatEventTime,
} from "@/components/event-feedback";
import { ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { formatBytes } from "./excuse-evidence";
import { EXCUSE_KIND_LABELS, excuseStatusMeta } from "./excuse-labels";

/**
 * Signed media URLs live 30 minutes on the server. Keep one copy for 20 minutes
 * and never refetch on focus, so a playing video never gets its source swapped.
 */
const DETAIL_STALE_MS = 20 * 60 * 1000;

function EvidenceMedia({
	media,
}: {
	media: {
		id: string;
		mediaKind: string;
		contentType: string;
		sizeBytes: number;
		url: string | null;
	};
}) {
	if (!media.url) {
		return (
			<p className="rounded-xl border border-border p-3 text-caption text-text-secondary">
				Bukti tidak dapat dimuat saat ini.
			</p>
		);
	}
	if (media.mediaKind === "VIDEO") {
		// Progressive streaming: with preload="metadata" the browser fetches only
		// the header, then requests further byte ranges (HTTP 206) while playing
		// or seeking, like YouTube's chunked delivery, instead of downloading the
		// whole file up front.
		return (
			<figure className="space-y-1">
				{/* biome-ignore lint/a11y/useMediaCaption: User-submitted evidence has no captions. */}
				<video
					controls
					playsInline
					preload="metadata"
					controlsList="nodownload"
					className="max-h-[60dvh] w-full rounded-xl bg-ink"
				>
					<source src={media.url} type={media.contentType} />
				</video>
				<figcaption className="text-caption text-text-secondary">
					Video · {formatBytes(media.sizeBytes)}
				</figcaption>
			</figure>
		);
	}
	return (
		<figure className="space-y-1">
			<a href={media.url} target="_blank" rel="noreferrer">
				{/* biome-ignore lint/performance/noImgElement: Short-lived signed URL. */}
				<img
					src={media.url}
					alt="Bukti izin"
					loading="lazy"
					decoding="async"
					className="max-h-[60dvh] w-full rounded-xl bg-surface-subtle object-contain"
				/>
			</a>
			<figcaption className="text-caption text-text-secondary">
				Foto · {formatBytes(media.sizeBytes)}
			</figcaption>
		</figure>
	);
}

export function ExcuseDetailSheet({
	excuseId,
	onOpenChange,
}: {
	excuseId: string | null;
	onOpenChange: (open: boolean) => void;
}) {
	const queryClient = useQueryClient();
	const [note, setNote] = useState("");
	const detail = useQuery({
		...trpc.attendance.excuseDetail.queryOptions({ excuseId: excuseId ?? "" }),
		enabled: Boolean(excuseId),
		staleTime: DETAIL_STALE_MS,
		refetchOnWindowFocus: false,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const review = useMutation({
		...trpc.attendance.reviewExcuseRequest.mutationOptions(),
		onSuccess: () => {
			toast.success("Verifikasi izin diperbarui.");
			setNote("");
			return Promise.all([
				queryClient.invalidateQueries({ queryKey: trpc.attendance.pathKey() }),
				queryClient.invalidateQueries({ queryKey: trpc.penilaian.pathKey() }),
			]);
		},
		onError: (err) => toast.error(eventErrorMessage(err)),
	});

	const data = detail.data;
	const meta = data ? excuseStatusMeta(data.status) : null;
	const canDecide = Boolean(data?.canReview && data.status === "PENDING");

	return (
		<BottomSheet
			open={Boolean(excuseId)}
			onOpenChange={(open) => {
				if (!open) setNote("");
				onOpenChange(open);
			}}
			title={data ? `Detail izin: ${data.userName}` : "Detail izin"}
			description={data?.eventTitle}
			footer={
				canDecide && data ? (
					<div className="space-y-2">
						<Input
							placeholder="Catatan verifikasi (opsional)…"
							value={note}
							disabled={review.isPending}
							onChange={(e) => setNote(e.target.value)}
						/>
						<div className="grid grid-cols-2 gap-2">
							<Button
								type="button"
								variant="outline"
								size="lg"
								disabled={review.isPending}
								leftIcon={<X className="size-4" aria-hidden="true" />}
								onClick={() =>
									review.mutate({
										excuseId: data.id,
										decision: "REJECTED",
										reviewNote: note.trim() || undefined,
									})
								}
							>
								Tolak
							</Button>
							<Button
								type="button"
								size="lg"
								loading={review.isPending}
								disabled={review.isPending}
								leftIcon={<Check className="size-4" aria-hidden="true" />}
								onClick={() =>
									review.mutate({
										excuseId: data.id,
										decision: "APPROVED",
										reviewNote: note.trim() || undefined,
									})
								}
							>
								Setujui
							</Button>
						</div>
					</div>
				) : undefined
			}
		>
			{detail.isLoading ? (
				<ListSkeleton rows={2} label="Memuat detail izin…" />
			) : detail.error || !data || !meta ? (
				<p role="alert" className="text-body text-danger">
					{detail.error
						? eventErrorMessage(detail.error)
						: "Detail izin tidak tersedia."}
				</p>
			) : (
				<div className="space-y-4">
					<dl className="grid gap-3 text-body sm:grid-cols-2">
						<div>
							<dt className="text-caption text-text-secondary">Status</dt>
							<dd>
								<StatusDot tone={meta.tone}>{meta.label}</StatusDot>
							</dd>
						</div>
						<div>
							<dt className="text-caption text-text-secondary">Jenis izin</dt>
							<dd>
								{EXCUSE_KIND_LABELS[data.excuseKind] ?? data.excuseKind}
								{data.category5k ? ` · ${data.category5k}` : ""}
							</dd>
						</div>
						<div>
							<dt className="text-caption text-text-secondary">Diajukan</dt>
							<dd>{formatEventTime(String(data.submittedAt))}</dd>
						</div>
						{data.reviewedAt && (
							<div>
								<dt className="text-caption text-text-secondary">
									Diverifikasi
								</dt>
								<dd>
									{formatEventTime(String(data.reviewedAt))}
									{data.reviewedByName ? ` · ${data.reviewedByName}` : ""}
								</dd>
							</div>
						)}
					</dl>
					<div>
						<p className="text-caption text-text-secondary">Alasan</p>
						<p className="whitespace-pre-line text-body text-foreground">
							{data.reason}
						</p>
					</div>
					{data.reviewNote && (
						<div>
							<p className="text-caption text-text-secondary">Catatan HCO</p>
							<p className="text-body text-foreground">{data.reviewNote}</p>
						</div>
					)}
					<div className="space-y-2">
						<p className="text-caption text-text-secondary">
							Bukti ({data.media.length})
						</p>
						{data.media.length === 0 ? (
							<p className="text-caption text-text-secondary">
								Tidak ada file bukti (pengajuan sebelum bukti wajib).
							</p>
						) : (
							data.media.map((media) => (
								<EvidenceMedia key={media.id} media={media} />
							))
						)}
						{data.evidenceUrl && (
							<a
								href={data.evidenceUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex items-center gap-1 text-caption text-primary underline"
							>
								<ExternalLink className="size-3.5" aria-hidden="true" />
								Tautan bukti tambahan
							</a>
						)}
					</div>
				</div>
			)}
		</BottomSheet>
	);
}
