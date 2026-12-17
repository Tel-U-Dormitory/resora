"use client";

import {
	ArrowSquareOut,
	Info,
	Megaphone,
	Trash,
} from "@phosphor-icons/react";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";
import { useAccess } from "./providers";

export interface AnnouncementsSheetProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	dismissedIds: ReadonlySet<string>;
	onDismiss: (id: string) => void;
	onDismissAll: (ids: readonly string[]) => void;
	onRestoreAll: () => void;
}

function formatRelativeTime(dateInput: string | Date): string {
	const d = new Date(dateInput);
	const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
	if (diffSec < 60) return "Baru saja";
	const diffMin = Math.floor(diffSec / 60);
	if (diffMin < 60) return `${diffMin} menit lalu`;
	const diffHr = Math.floor(diffMin / 60);
	if (diffHr < 24) return `${diffHr} jam lalu`;
	return d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

/**
 * EISD-exact `Notifikasi` compact floating sheet adapted for RESORA `Pengumuman`:
 * - Same `Sheet side="compact"` floating bottom-right glass card (desktop) / bottom sheet (mobile)
 * - Right-aligned `Hapus semua` (dismiss read locally) + optional `Kelola` link for broadcast managers
 * - Per-row circular info icon, scope chip + bold title, 2-line preview (tap to expand), relative time, and dismiss icon
 */
export function AnnouncementsSheet({
	open,
	onOpenChange,
	dismissedIds,
	onDismiss,
	onDismissAll,
	onRestoreAll,
}: AnnouncementsSheetProps) {
	const router = useRouter();
	const { access } = useAccess();
	const [expandedId, setExpandedId] = React.useState<string | null>(null);

	const canReadBroadcast = hasPermission(access, "broadcast.read");
	const canManageBroadcast = hasPermission(access, "broadcast.manage");

	const broadcastsQuery = useQuery({
		...trpc.broadcast.list.queryOptions({
			view: "ACTIVE",
			limit: 20,
			offset: 0,
		}),
		enabled: access.authenticated && canReadBroadcast && open,
		retry: false,
	});

	const allItems = broadcastsQuery.data?.items ?? [];
	const visibleItems = allItems.filter((item) => !dismissedIds.has(item.id));
	const hiddenCount = allItems.length - visibleItems.length;

	return (
		<Sheet
			open={open}
			onOpenChange={onOpenChange}
			side="compact"
			title="Pengumuman"
		>
			<div className="flex flex-col gap-2" data-testid="announcements-sheet-body">
				{/* EISD top utility strip: optional Kelola on left, Hapus semua on right */}
				<div className="flex items-center justify-between gap-2 pb-1">
					<div>
						{canManageBroadcast && (
							<button
								type="button"
								onClick={() => {
									onOpenChange(false);
									router.push("/pengumuman" as Route);
								}}
								className="inline-flex cursor-pointer items-center gap-1 rs-text-caption font-bold text-[var(--rs-brand-ink)] hover:underline"
							>
								<span>Kelola pengumuman</span>
							</button>
						)}
					</div>
					{visibleItems.length > 0 ? (
						<button
							type="button"
							data-testid="btn-dismiss-all-announcements"
							onClick={() => onDismissAll(visibleItems.map((i) => i.id))}
							className="inline-flex cursor-pointer items-center gap-1.5 rs-text-caption font-bold text-[var(--rs-brand-ink)] transition-opacity hover:opacity-80"
						>
							<Trash size={14} weight="bold" aria-hidden="true" />
							<span>Tandai dibaca semua</span>
						</button>
					) : hiddenCount > 0 ? (
						<button
							type="button"
							onClick={onRestoreAll}
							className="inline-flex cursor-pointer items-center gap-1 rs-text-caption font-bold text-[var(--rs-brand-ink)] hover:underline"
						>
							<span>Tampilkan semua ({hiddenCount})</span>
						</button>
					) : null}
				</div>

				{broadcastsQuery.isLoading ? (
					<div className="flex flex-col gap-2 py-2">
						<SkeletonRow />
						<SkeletonRow />
						<SkeletonRow />
					</div>
				) : visibleItems.length === 0 ? (
					<div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
						<span className="inline-flex size-12 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
							<Megaphone size={22} weight="duotone" aria-hidden="true" />
						</span>
						<p className="rs-text-headline text-[var(--rs-ink)]">
							{hiddenCount > 0
								? "Semua pengumuman sudah dibaca"
								: "Belum ada pengumuman aktif"}
						</p>
						<p className="rs-text-footnote max-w-64 text-[var(--rs-ink-muted)]">
							{hiddenCount > 0
								? "Pengumuman aktif yang sudah ditandai dibaca masih bisa ditampilkan lagi."
								: "Informasi resmi asrama yang aktif akan tampil di panel ini."}
						</p>
						{hiddenCount > 0 && (
							<button
								type="button"
								onClick={onRestoreAll}
								className="mt-1 inline-flex min-h-9 cursor-pointer items-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface-2)] px-4 rs-text-footnote font-bold text-[var(--rs-brand-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.96]"
							>
								Tampilkan lagi
							</button>
						)}
					</div>
				) : (
					<div className="flex flex-col divide-y divide-[var(--rs-line)]">
						{visibleItems.map((item) => {
							const isExpanded = expandedId === item.id;
							return (
								<article
									key={item.id}
									data-testid={`announcement-row-${item.id}`}
									className="flex items-start gap-3 py-3 first:pt-1 last:pb-1"
								>
									{/* EISD circular info icon */}
									<span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-rs-full border border-[var(--rs-brand-tint-2)] bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]">
										<Info size={15} weight="bold" aria-hidden="true" />
									</span>

									{/* Content area — tap to expand full message */}
									<button
										type="button"
										onClick={() =>
											setExpandedId(isExpanded ? null : item.id)
										}
										className="min-w-0 flex-1 cursor-pointer text-left"
									>
										<div className="flex flex-wrap items-center gap-1.5">
											<span className="inline-flex items-center rounded-rs-xs bg-[var(--rs-brand-tint)] px-1.5 py-0.5 rs-text-caption font-bold text-[var(--rs-brand-ink)]">
												ASRAMA
											</span>
											<h3 className="rs-text-callout font-bold text-[var(--rs-ink)]">
												{item.title}
											</h3>
										</div>
										<p
											className={
												isExpanded
													? "mt-1 rs-text-footnote whitespace-pre-line text-[var(--rs-ink-muted)]"
													: "mt-1 line-clamp-2 rs-text-footnote text-[var(--rs-ink-muted)]"
											}
										>
											{item.content}
										</p>
										{isExpanded && item.linkUrl && (
											<a
												href={item.linkUrl}
												target="_blank"
												rel="noopener noreferrer"
												onClick={(e) => e.stopPropagation()}
												className="mt-2 inline-flex items-center gap-1 rs-text-caption font-bold text-[var(--rs-brand-ink)] hover:underline"
											>
												<span>Buka tautan</span>
												<ArrowSquareOut
													size={13}
													weight="bold"
													aria-hidden="true"
												/>
											</a>
										)}
										<p className="mt-1.5 rs-text-caption text-[var(--rs-ink-subtle)]">
											{formatRelativeTime(item.publishedAt)} ·{" "}
											{item.creatorName}
										</p>
									</button>

									{/* EISD per-row dismiss icon */}
									<button
										type="button"
										aria-label={`Tandai dibaca: ${item.title}`}
										onClick={() => onDismiss(item.id)}
										className="mt-0.5 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-rs-full text-[var(--rs-ink-subtle)] transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] hover:text-[var(--rs-brand-ink)] active:scale-[0.94]"
									>
										<Trash size={15} weight="regular" aria-hidden="true" />
									</button>
								</article>
							);
						})}
					</div>
				)}
			</div>
		</Sheet>
	);
}
