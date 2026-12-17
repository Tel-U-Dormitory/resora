"use client";

import { Check, Circle, Loader2, TriangleAlert, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type UploadItemStatus =
	| "queued"
	| "preparing"
	| "sending"
	| "verifying"
	| "showing"
	| "done"
	| "failed";

/** `percent` is this file's real progress, 0..100, reported by the uploader. */
export type UploadQueueItem = {
	name: string;
	status: UploadItemStatus;
	percent: number;
};

const STATUS_LABEL: Record<UploadItemStatus, string> = {
	queued: "Menunggu",
	preparing: "Menyiapkan file",
	sending: "Mengirim",
	verifying: "Diverifikasi server",
	showing: "Menampilkan di galeri",
	done: "Selesai",
	failed: "Gagal",
};

const isFinished = (status: UploadItemStatus) =>
	status === "done" || status === "failed";
const isActive = (status: UploadItemStatus) =>
	!isFinished(status) && status !== "queued";

function StatusIcon({ status }: { status: UploadItemStatus }) {
	switch (status) {
		case "done":
			return (
				<Check
					size={16}
					aria-hidden="true"
					className="zoom-in-50 fade-in animate-in text-success duration-300"
				/>
			);
		case "failed":
			return (
				<TriangleAlert
					size={16}
					aria-hidden="true"
					className="zoom-in-50 fade-in animate-in text-danger duration-300"
				/>
			);
		case "preparing":
		case "sending":
		case "verifying":
		case "showing":
			return (
				<Loader2
					size={16}
					aria-hidden="true"
					className="animate-spin text-primary motion-reduce:animate-none"
				/>
			);
		default:
			return (
				<Circle
					size={16}
					aria-hidden="true"
					className="text-muted-foreground/60"
				/>
			);
	}
}

/**
 * Live queue for a multi-file media upload. The bar is the average of each
 * file's real progress: bytes sent while sending, then fixed steps for server
 * verification and for the item actually appearing in the gallery (100%).
 */
export function CmsUploadQueue({
	items,
	noun,
	onRetry,
	onDismiss,
}: {
	items: UploadQueueItem[];
	noun: string;
	/** Re-sends the files that failed; shown once the queue has finished. */
	onRetry?: () => void;
	onDismiss?: () => void;
}) {
	const total = items.length;
	if (total === 0) return null;
	const finished = items.filter((item) => isFinished(item.status)).length;
	const failed = items.filter((item) => item.status === "failed").length;
	const active = items.find((item) => isActive(item.status));
	const percent = Math.round(
		items.reduce(
			(sum, item) => sum + (isFinished(item.status) ? 100 : item.percent),
			0,
		) / total,
	);
	const complete = finished === total;

	return (
		<section
			aria-label={`Antrean unggah ${noun}`}
			className="space-y-3 rounded-xl border border-border bg-surface p-4"
		>
			<div className="flex items-center gap-3">
				<span
					aria-hidden="true"
					className={cn(
						"flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full",
						complete
							? failed
								? "bg-danger-tint text-danger"
								: "bg-success-tint text-success"
							: "bg-primary-tint text-primary-text",
					)}
				>
					{complete ? (
						failed ? (
							<TriangleAlert size={20} />
						) : (
							<Check size={20} className="zoom-in-50 animate-in duration-300" />
						)
					) : (
						<Upload size={20} className="animate-upload-rise" />
					)}
				</span>
				<div className="min-w-0 flex-1">
					<p role="status" className="truncate font-medium text-body">
						{complete
							? `${total - failed} dari ${total} ${noun} terunggah`
							: `Mengunggah ${Math.min(finished + 1, total)} dari ${total}…`}
					</p>
					<p className="truncate text-caption text-muted-foreground">
						{active
							? `${STATUS_LABEL[active.status]} · ${active.name}`
							: complete
								? "Sudah tampil di galeri"
								: "Menyiapkan…"}
					</p>
				</div>
				<span className="text-caption text-muted-foreground tabular-nums">
					{percent}%
				</span>
			</div>

			<div
				role="progressbar"
				aria-label={`Kemajuan unggah ${noun}`}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={percent}
				className="h-2 overflow-hidden rounded-full bg-muted"
			>
				<div
					className={cn(
						"h-full rounded-full transition-[width] duration-200 ease-out motion-reduce:transition-none",
						failed && complete ? "bg-warning" : "bg-primary",
						!complete &&
							"animate-shimmer bg-[length:200%_100%] bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.45),transparent)] bg-primary",
					)}
					style={{ width: `${percent}%` }}
				/>
			</div>

			{complete && failed > 0 && (onRetry || onDismiss) && (
				<div className="flex flex-wrap justify-end gap-2">
					{onDismiss && (
						<Button variant="ghost" size="sm" onClick={onDismiss}>
							Tutup
						</Button>
					)}
					{onRetry && (
						<Button variant="outline" size="sm" onClick={onRetry}>
							Coba lagi ({failed})
						</Button>
					)}
				</div>
			)}

			{total > 1 && (
				<ul className="max-h-40 space-y-1 overflow-y-auto">
					{items.map((item, index) => (
						<li
							key={`${index}-${item.name}`}
							className={cn(
								"flex items-center gap-2 rounded-lg px-2 py-1 text-caption transition-colors duration-300",
								isActive(item.status) && "bg-primary-tint/50",
							)}
						>
							<StatusIcon status={item.status} />
							<span className="min-w-0 flex-1 truncate">{item.name}</span>
							<span className="shrink-0 text-muted-foreground tabular-nums">
								{STATUS_LABEL[item.status]}
								{isActive(item.status) && ` ${item.percent}%`}
							</span>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
