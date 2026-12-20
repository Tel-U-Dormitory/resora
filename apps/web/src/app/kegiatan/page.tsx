"use client";

import {
	CalendarBlank,
	CalendarDots,
	CheckCircle,
	ClipboardText,
	Clock,
	ClockCounterClockwise,
	NotePencil,
	Plus,
	QrCode,
} from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ListRow } from "@resora/ui/components/list-row";
import { ScheduleRow } from "@resora/ui/components/schedule-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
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
import {
	formatExcuseKindLabel,
	formatTimingLabel,
} from "@/features/attendance/public";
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

interface AgendaEventItem {
	id: string;
	title: string;
	description?: string | null;
	status: string;
	startsAt: string | Date;
	endsAt?: string | Date | null;
}

function formatTimeDot(d: Date) {
	return d
		.toLocaleTimeString("id-ID", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
		})
		.replace(":", ".");
}

function formatScheduleMeta(
	startsInput: string | Date,
	endsInput?: string | Date | null,
) {
	const start = new Date(startsInput);
	const end = endsInput ? new Date(endsInput) : null;
	const day = start
		.toLocaleDateString("id-ID", { weekday: "short" })
		.replace(".", "")
		.slice(0, 3)
		.toUpperCase();
	const startTime = formatTimeDot(start);
	const endTime = end ? formatTimeDot(end) : null;
	const fullDate = start.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "short",
		year: "numeric",
	});
	const shortDate = start.toLocaleDateString("id-ID", {
		weekday: "long",
		day: "numeric",
		month: "short",
	});

	let durationLabel: string | null = null;
	if (end) {
		const diffMins = Math.round((end.getTime() - start.getTime()) / 60_000);
		if (diffMins > 0) {
			const hrs = Math.floor(diffMins / 60);
			const mins = diffMins % 60;
			if (hrs > 0 && mins > 0) durationLabel = `${hrs} jam ${mins} mnt`;
			else if (hrs > 0) durationLabel = `${hrs} jam`;
			else durationLabel = `${mins} mnt`;
		}
	}

	const now = new Date();
	const isSameDay =
		start.getFullYear() === now.getFullYear() &&
		start.getMonth() === now.getMonth() &&
		start.getDate() === now.getDate();
	const isOngoing =
		end !== null &&
		now.getTime() >= start.getTime() &&
		now.getTime() <= end.getTime();
	const relativeChip = isOngoing
		? "Berlangsung"
		: isSameDay
			? "Hari ini"
			: durationLabel;

	const dateShort = start.toLocaleDateString("id-ID", {
		day: "numeric",
		month: "short",
	});

	return {
		day,
		dateShort,
		timeRangeShort: endTime ? `${startTime}–${endTime}` : startTime,
		startTime,
		endTime,
		timeRange: endTime ? `${startTime}–${endTime} WIB` : `${startTime} WIB`,
		shortDate,
		fullDate,
		durationLabel,
		relativeChip,
		isOngoing,
	};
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
	const [expandedIds, setExpandedIds] = React.useState<Record<string, boolean>>(
		{},
	);
	const [selectedHistory, setSelectedHistory] =
		React.useState<HistoryDetailItem | null>(null);

	const canScan = hasPermission(access, "attendance.scan");
	const canSubmitExcuse = hasPermission(access, "excuse.submit");
	const canCreateInternal = hasPermission(access, "events.manage_internal");
	const canCreateEvent =
		canCreateInternal || hasPermission(access, "dt.manage");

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
	const allEvents = (
		(eventsQuery.data?.events ?? []) as AgendaEventItem[]
	).filter((ev) =>
		normalizedQuery
			? ev.title.toLowerCase().includes(normalizedQuery) ||
				(ev.description ?? "").toLowerCase().includes(normalizedQuery)
			: true,
	);

	// EISD exact grouping: Published (upcoming/active) -> Draft -> Sudah selesai
	const publishedEvents = allEvents.filter((ev) => ev.status === "PUBLISHED");
	const draftEvents = allEvents.filter((ev) => ev.status === "DRAFT");
	const completedEvents = allEvents.filter((ev) => ev.status === "CLOSED");

	const featuredEventId = publishedEvents[0]?.id ?? null;

	// Rincian kegiatan unggulan terbuka otomatis hanya di layar lebar; di HP tertutup agar ringkas.
	const [wide, setWide] = React.useState(false);
	React.useEffect(() => {
		setWide(window.matchMedia("(min-width: 768px)").matches);
	}, []);

	const isExpanded = (id: string) => {
		if (id in expandedIds) return Boolean(expandedIds[id]);
		return wide && id === featuredEventId;
	};

	const toggleExpanded = (id: string) => {
		setExpandedIds((prev) => {
			const current =
				id in prev ? Boolean(prev[id]) : wide && id === featuredEventId;
			return { ...prev, [id]: !current };
		});
	};

	const historyItems = (historyQuery.data?.items ?? []).filter((item) => {
		const matchesFilter =
			historyFilter === "ALL" || item.timingClass === historyFilter;
		const matchesSearch = normalizedQuery
			? item.event.title.toLowerCase().includes(normalizedQuery)
			: true;
		return matchesFilter && matchesSearch;
	});

	const renderAgendaRow = (
		ev: AgendaEventItem,
		kind: "published" | "draft" | "completed",
	) => {
		const meta = formatScheduleMeta(ev.startsAt, ev.endsAt);
		const actions = [
			kind === "published" && canScan && (
				<Button
					key="scan"
					variant="primary"
					size="sm"
					block
					leadingIcon={<QrCode size={16} weight="bold" />}
					onClick={() => router.push("/scan" as Route)}
				>
					Scan QR
				</Button>
			),
			kind === "published" && canSubmitExcuse && (
				<Button
					key="izin"
					variant="secondary"
					size="sm"
					block
					leadingIcon={<ClipboardText size={16} weight="bold" />}
					onClick={() => router.push(`/kegiatan/${ev.id}/izin` as Route)}
				>
					Izin
				</Button>
			),
			kind !== "published" && (
				<Button
					key="kelola"
					variant="primary"
					size="sm"
					block
					onClick={() =>
						router.push(
							(kind === "completed"
								? `/kegiatan/${ev.id}`
								: `/kegiatan/${ev.id}/ubah`) as Route,
						)
					}
				>
					{kind === "completed" ? "Lihat rekap" : "Kelola draf"}
				</Button>
			),
		].filter(Boolean);

		const infoTile =
			"grid size-9 shrink-0 place-items-center rounded-rs-md bg-[var(--rs-brand-tint)] text-[var(--rs-brand-ink)]";
		const details = (
			<div className="grid gap-3.5 rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)] backdrop-blur-xl">
				{kind === "published" && meta.isOngoing && (
					<Badge tone="success" className="justify-self-start">
						Sedang berlangsung
					</Badge>
				)}
				{ev.description && ev.description.trim().length > 0 && (
					<p className="rs-text-support line-clamp-3 text-[var(--rs-ink-muted)]">
						{ev.description}
					</p>
				)}
				<dl className="grid @min-[460px]/row:grid-cols-2 gap-2.5">
					<div className="flex items-center gap-3">
						<span aria-hidden="true" className={infoTile}>
							<CalendarBlank size={18} weight="bold" />
						</span>
						<div className="min-w-0">
							<dt className="rs-text-caption text-[var(--rs-ink-muted)]">
								Tanggal
							</dt>
							<dd className="rs-text-item text-[var(--rs-ink)]">
								{meta.fullDate}
							</dd>
						</div>
					</div>
					<div className="flex items-center gap-3">
						<span aria-hidden="true" className={infoTile}>
							<Clock size={18} weight="bold" />
						</span>
						<div className="min-w-0">
							<dt className="rs-text-caption text-[var(--rs-ink-muted)]">
								Waktu
							</dt>
							<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
								{meta.timeRange}
								{meta.durationLabel && (
									<span className="rs-text-meta text-[var(--rs-ink-muted)]">
										{" "}
										· {meta.durationLabel}
									</span>
								)}
							</dd>
						</div>
					</div>
				</dl>
				{actions.length > 0 && (
					<div className="grid auto-cols-fr grid-flow-col gap-2 border-[var(--rs-line)] border-t pt-3.5">
						{actions}
					</div>
				)}
			</div>
		);

		return (
			<ScheduleRow
				key={ev.id}
				data-testid={`agenda-item-${ev.id}`}
				date={ev.startsAt}
				title={ev.title}
				tone={
					kind === "published" ? "active" : kind === "draft" ? "draft" : "done"
				}
				meta={`${meta.timeRangeShort} WIB`}
				muted={kind === "completed"}
				onOpen={() => router.push(`/kegiatan/${ev.id}` as Route)}
				details={details}
				expanded={isExpanded(ev.id)}
				onExpandedChange={() => toggleExpanded(ev.id)}
			/>
		);
	};

	/** Grup agenda: kepala berwarna status + garis tebal sampai tepi isi kartu. */
	const renderGroup = (
		label: string,
		icon: React.ReactNode,
		toneClass: string,
		events: AgendaEventItem[],
		kind: "published" | "draft" | "completed",
	) =>
		events.length > 0 && (
			<section
				aria-label={`${label} (${events.length})`}
				className="flex flex-col"
			>
				<h3 className={cn("flex items-center gap-2 pb-1.5", toneClass)}>
					{icon}
					<span className="rs-text-eyebrow">{label}</span>
					<span className="rs-tabular rs-text-label">{events.length}</span>
					<span
						aria-hidden="true"
						className="ml-1 h-1 flex-1 rounded-rs-full bg-current opacity-30"
					/>
				</h3>
				{events.map((ev) => renderAgendaRow(ev, kind))}
			</section>
		);

	return (
		<div className="flex flex-col gap-5" data-testid="screen-KGT-01">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h1 className="rs-text-page-title text-[var(--rs-ink)]">
					Kegiatan
					<span className="rs-heading-dot" aria-hidden="true">
						.
					</span>
				</h1>
				{canCreateEvent && (
					<Button
						variant="primary"
						size="sm"
						leadingIcon={<Plus size={16} weight="bold" />}
						onClick={() =>
							router.push(
								(canCreateInternal
									? "/kegiatan/baru"
									: "/kegiatan/baru?cakupan=dt") as Route,
							)
						}
					>
						Buat kegiatan
					</Button>
				)}
			</div>

			{/* EISD `#schedule` / `#grading` controls row: reusable hold-glass Segmented + Search bar */}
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

				<SearchFilterBar
					ariaLabel="Cari kegiatan"
					placeholder="Cari nama kegiatan…"
					value={searchQuery}
					onValueChange={setSearchQuery}
					className="w-full sm:max-w-80"
					filter={
						segment === "riwayat"
							? {
									title: "Filter riwayat",
									description: "Saring catatan berdasarkan ketepatan hadir.",
									activeCount: historyFilter === "ALL" ? 0 : 1,
									onReset: () => setHistoryFilter("ALL"),
									content: (
										<div className="flex flex-col gap-2">
											<span className="rs-text-label text-[var(--rs-ink-muted)]">
												Status ketepatan
											</span>
											<div className="flex flex-wrap gap-2">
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
										</div>
									),
								}
							: undefined
					}
				/>
			</div>

			{/* EISD `#schedule` `.schedule-panel` Agenda list */}
			{segment === "agenda" && (
				<Card>
					<div className="mb-4 flex items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<h2 className="rs-text-card-title text-[var(--rs-ink)]">
								Agenda kegiatan
							</h2>
							<span className="rs-tabular rs-text-action inline-flex h-6.25 min-w-6.25 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] px-2 text-[var(--rs-brand-ink)]">
								{allEvents.length}
							</span>
						</div>
						<span className="rs-text-meta hidden text-[var(--rs-ink-muted)] sm:inline">
							Waktu mulai · WIB
						</span>
					</div>

					{eventsQuery.isLoading ? (
						<div className="flex flex-col gap-2">
							<SkeletonRow />
							<SkeletonRow />
							<SkeletonRow />
						</div>
					) : allEvents.length === 0 ? (
						<EmptyState
							illustration={<CalendarDots size={44} weight="duotone" />}
							title={
								normalizedQuery
									? "Kegiatan tidak ditemukan"
									: "Belum ada kegiatan terjadwal"
							}
							description={
								normalizedQuery
									? "Coba kata kunci lain untuk menemukan kegiatan yang dicari."
									: "Kegiatan yang mengundang kamu atau berada dalam lingkup kelola akan muncul di sini."
							}
						/>
					) : (
						<div className="flex flex-col gap-7">
							{renderGroup(
								"Aktif",
								<CalendarDots size={16} weight="fill" aria-hidden="true" />,
								"text-[var(--rs-nav-active-fg)]",
								publishedEvents,
								"published",
							)}
							{renderGroup(
								"Draf kegiatan",
								<NotePencil size={15} weight="fill" aria-hidden="true" />,
								"text-[var(--rs-warning-ink)]",
								draftEvents,
								"draft",
							)}
							{renderGroup(
								"Sudah selesai",
								<CheckCircle size={16} weight="fill" aria-hidden="true" />,
								"text-[var(--rs-success-ink)]",
								completedEvents,
								"completed",
							)}
						</div>
					)}
				</Card>
			)}

			{/* ABS-06: Riwayat kehadiran & izin */}
			{segment === "riwayat" && (
				<div className="flex flex-col gap-4" data-testid="screen-ABS-06">
					<Card>
						<div className="mb-4 flex items-center justify-between gap-2">
							<div className="flex items-center gap-2">
								<h2 className="rs-text-card-title text-[var(--rs-ink)]">
									Catatan kehadiran
								</h2>
								<span className="rs-tabular rs-text-action inline-flex h-6.25 min-w-6.25 items-center justify-center rounded-rs-full bg-[var(--rs-brand-tint)] px-2 text-[var(--rs-brand-ink)]">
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
							<div className="flex flex-col">
								{historyItems.map((item) => {
									const timing = formatTimingLabel(
										item.timingClass ?? item.presence,
									);
									const rowKey = item.attendanceId ?? item.event.id;
									const eventDate = item.attendanceAt ?? item.event.startsAt;
									const meta = formatScheduleMeta(eventDate);
									const methodLabel =
										item.source === "QR"
											? "Scan QR"
											: item.source === "MANUAL"
												? "Manual"
												: null;
									const tileTone =
										timing.tone === "success"
											? "active"
											: timing.tone === "warning"
												? "draft"
												: "done";
									return (
										<ScheduleRow
											key={rowKey}
											date={eventDate}
											tone={tileTone}
											muted={tileTone === "done"}
											title={item.event.title}
											status={<Badge tone={timing.tone}>{timing.label}</Badge>}
											meta={
												methodLabel
													? `${meta.startTime} WIB · ${methodLabel}`
													: `${meta.startTime} WIB`
											}
											openLabel="Detail"
											onOpen={() =>
												setSelectedHistory({
													id: rowKey,
													eventTitle: item.event.title,
													attendanceAt: item.attendanceAt,
													timingClass: item.timingClass,
													source: item.source,
													presence: item.presence,
												})
											}
										/>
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

					{canSubmitExcuse && (
						<Card>
							<CardHeader
								eyebrow="IZIN SAYA"
								title="Pengajuan izin kehadiran"
							/>
							<CardBody>
								{excusesQuery.isLoading ? (
									<SkeletonRow />
								) : (excusesQuery.data?.length ?? 0) === 0 ? (
									<p className="rs-text-support text-[var(--rs-ink-muted)]">
										Belum ada pengajuan izin yang kamu kirim.
									</p>
								) : (
									excusesQuery.data?.map((ex) => (
										<ListRow
											key={ex.id}
											title={ex.eventTitle}
											meta={`${formatExcuseKindLabel(ex.excuseKind)} · ${ex.reason}`}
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
					<Button variant="primary" onClick={() => setSelectedHistory(null)}>
						Tutup
					</Button>
				}
			>
				{selectedHistory && (
					<dl className="rs-text-support grid grid-cols-2 gap-3">
						<dt className="text-[var(--rs-ink-muted)]">Status ketepatan</dt>
						<dd className="rs-text-item text-[var(--rs-ink)]">
							{
								formatTimingLabel(
									selectedHistory.timingClass ?? selectedHistory.presence,
								).label
							}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Waktu hadir</dt>
						<dd className="rs-text-item rs-tabular text-[var(--rs-ink)]">
							{selectedHistory.attendanceAt
								? new Date(selectedHistory.attendanceAt).toLocaleString("id-ID")
								: "—"}
						</dd>
						<dt className="text-[var(--rs-ink-muted)]">Metode pencatatan</dt>
						<dd className="rs-text-item text-[var(--rs-ink)]">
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
