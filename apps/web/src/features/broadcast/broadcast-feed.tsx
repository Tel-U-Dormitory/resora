"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { useQuery } from "@tanstack/react-query";
import {
	Archive,
	Bell,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronsDownUp,
	ExternalLink,
	Eye,
	History,
	Megaphone,
	MessageSquare,
	Pencil,
	Plus,
	Search,
} from "lucide-react";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { trpc } from "@/utils/trpc";
import { formatEventTime } from "../../components/event-feedback";
import { BroadcastDialog } from "./broadcast-dialog";
import {
	type Broadcast,
	type BroadcastAction,
	broadcastError,
	safeBroadcastLink,
} from "./broadcast-ui";

export default function BroadcastFeed({
	view,
	canManage,
	preview,
}: {
	view: "LATEST" | "ACTIVE" | "HISTORY";
	canManage: boolean;
	preview?: Array<
		Pick<
			Broadcast,
			"id" | "title" | "content" | "creatorName" | "publishedAt" | "expiresAt"
		>
	>;
}) {
	const previewItems =
		process.env.NODE_ENV === "production" ? undefined : preview;
	const synthetic = previewItems !== undefined;
	const [page, setPage] = useState(0);
	const [search, setSearch] = useState("");
	const [action, setAction] = useState<BroadcastAction | null>(null);
	const [deckExpanded, setDeckExpanded] = useState(false);
	const [visibleCount, setVisibleCount] = useState(3);
	const [pullY, setPullY] = useState(0);
	const [pulling, setPulling] = useState(false);
	const dragOrigin = useRef<{ x: number; y: number } | null>(null);
	const draggedMoved = useRef(false);
	const latest = useQuery({
		...trpc.broadcast.latest.queryOptions(),
		enabled: !synthetic && view === "LATEST",
		staleTime: 0,
		refetchOnMount: "always",
		placeholderData: undefined,
		meta: { errorHandledLocally: true },
	});
	const list = useQuery({
		...trpc.broadcast.list.queryOptions({
			view: view === "HISTORY" ? "HISTORY" : "ACTIVE",
			limit: view === "LATEST" ? Math.min(50, visibleCount) : 10,
			offset: view === "LATEST" ? 0 : page * 10,
		}),
		enabled: !synthetic && (view !== "LATEST" || deckExpanded),
		staleTime: 0,
		refetchOnMount: "always",
		placeholderData: undefined,
		meta: { errorHandledLocally: true },
	});
	const query = view === "LATEST" ? latest : list;
	const items = previewItems
		? previewItems.map((item) => ({
				...item,
				linkUrl: null,
				archivedAt: null,
				status: "ACTIVE" as const,
				canEdit: false,
				canArchive: false,
			}))
		: view === "LATEST"
			? deckExpanded
				? (list.data?.items?.slice(0, visibleCount) ?? latest.data?.slice(0, 3))
				: latest.data?.slice(0, 3)
			: list.data?.items;
	const keyword = search.trim().toLocaleLowerCase("id-ID");
	const displayed =
		view === "LATEST" || !keyword
			? items
			: items?.filter((item) =>
					[item.title, item.content, item.creatorName].some((value) =>
						value.toLocaleLowerCase("id-ID").includes(keyword),
					),
				);
	const ItemHeading = view === "LATEST" ? "h3" : "h2";
	const total = list.data?.total ?? 0;
	const lastPage = Math.max(0, Math.ceil(total / 10) - 1);
	useEffect(() => {
		if (view !== "LATEST" && list.data && page > lastPage) setPage(lastPage);
	}, [view, list.data, page, lastPage]);
	const heading =
		view === "LATEST"
			? "Pengumuman SR"
			: view === "HISTORY"
				? "Riwayat pengumuman"
				: "Inbox";
	return (
		<section
			className={
				view === "LATEST"
					? "space-y-3 rounded-2xl border border-border bg-surface p-4 sm:p-5"
					: "resora-page resora-inbox space-y-4"
			}
			aria-label={heading}
		>
			<div className="flex items-center justify-between gap-2">
				<div className="min-w-0 flex-1">
					{view === "LATEST" ? (
						<h2 className="truncate font-bold text-base">{heading}</h2>
					) : (
						<div className="space-y-0.5">
							<h1 className="font-bold text-xl tracking-tight sm:text-2xl">
								{heading}
							</h1>
							<p className="hidden text-muted-foreground text-xs sm:block">
								{view === "HISTORY"
									? "Arsip pengumuman kedaluwarsa dan yang diarsipkan."
									: "Informasi terbaru untuk Senior Resident."}
							</p>
						</div>
					)}
				</div>
				<div className="flex shrink-0 items-center gap-1.5">
					{view === "LATEST" && deckExpanded && Boolean(displayed?.length) && (
						<IconAction
							size="sm"
							label="Tampilkan ringkas"
							tooltip="Ciutkan"
							icon={<ChevronsDownUp size={15} aria-hidden="true" />}
							onClick={() => {
								setDeckExpanded(false);
								setVisibleCount(3);
								setPullY(0);
							}}
						/>
					)}
					{!synthetic &&
						canManage &&
						view === "ACTIVE" &&
						Boolean(displayed?.length) && (
							<Button
								size="sm"
								leftIcon={<Plus size={15} aria-hidden="true" />}
								onClick={() => setAction({ kind: "create" })}
							>
								Buat Pengumuman
							</Button>
						)}
					{!synthetic && (
						<Link
							className={
								view === "LATEST"
									? "focus-ring inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-lg px-2 font-semibold text-link text-xs hover:bg-surface-subtle hover:underline"
									: "focus-ring inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 font-semibold text-foreground text-xs hover:border-border-control hover:bg-surface-subtle"
							}
							href={
								view === "LATEST" || view === "HISTORY"
									? "/broadcasts"
									: "/broadcasts/history"
							}
						>
							{view === "ACTIVE" && <History size={14} aria-hidden="true" />}
							{view === "LATEST"
								? "Lihat Semua"
								: view === "HISTORY"
									? "Pengumuman aktif"
									: "Riwayat pengumuman"}
						</Link>
					)}
				</div>
			</div>
			{view !== "LATEST" && (Boolean(items?.length) || Boolean(keyword)) && (
				<div className="space-y-1">
					<Label htmlFor="inbox-search" className="sr-only">
						Cari di halaman ini
					</Label>
					<div className="relative">
						<Search
							size={15}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							id="inbox-search"
							type="search"
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							placeholder="Cari pengumuman…"
							aria-describedby="inbox-search-hint"
							className="rounded-xl pl-9"
						/>
					</div>
					<p id="inbox-search-hint" className="sr-only">
						Pencarian hanya mencakup maksimal 10 pengumuman di halaman yang
						sedang dibuka.
					</p>
				</div>
			)}

			{query.fetchStatus === "paused" && (
				<p role="status">
					Koneksi terputus. Informasi yang sudah dimuat bisa belum terbaru.
					Sambungkan internet untuk memperbarui.
				</p>
			)}
			{(!synthetic && query.isPending) ||
			(view !== "LATEST" && list.data && page > lastPage) ? (
				<p role="status">Memuat pengumuman…</p>
			) : !synthetic && query.isError ? (
				<div role="alert" className="space-y-3">
					<p>{broadcastError(query.error)}</p>
					<Button variant="outline" onClick={() => void query.refetch()}>
						Coba kembali
					</Button>
				</div>
			) : (
				<>
					{view !== "LATEST" && total > 0 && (
						<p role="status" className="text-muted-foreground text-xs">
							{keyword
								? `${displayed?.length ?? 0} hasil di halaman ini · `
								: ""}
							{total} pengumuman
						</p>
					)}
					{!displayed?.length ? (
						<Card>
							<CardContent className="p-3">
								<EmptyState
									variant="inbox"
									title={
										items?.length && keyword
											? "Tidak ada pengumuman yang cocok di halaman ini."
											: view === "HISTORY"
												? "Belum ada riwayat pengumuman."
												: "Belum ada pengumuman aktif."
									}
									description={
										items?.length && keyword
											? "Ubah kata kunci atau hapus pencarian untuk melihat semua pengumuman."
											: view === "HISTORY"
												? "Pengumuman yang kedaluwarsa atau diarsipkan akan tampil di sini."
												: !synthetic && canManage
													? "Mulai terbitkan pengumuman baru untuk seluruh Senior Resident."
													: "Informasi terbaru dari pengurus akan muncul di sini."
									}
									action={
										keyword ? (
											<Button variant="outline" onClick={() => setSearch("")}>
												Hapus pencarian
											</Button>
										) : (
											!synthetic &&
											canManage &&
											view !== "HISTORY" && (
												<Button
													leftIcon={<Plus size={15} aria-hidden="true" />}
													onClick={() => setAction({ kind: "create" })}
												>
													Buat Pengumuman
												</Button>
											)
										)
									}
								/>
							</CardContent>
						</Card>
					) : (
						<>
							<div
								className={
									view === "LATEST"
										? "resora-broadcast-deck"
										: "resora-inbox-list grid min-w-0 gap-2.5"
								}
								data-collapsed={
									view === "LATEST" && !deckExpanded ? "true" : undefined
								}
								data-pulling={pulling ? "true" : undefined}
								style={
									view === "LATEST" && !deckExpanded
										? ({ "--deck-pull": `${pullY}px` } as CSSProperties)
										: undefined
								}
								onPointerDown={
									view === "LATEST" && !deckExpanded
										? (event) => {
												if (event.pointerType === "touch" || event.button !== 0)
													return;
												dragOrigin.current = {
													x: event.clientX,
													y: event.clientY,
												};
												draggedMoved.current = false;
											}
										: undefined
								}
								onPointerMove={
									view === "LATEST" && !deckExpanded
										? (event) => {
												if (
													event.pointerType === "touch" ||
													!dragOrigin.current
												)
													return;
												const dy = event.clientY - dragOrigin.current.y;
												const dx = Math.abs(
													event.clientX - dragOrigin.current.x,
												);
												if (dy > 8 && dy > dx) {
													draggedMoved.current = true;
													setPulling(true);
													setPullY(Math.min(88, Math.round(dy * 0.65)));
												} else if (dy <= 0 && pulling) {
													setPullY(0);
												}
											}
										: undefined
								}
								onPointerUp={
									view === "LATEST" && !deckExpanded
										? (event) => {
												if (
													event.pointerType === "touch" ||
													!dragOrigin.current
												)
													return;
												dragOrigin.current = null;
												setPulling(false);
												if (pullY >= 28) setDeckExpanded(true);
												setPullY(0);
											}
										: undefined
								}
								onPointerCancel={
									view === "LATEST" && !deckExpanded
										? (event) => {
												if (event.pointerType === "touch") return;
												dragOrigin.current = null;
												draggedMoved.current = false;
												setPulling(false);
												setPullY(0);
											}
										: undefined
								}
								onTouchStart={
									view === "LATEST" && !deckExpanded
										? (event) => {
												const touch = event.touches[0];
												if (!touch) return;
												dragOrigin.current = {
													x: touch.clientX,
													y: touch.clientY,
												};
												draggedMoved.current = false;
											}
										: undefined
								}
								onTouchMove={
									view === "LATEST" && !deckExpanded
										? (event) => {
												const touch = event.touches[0];
												if (!touch || !dragOrigin.current) return;
												const dy = touch.clientY - dragOrigin.current.y;
												const dx = Math.abs(
													touch.clientX - dragOrigin.current.x,
												);
												if (dy > 8 && dy > dx) {
													draggedMoved.current = true;
													setPulling(true);
													setPullY(Math.min(88, Math.round(dy * 0.65)));
												} else if (dy <= 0 && pulling) {
													setPullY(0);
												}
											}
										: undefined
								}
								onTouchEnd={
									view === "LATEST" && !deckExpanded
										? () => {
												if (!dragOrigin.current) return;
												dragOrigin.current = null;
												setPulling(false);
												if (pullY >= 28) setDeckExpanded(true);
												setPullY(0);
											}
										: undefined
								}
								onTouchCancel={
									view === "LATEST" && !deckExpanded
										? () => {
												dragOrigin.current = null;
												draggedMoved.current = false;
												setPulling(false);
												setPullY(0);
											}
										: undefined
								}
							>
								{displayed?.map((item, index) => {
									const link = safeBroadcastLink(item.linkUrl);
									const ToneIcon =
										index % 3 === 1
											? Bell
											: index % 3 === 2
												? MessageSquare
												: Megaphone;
									if (view === "LATEST") {
										return (
											<Card
												key={item.id}
												role={!deckExpanded ? "button" : undefined}
												tabIndex={!deckExpanded ? 0 : undefined}
												aria-expanded={!deckExpanded ? false : undefined}
												aria-label={
													!deckExpanded
														? "Buka 3 pengumuman teratas"
														: undefined
												}
												onClick={
													!deckExpanded
														? () => {
																if (draggedMoved.current) {
																	draggedMoved.current = false;
																	return;
																}
																setDeckExpanded(true);
															}
														: undefined
												}
												onKeyDown={
													!deckExpanded
														? (event) => {
																if (
																	event.key === "Enter" ||
																	event.key === " "
																) {
																	event.preventDefault();
																	setDeckExpanded(true);
																}
															}
														: undefined
												}
												className={`resora-broadcast-card min-w-0 ${!deckExpanded ? "cursor-pointer" : ""}`}
											>
												<CardContent className="flex flex-col gap-2.5 p-3.5 sm:p-4">
													<div className="flex items-start gap-3">
														<span
															className="resora-broadcast-badge"
															data-tone={index % 3}
															aria-hidden="true"
														>
															<ToneIcon size={16} aria-hidden="true" />
														</span>
														<div className="min-w-0 flex-1 space-y-0.5">
															<ItemHeading className="line-clamp-1 font-bold text-foreground text-sm leading-snug">
																{item.title}
															</ItemHeading>
															{deckExpanded ? (
																<p className="truncate text-[11px] text-muted-foreground">
																	Oleh {item.creatorName} ·{" "}
																	{formatEventTime(item.publishedAt)}
																</p>
															) : (
																<p className="line-clamp-1 text-muted-foreground text-xs">
																	{item.content}
																</p>
															)}
														</div>
													</div>
													{deckExpanded && (
														<>
															<p className="line-clamp-3 whitespace-pre-wrap break-words text-muted-foreground text-xs leading-relaxed">
																{item.content}
															</p>
															<div className="flex items-center justify-between gap-2 border-border/60 border-t pt-2">
																<span className="min-w-0 truncate text-[11px] text-muted-foreground">
																	Berlaku s/d {formatEventTime(item.expiresAt)}
																</span>
																<div className="flex shrink-0 items-center gap-0.5">
																	{synthetic ? (
																		<details className="w-full">
																			<summary className="focus-ring min-h-9 cursor-pointer rounded-lg border border-border px-3 py-1.5 text-xs">
																				Baca selengkapnya
																			</summary>
																			<p className="mt-2 whitespace-pre-wrap text-xs">
																				{item.content}
																			</p>
																		</details>
																	) : (
																		<IconAction
																			size="sm"
																			tone="primary"
																			label={`Baca selengkapnya ${item.title}`}
																			tooltip="Baca selengkapnya"
																			icon={
																				<Eye size={14} aria-hidden="true" />
																			}
																			onClick={() =>
																				setAction({
																					kind: "detail",
																					id: item.id,
																				})
																			}
																		/>
																	)}
																	{link && (
																		<a
																			href={link}
																			target="_blank"
																			rel="noopener noreferrer"
																			aria-label={`Informasi tambahan ${item.title}`}
																			title="Buka tautan tambahan"
																			data-resora-icon-action=""
																			className="focus-ring inline-flex size-8 items-center justify-center rounded-lg text-link hover:bg-surface-subtle"
																		>
																			<ExternalLink
																				size={14}
																				aria-hidden="true"
																			/>
																		</a>
																	)}
																	{item.status === "ACTIVE" && item.canEdit && (
																		<IconAction
																			size="sm"
																			label={`Edit ${item.title}`}
																			tooltip="Edit pengumuman"
																			icon={
																				<Pencil size={14} aria-hidden="true" />
																			}
																			onClick={() =>
																				setAction({
																					kind: "edit",
																					id: item.id,
																				})
																			}
																		/>
																	)}
																	{item.status === "ACTIVE" &&
																		item.canArchive && (
																			<IconAction
																				size="sm"
																				tone="danger"
																				label={`Arsipkan ${item.title}`}
																				tooltip="Arsipkan pengumuman"
																				icon={
																					<Archive
																						size={14}
																						aria-hidden="true"
																					/>
																				}
																				onClick={() =>
																					setAction({
																						kind: "archive",
																						id: item.id,
																					})
																				}
																			/>
																		)}
																</div>
															</div>
														</>
													)}
												</CardContent>
											</Card>
										);
									}
									return (
										<Card key={item.id} className="resora-hit-card min-w-0">
											<CardContent className="flex min-w-0 flex-col gap-2.5">
												<div className="flex items-start gap-3">
													<span
														className="resora-broadcast-badge"
														data-tone={index % 3}
														aria-hidden="true"
													>
														<ToneIcon size={18} aria-hidden="true" />
													</span>
													<div className="min-w-0 flex-1 space-y-0.5">
														<div className="flex items-center justify-between gap-2">
															<ItemHeading className="truncate font-bold text-foreground text-sm">
																{item.title}
															</ItemHeading>
															{view === "HISTORY" && (
																<span className="shrink-0 rounded-full bg-surface-subtle px-2 py-0.5 font-medium text-[11px] text-muted-foreground">
																	{item.archivedAt
																		? "Diarsipkan"
																		: "Kedaluwarsa"}
																</span>
															)}
														</div>
														<p className="truncate text-muted-foreground text-xs">
															{item.creatorName} ·{" "}
															{formatEventTime(item.publishedAt)}
														</p>
													</div>
												</div>
												<p className="line-clamp-2 whitespace-pre-line break-words text-muted-foreground text-xs [overflow-wrap:anywhere]">
													{item.content}
												</p>
												<div className="sr-only">
													<p>
														Berlaku hingga: {formatEventTime(item.expiresAt)}
													</p>
													{item.archivedAt && (
														<p>
															Diarsipkan: {formatEventTime(item.archivedAt)}
														</p>
													)}
												</div>
												<div className="flex flex-wrap items-center justify-between gap-2 border-border border-t pt-2">
													<div className="flex flex-wrap items-center gap-1.5">
														{synthetic ? (
															<details className="w-full">
																<summary className="focus-ring min-h-9 cursor-pointer rounded-lg border border-border px-3 py-1.5 text-xs">
																	Baca selengkapnya
																</summary>
																<p className="mt-2 whitespace-pre-wrap text-xs">
																	{item.content}
																</p>
															</details>
														) : (
															<Button
																size="sm"
																variant="ghost"
																className="resora-hit-target"
																leftIcon={<Eye size={14} aria-hidden="true" />}
																onClick={() =>
																	setAction({ kind: "detail", id: item.id })
																}
															>
																Baca Selengkapnya
															</Button>
														)}
														{link && (
															<a
																href={link}
																target="_blank"
																rel="noopener noreferrer"
																className="focus-ring inline-flex h-8 items-center gap-1 rounded-lg px-2 font-semibold text-link text-xs hover:bg-surface-subtle"
															>
																<ExternalLink size={13} aria-hidden="true" />
																Tautan
															</a>
														)}
													</div>
													{view !== "HISTORY" &&
														item.status === "ACTIVE" &&
														(item.canEdit || item.canArchive) && (
															<div className="flex items-center gap-0.5">
																{item.canEdit && (
																	<IconAction
																		size="sm"
																		label={`Edit ${item.title}`}
																		tooltip="Edit"
																		icon={
																			<Pencil size={15} aria-hidden="true" />
																		}
																		onClick={() =>
																			setAction({ kind: "edit", id: item.id })
																		}
																	/>
																)}
																{item.canArchive && (
																	<IconAction
																		size="sm"
																		tone="danger"
																		label={`Arsipkan ${item.title}`}
																		tooltip="Arsipkan"
																		icon={
																			<Archive size={15} aria-hidden="true" />
																		}
																		onClick={() =>
																			setAction({
																				kind: "archive",
																				id: item.id,
																			})
																		}
																	/>
																)}
															</div>
														)}
												</div>
											</CardContent>
										</Card>
									);
								})}
							</div>
							{view === "LATEST" &&
								deckExpanded &&
								!synthetic &&
								(list.data?.total ?? 0) > displayed.length &&
								displayed.length < 50 && (
									<div className="flex justify-center pt-1">
										<button
											type="button"
											disabled={list.isFetching}
											onClick={() =>
												setVisibleCount((count) => Math.min(50, count + 3))
											}
											className="focus-ring inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-surface-subtle px-3.5 font-semibold text-muted-foreground text-xs transition-colors hover:border-border-control hover:bg-surface hover:text-foreground disabled:opacity-50"
										>
											<ChevronDown size={14} aria-hidden="true" />
											<span>
												{list.isFetching
													? "Memuat pengumuman…"
													: (list.data?.total ?? 0) - displayed.length >= 3
														? "Tampilkan 3 lainnya"
														: `Tampilkan ${(list.data?.total ?? 0) - displayed.length} lainnya`}
											</span>
										</button>
									</div>
								)}
							{view === "LATEST" && !synthetic && canManage && (
								<div className="flex justify-center pt-1">
									<IconAction
										size="md"
										label="Buat Pengumuman"
										tooltip="Buat Pengumuman"
										className="rounded-full bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover hover:text-white"
										icon={<Plus size={18} aria-hidden="true" />}
										onClick={() => setAction({ kind: "create" })}
									/>
								</div>
							)}
						</>
					)}
					{view !== "LATEST" && total > 0 && (
						<nav
							aria-label="Halaman pengumuman"
							className="flex items-center justify-between gap-2"
						>
							<span className="whitespace-nowrap text-muted-foreground text-xs tabular-nums">
								Halaman {Math.min(page, lastPage) + 1} dari {lastPage + 1}
							</span>
							<div className="flex items-center gap-1">
								<IconAction
									size="sm"
									label="Halaman sebelumnya"
									tooltip="Sebelumnya"
									disabled={page === 0 || query.isFetching}
									icon={<ChevronLeft size={16} aria-hidden="true" />}
									onClick={() => {
										setPage(page - 1);
										setSearch("");
									}}
								/>
								<IconAction
									size="sm"
									label="Halaman berikutnya"
									tooltip="Berikutnya"
									disabled={page >= lastPage || query.isFetching}
									icon={<ChevronRight size={16} aria-hidden="true" />}
									onClick={() => {
										setPage(page + 1);
										setSearch("");
									}}
								/>
							</div>
						</nav>
					)}
				</>
			)}
			{action && (
				<BroadcastDialog
					key={`${action.kind}-${action.kind === "create" ? "new" : action.id}`}
					action={action}
					onClose={() => setAction(null)}
					onAction={setAction}
					readOnly={view === "HISTORY"}
				/>
			)}
		</section>
	);
}
