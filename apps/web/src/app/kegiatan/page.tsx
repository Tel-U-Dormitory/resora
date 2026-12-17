"use client";

import {
	CalendarDots,
	CaretRight,
	CheckCircle,
	Clock,
	ClockCounterClockwise,
	MagnifyingGlass,
	QrCode,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ListRow } from "@resora/ui/components/list-row";
import { Segmented } from "@resora/ui/components/segmented";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { cn } from "@resora/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { formatTimingLabel } from "@/features/attendance/public";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type KegiatanSegment = "agenda" | "riwayat";
type HistoryFilter = "ALL" | "ON_TIME" | "LATE";

interface HistoryDetailItem {
	id: string;
	eventTitle: string;
	attendanceAt: string | null;
	timingClass: string | null;
	source: string | null;
	presence: string;
}

function formatDayTile(dateInput: string | Date) {
	const d = new Date(dateInput);
	const day = d
		.toLocaleDateString("id-ID", { weekday: "short" })
		.replace(".", "")
		.slice(0, 3)
		.toUpperCase();
	const time = d
		.toLocaleTimeString("id-ID", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
		})
		.replace(":", ".");
	const fullDate = d.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "long",
	});
	return { day, time, fullDate };
}

function KegiatanContent() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { access } = useAccess();

	const initialSeg =
		searchParams.get("segmen") === "riwayat" ? "riwayat" : "agenda";
	const [segment, setSegment] = React.useState<KegiatanSegment>(initialSeg);
	const [searchQuery, setSearchQuery] = React.useState("");
	const [historyFilter, setHistoryFilter] =
		React.useState<HistoryFilter>("ALL");
	const [limit, setLimit] = React.useState(25);
	const [selectedHistory, setSelectedHistory] =
		React.useState<HistoryDetailItem | null>(null);

	const canScan = hasPermission(access, "attendance.scan");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");

	const eventsQuery = useQuery({
		...trpc.attendance.list.queryOptions({}),
		enabled: access.authenticated && segment === "agenda",
		retry: false,
	});

	const historyQuery = useQuery({
		...trpc.attendance.ownHistory.queryOptions({ limit, offset: 0 }),
		enabled: access.authenticated && segment === "riwayat",
		retry: false,
	});

	const excusesQuery = useQuery({
		...trpc.attendance.listMyExcuseRequests.queryOptions(),
		enabled: access.authenticated && segment === "riwayat" && canSubmitExcuse,
		retry: false,
	});

	const normalizedQuery = searchQuery.trim().toLowerCase();
	const allEvents = (eventsQuery.data?.events ?? []).filter((ev) =>
		normalizedQuery
			? ev.title.toLowerCase().includes(normalizedQuery)
			: true,
	);
	const activeEvents = allEvents.filter((ev) => ev.status !== "CLOSED");
	const completedEvents = allEvents.filter((ev) => ev.status === "CLOSED");

	const historyItems = (historyQuery.data?.items ?? []).filter((item) => {
		const matchesFilter =
			historyFilter === "ALL" || item.timingClass === historyFilter;
		const matchesSearch = normalizedQuery
			? item.event.title.toLowerCase().includes(normalizedQuery)
			: true;
		return matchesFilter && matchesSearch;
	});

	return (
		<div className="flex flex-col gap-5" data-testid="screen-KGT-01">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Kegiatan
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
				{canScan && (
					<Button
						variant="primary"
						size="sm"
						leadingIcon={<QrCode size={16} weight="bold" />}
						onClick={() => router.push("/scan" as Route)}
					>
						Scan
					</Button>
				)}
			</div>

			{/* EISD `#schedule` / `#grading` controls row: Segmented + Search bar */}
			<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
				<Segmented
					ariaLabel="Segmen kegiatan"
					value={segment}
					onValueChange={(next) => {
						setSegment(next);
						router.replace(
							(next === "riwayat"
								? "/kegiatan?segmen=riwayat"
								: "/kegiatan") as Route,
						);
					}}
					options={[
						{ value: "agenda", label: "Agenda" },
						{ value: "riwayat", label: "Riwayat" },
					]}
				/>

				<div className="relative w-full sm:max-w-72">
					<MagnifyingGlass
						size={15}
						weight="bold"
						aria-hidden="true"
						className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--rs-ink-subtle)]"
					/>
					<input
						type="search"
						aria-label="Cari kegiatan"
						placeholder="Cari nama kegiatan…"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						className="h-11 w-full rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] pr-4 pl-9 rs-text-footnote text-[var(--rs-ink)] placeholder:text-[var(--rs-field-placeholder)] transition-[border-color,box-shadow] duration-[var(--rs-dur-fast)] focus:border-[var(--rs-brand)] focus:outline-none focus:ring-2 focus:ring-[var(--rs-brand-tint-2)]"
					/>
				</div>
			</div>

			{/* EISD `#schedule` `.schedule-panel` Agenda list */}
			{segment === "agenda" && (
				<Card surface="solid" className="p-4 sm:p-5.5">
					<div className="mb-4 flex items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
								Agenda kegiatan
							</h2>
							<span className="rs-tabular inline-flex h-6.25 min-w-6.25 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] px-2 rs-text-caption font-bold text-[var(--rs-brand-ink)]">
								{allEvents.length}
							</span>
						</div>
						<span className="rs-text-footnote text-[var(--rs-ink-muted)]">
							Waktu mulai · WIB
						</span>
					</div>

					{eventsQuery.isLoading ? (
						<div className="flex flex-col gap-2">
							<SkeletonRow />
							<SkeletonRow />
						</div>
					) : allEvents.length === 0 ? (
						<EmptyState
							illustration={<CalendarDots size={44} weight="duotone" />}
							title="Belum ada kegiatan terjadwal"
							description="Kegiatan yang mengundang kamu atau berada dalam lingkup kelola akan muncul di sini."
						/>
					) : (
						<div className="flex flex-col gap-3">
							{/* Active & Published events — EISD `.schedule-item` */}
							{activeEvents.map((ev) => {
								const tile = formatDayTile(ev.startsAt);
								const isLive = ev.status === "PUBLISHED";
								return (
									<article
										key={ev.id}
										className={cn(
											"rounded-rs-lg border bg-[var(--rs-surface)] p-2.5 sm:p-3 transition-[border-color,background-color,box-shadow] duration-[var(--rs-dur-fast)]",
											isLive
												? "border-[var(--rs-brand)] ring-1 ring-[var(--rs-brand-tint-2)]"
												: "border-[var(--rs-line)] hover:bg-[var(--rs-surface-2)]",
										)}
									>
										<div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:gap-3.5">
											{/* EISD `.day-tile` */}
											<div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-rs-md bg-[var(--rs-surface-2)] text-center sm:size-16 sm:rounded-rs-lg">
												<span className="rs-text-caption font-bold text-[var(--rs-ink-muted)]">
													{tile.day}
												</span>
												<span className="rs-text-callout rs-tabular font-extrabold text-[var(--rs-ink)]">
													{tile.time}
												</span>
											</div>

											<div className="min-w-0">
												<div className="flex flex-wrap items-center gap-2">
													<h3 className="rs-text-headline truncate text-[var(--rs-ink)]">
														{ev.title}
													</h3>
													<Badge tone={isLive ? "info" : "warning"}>
														{isLive ? "Aktif" : "Draf"}
													</Badge>
												</div>
												<p className="mt-1 flex items-center gap-1.5 rs-text-footnote text-[var(--rs-ink-muted)]">
													<Clock size={14} weight="bold" aria-hidden="true" />
													<span className="truncate">{tile.fullDate}</span>
												</p>
											</div>

											{/* EISD `.row-open` pill button */}
											<div className="col-start-2 flex flex-wrap items-center gap-2 sm:col-start-auto">
												{canSubmitExcuse && isLive && (
													<button
														type="button"
														onClick={() =>
															router.push(`/kegiatan/${ev.id}/izin` as Route)
														}
														className="inline-flex min-h-8.5 cursor-pointer items-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface-2)] px-3.5 rs-text-footnote font-bold text-[var(--rs-ink-muted)] transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] hover:text-[var(--rs-brand-ink)] active:scale-[0.96]"
													>
														Ajukan izin
													</button>
												)}
												<button
													type="button"
													onClick={() =>
														router.push(`/kegiatan/${ev.id}` as Route)
													}
													className="inline-flex min-h-8.5 cursor-pointer items-center gap-1 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] pr-2.5 pl-3.5 rs-text-footnote font-bold text-[var(--rs-brand-ink)] transition-[background-color,border-color,transform] duration-[var(--rs-dur-press)] hover:border-[var(--rs-brand-tint-2)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.96]"
												>
													<span>Buka</span>
													<CaretRight
														size={13}
														weight="bold"
														aria-hidden="true"
													/>
												</button>
											</div>
										</div>
									</article>
								);
							})}

							{/* Completed events — EISD `SUDAH SELESAI` section */}
							{completedEvents.length > 0 && (
								<div className="mt-2 flex flex-col gap-2">
									<div className="flex items-center gap-2 px-1 py-1">
										<CheckCircle
											size={16}
											weight="fill"
											className="text-[var(--rs-success-ink)]"
											aria-hidden="true"
										/>
										<span className="rs-text-eyebrow text-[var(--rs-success-ink)]">
											SUDAH SELESAI
										</span>
									</div>
									{completedEvents.map((ev) => {
										const tile = formatDayTile(ev.startsAt);
										return (
											<article
												key={ev.id}
												className="rounded-rs-lg p-2.5 transition-colors hover:bg-[var(--rs-surface-2)] sm:p-3"
											>
												<div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:gap-3.5">
													<div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-rs-md bg-[var(--rs-surface-2)] text-center sm:size-16 sm:rounded-rs-lg">
														<span className="rs-text-caption font-bold text-[var(--rs-ink-subtle)]">
															{tile.day}
														</span>
														<span className="rs-text-callout rs-tabular font-extrabold text-[var(--rs-ink-muted)]">
															{tile.time}
														</span>
													</div>
													<div className="min-w-0">
														<div className="flex flex-wrap items-center gap-2">
															<h3 className="rs-text-headline truncate text-[var(--rs-ink-muted)]">
																{ev.title}
															</h3>
															<Badge tone="success">Selesai</Badge>
														</div>
														<p className="mt-1 flex items-center gap-1.5 rs-text-footnote text-[var(--rs-ink-subtle)]">
															<Clock
																size={14}
																weight="bold"
																aria-hidden="true"
															/>
															<span className="truncate">{tile.fullDate}</span>
														</p>
													</div>
													<div className="col-start-2 sm:col-start-auto">
														<button
															type="button"
															onClick={() =>
																router.push(`/kegiatan/${ev.id}` as Route)
															}
															className="inline-flex min-h-8.5 cursor-pointer items-center gap-1 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] pr-2.5 pl-3.5 rs-text-footnote font-bold text-[var(--rs-brand-ink)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.96]"
														>
															<span>Buka</span>
															<CaretRight
																size={13}
																weight="bold"
																aria-hidden="true"
															/>
														</button>
													</div>
												</div>
											</article>
										);
									})}
								</div>
							)}
						</div>
					)}
				</Card>
			)}

			{/* ABS-06: Riwayat kehadiran & izin — EISD `#grading` `.rubric-pupil-card` rows with 4px left status bar */}
			{segment === "riwayat" && (
				<div className="flex flex-col gap-4" data-testid="screen-ABS-06">
					<div className="flex flex-wrap items-center gap-2">
						<Chip
							selected={historyFilter === "ALL"}
							onSelectedChange={() => setHistoryFilter("ALL")}
						>
							Semua
						</Chip>
						<Chip
							selected={historyFilter === "ON_TIME"}
							onSelectedChange={() => setHistoryFilter("ON_TIME")}
						>
							Tepat waktu
						</Chip>
						<Chip
							selected={historyFilter === "LATE"}
							onSelectedChange={() => setHistoryFilter("LATE")}
						>
							Terlambat
						</Chip>
					</div>

					<Card surface="solid" className="p-4 sm:p-5.5">
						<div className="mb-3 flex items-center justify-between gap-2">
							<div className="flex items-center gap-2">
								<h2 className="rs-text-title-3 text-[var(--rs-ink)]">
									Catatan kehadiran
								</h2>
								<span className="rs-tabular inline-flex h-6.25 min-w-6.25 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] px-2 rs-text-caption font-bold text-[var(--rs-brand-ink)]">
									{historyItems.length}
								</span>
							</div>
						</div>

						{historyQuery.isLoading ? (
							<div className="flex flex-col gap-2">
								<SkeletonRow />
								<SkeletonRow />
							</div>
						) : historyItems.length === 0 ? (
							<EmptyState
								illustration={
									<ClockCounterClockwise size={44} weight="duotone" />
								}
								title="Belum ada riwayat kehadiran"
								description="Kehadiran kamu setelah memindai QR atau dicatat manual akan muncul di daftar ini."
							/>
						) : (
							<div className="flex flex-col gap-2">
								{historyItems.map((item) => {
									const timing = formatTimingLabel(
										item.timingClass ?? item.presence,
									);
									const rowKey = item.attendanceId ?? item.event.id;
									const barColor =
										timing.tone === "success"
											? "bg-[var(--rs-accent)]"
											: timing.tone === "warning"
												? "bg-[var(--rs-warning-ink)]"
												: "bg-[var(--rs-line-strong)]";
									return (
										<article
											key={rowKey}
											className="relative overflow-hidden rounded-rs-md bg-[var(--rs-surface-2)] transition-colors duration-[var(--rs-dur-fast)] hover:bg-[var(--rs-brand-tint)]"
										>
											{/* EISD 4px left status accent bar */}
											<span
												aria-hidden="true"
												className={cn(
													"absolute top-3 bottom-3 left-0 w-1 rounded-r-rs-xs",
													barColor,
												)}
											/>
											<button
												type="button"
												onClick={() =>
													setSelectedHistory({
														id: rowKey,
														eventTitle: item.event.title,
														attendanceAt: item.attendanceAt,
														timingClass: item.timingClass,
														source: item.source,
														presence: item.presence,
													})
												}
												className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 py-2.5 pr-3 pl-4.5 text-left transition-transform duration-[var(--rs-dur-press)] active:scale-[0.99]"
											>
												<div className="min-w-0 flex-1">
													<p className="rs-text-headline truncate text-[var(--rs-ink)]">
														{item.event.title}
													</p>
													<p className="rs-text-footnote rs-tabular mt-0.5 truncate text-[var(--rs-ink-muted)]">
														{item.attendanceAt
															? `${new Date(item.attendanceAt).toLocaleString("id-ID")} · ${item.source ?? "—"}`
															: `${new Date(item.event.startsAt).toLocaleString("id-ID")} · ${item.presence}`}
													</p>
												</div>
												<div className="flex shrink-0 items-center gap-2">
													<Badge tone={timing.tone}>{timing.label}</Badge>
													<CaretRight
														size={14}
														weight="bold"
														className="text-[var(--rs-ink-subtle)]"
														aria-hidden="true"
													/>
												</div>
											</button>
										</article>
									);
								})}
								{historyQuery.data?.nextOffset !== null &&
									historyQuery.data?.nextOffset !== undefined && (
										<div className="flex justify-center pt-3">
											<Button
												variant="secondary"
												size="sm"
												onClick={() => setLimit((prev) => prev + 25)}
											>
												Muat lagi
											</Button>
										</div>
									)}
							</div>
						)}
					</Card>

					{canSubmitExcuse ? (
						<Card surface="solid">
							<CardHeader eyebrow="IZIN SAYA" title="Pengajuan izin kehadiran" />
							<CardBody>
								{excusesQuery.isLoading ? (
									<SkeletonRow />
								) : (excusesQuery.data?.length ?? 0) === 0 ? (
									<p className="rs-text-callout text-[var(--rs-ink-muted)]">
										Belum ada pengajuan izin yang kamu kirim.
									</p>
								) : (
									excusesQuery.data?.map((ex) => (
										<ListRow
											key={ex.id}
											title={ex.eventTitle}
											meta={`${ex.excuseKind} · ${ex.reason}`}
											trailing={
												<Badge
													tone={
														ex.status === "APPROVED"
															? "success"
															: ex.status === "REJECTED"
																? "danger"
																: "warning"
													}
												>
													{ex.status === "APPROVED"
														? "Disetujui"
														: ex.status === "REJECTED"
															? "Ditolak"
															: "Menunggu"}
												</Badge>
											}
										/>
									))
								)}
							</CardBody>
						</Card>
					) : (
						<Card surface="solid">
							<CardHeader eyebrow="IZIN KEHADIRAN" title="Belum tersedia" />
							<CardBody>
								<p className="rs-text-callout text-[var(--rs-ink-muted)]">
									Pengajuan izin kehadiran di backend saat ini hanya terbuka
									untuk Senior Resident (dicatat di docs-impl/backlog.md).
								</p>
							</CardBody>
						</Card>
					)}
				</div>
			)}

			{/* ABS-07: Detail kehadiran saya — draggable compact/bottom sheet */}
			<Sheet
				open={selectedHistory !== null}
				onOpenChange={(open) => {
					if (!open) setSelectedHistory(null);
				}}
				side="compact"
				title={selectedHistory?.eventTitle ?? "Detail kehadiran"}
				description="Rincian catatan kehadiran kamu pada kegiatan ini."
				footer={
					<Button
						variant="primary"
						onClick={() => setSelectedHistory(null)}
					>
						Tutup
					</Button>
				}
			>
				{selectedHistory && (
					<dl className="grid grid-cols-2 gap-3 rs-text-callout">
						<dt className="text-[var(--rs-ink-muted)]">Status ketepatan</dt>
						<dd className="font-bold text-[var(--rs-ink)]">
							{
								formatTimingLabel(
									selectedHistory.timingClass ?? selectedHistory.presence,
								).label
							}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Waktu hadir</dt>
						<dd className="rs-tabular font-bold text-[var(--rs-ink)]">
							{selectedHistory.attendanceAt
								? new Date(selectedHistory.attendanceAt).toLocaleString("id-ID")
								: "—"}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Metode pencatatan</dt>
						<dd className="font-bold text-[var(--rs-ink)]">
							{selectedHistory.source === "QR"
								? "Scan QR"
								: selectedHistory.source === "MANUAL"
									? "Manual"
									: "—"}
						</dd>
					</dl>
				)}
			</Sheet>
		</div>
	);
}

export default function KegiatanPage() {
	return (
		<RouteGuard title="Kegiatan">
			<React.Suspense fallback={<SkeletonRow />}>
				<KegiatanContent />
			</React.Suspense>
		</RouteGuard>
	);
}
