"use client";

// Thumbnail and paging pieces shared by the media gallery and the media picker.
import { Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

export type CmsMediaKind = "IMAGE" | "VIDEO";

export type CmsMediaItem = {
	mediaId: string;
	previewUrl: string | null;
	width: number;
	height: number;
	sizeBytes: number;
	durationSeconds: number | null;
	createdAt: Date | string;
};

export function formatBytes(bytes: number) {
	return bytes < 1024 * 1024
		? `${Math.max(1, Math.round(bytes / 1024))} KB`
		: `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

export function formatDuration(seconds: number | null) {
	if (!seconds) return "";
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Technical facts of an asset; CMS media has no stored title. */
export function mediaCaption(kind: CmsMediaKind, item: CmsMediaItem) {
	return [
		kind === "IMAGE"
			? `${item.width}×${item.height}`
			: formatDuration(item.durationSeconds),
		formatBytes(item.sizeBytes),
	]
		.filter(Boolean)
		.join(" · ");
}

/** Starts true once the element is near the viewport (or at once without IO). */
function useNearViewport<T extends Element>() {
	const ref = useRef<T>(null);
	const [near, setNear] = useState(false);
	useEffect(() => {
		const node = ref.current;
		if (!node || near) return;
		if (typeof IntersectionObserver === "undefined") {
			setNear(true);
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setNear(true);
					observer.disconnect();
				}
			},
			{ rootMargin: "200px" },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [near]);
	return { ref, near };
}

export function MediaThumb({
	kind,
	url,
}: {
	kind: CmsMediaKind;
	url: string | null;
}) {
	// Keyed by URL: a refreshed URL gets a fresh try instead of a stuck error.
	const [failedUrl, setFailedUrl] = useState<string | null>(null);
	const failed = failedUrl !== null && failedUrl === url;
	const setFailed = (_: boolean) => setFailedUrl(url);
	// Videos fetch part of the file just to show a frame: only when scrolled near.
	const { ref, near } = useNearViewport<HTMLSpanElement>();
	return (
		<span ref={ref} className="relative block aspect-video bg-surface-subtle">
			{!url || failed ? (
				<span className="flex h-full items-center justify-center px-2 text-center text-caption text-muted-foreground">
					{url ? "File tidak ditemukan di penyimpanan" : "Tanpa pratinjau"}
				</span>
			) : kind === "IMAGE" ? (
				// Private signed URL, stable for 30 minutes, so the browser caches it.
				// biome-ignore lint/performance/noImgElement: private signed preview
				<img
					src={url}
					alt=""
					loading="lazy"
					decoding="async"
					className="h-full w-full object-cover"
					onError={() => setFailed(true)}
				/>
			) : (
				<>
					{near && (
						<video
							src={url}
							preload="metadata"
							muted
							playsInline
							tabIndex={-1}
							aria-hidden="true"
							className="pointer-events-none h-full w-full object-cover"
							onError={() => setFailed(true)}
						/>
					)}
					<span className="absolute inset-0 flex items-center justify-center">
						<span className="flex size-10 items-center justify-center rounded-full bg-black/60 text-white">
							<Play size={18} aria-hidden="true" />
						</span>
					</span>
				</>
			)}
		</span>
	);
}

export function MediaPager({
	page,
	totalPages,
	onPage,
}: {
	page: number;
	totalPages: number;
	onPage: (page: number) => void;
}) {
	if (totalPages <= 1) return null;
	return (
		<nav
			aria-label="Halaman media"
			className="flex items-center justify-between gap-3 pt-3 text-body"
		>
			<span className="text-muted-foreground tabular-nums">
				Halaman {page + 1} dari {totalPages}
			</span>
			<div className="flex gap-2">
				<Button
					variant="outline"
					size="sm"
					disabled={page === 0}
					onClick={() => onPage(page - 1)}
				>
					Sebelumnya
				</Button>
				<Button
					variant="outline"
					size="sm"
					disabled={page + 1 >= totalPages}
					onClick={() => onPage(page + 1)}
				>
					Berikutnya
				</Button>
			</div>
		</nav>
	);
}
