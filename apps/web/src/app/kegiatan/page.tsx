"use client";

import {
	CalendarDots,
	CaretDown,
	CaretRight,
	CheckCircle,
	Clock,
	ClockCounterClockwise,
	MagnifyingGlass,
	NotePencil,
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
		end !== null && now.getTime() >= start.getTime() && now.getTime() <= end.getTime();
	const relativeChip = isOngoing
		? "Berlangsung"
		: isSameDay
			? "Hari ini"
			: durationLabel;

	return {
		day,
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

	const isExpanded = (id: string) => {
		if (id in expandedIds) return Boolean(expandedIds[id]);
		return id === featuredEventId;
	};

	const toggleExpanded = (id: string) => {
		setExpandedIds((prev) => {
			const current = id in prev ? Boolean(prev[id]) : id === featuredEventId;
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
		const expanded = isExpanded(ev.id);
		const isFeatured = kind === "published";

		return (
			<article
				key={ev.id}
				data-testid={`agenda-item-${ev.id}`}
				className={cn(
					"rounded-rs-xl transition-[background-color,box-shadow] duration-[var(--rs-dur-fast)]",
					isFeatured
						? "bg-[var(--rs-surface-2)] p-3 sm:p-4"
						: "p-2.5 hover:bg-[var(--rs-surface-2)] sm:p-3",
				)}
			>
				<div className="grid grid-cols-[56px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[64px_minmax(0,1fr)_auto] sm:gap-4">
					{/* EISD `.day-tile` (64x64 desktop, 56x56 mobile) */}
					<div
						className={cn(
							"flex size-14 shrink-0 flex-col items-center justify-center rounded-rs-lg text-center sm:size-16",
							isFeatured
								? "bg-[var(--rs-surface)] shadow-[var(--rs-shadow-nav-pill)]"
								: "bg-[var(--rs-surface-2)]",
						)}
					>
						<span
							className={cn(
								"rs-text-caption font-bold tracking-wide",
								kind === "completed"
									? "text-[var(--rs-ink-subtle)]"
									: "text-[var(--rs-ink-muted)]",
							)}
						>
							{meta.day}
						</span>
						<span
							className={cn(
								"rs-text-headline rs-tabular leading-tight font-extrabold",
								kind === "completed"
									? "text-[var(--rs-ink-muted)]"
									: "text-[var(--rs-ink)]",
							)}
						>
							{meta.startTime}
						</span>
					</div>

					{/* Event title + status badge + schedule clock subtitle */}
					<div className="min-w-0">
						<div className="flex flex-wrap items-center gap-2">
							<h3
								className={cn(
									"rs-text-headline truncate",
									kind === "completed"
										? "text-[var(--rs-ink)]"
										: "text-[var(--rs-ink)]",
								)}
							>
								{ev.title}
							</h3>
							{kind === "published" && (
								<Badge tone={meta.isOngoing ? "success" : "info"}>
									{meta.isOngoing ? "Berlangsung" : "Aktif"}
								</Badge>
							)}
							{kind === "draft" && <Badge tone="warning">Draf</Badge>}
							{kind === "completed" && (
								<Badge tone="success" showDot={false}>
									<span className="inline-flex items-center gap-1">
										<CheckCircle size={13} weight="fill" aria-hidden="true" />
										<span>Selesai</span>
									</span>
								</Badge>
							)}
						</div>

						<div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 rs-text-footnote text-[var(--rs-ink-muted)]">
							<span className="inline-flex min-w-0 items-center gap-1.5">
								<Clock
									size={14}
									weight="bold"
									className="shrink-0 text-[var(--rs-ink-subtle)]"
									aria-hidden="true"
								/>
								<span className="truncate">
									{meta.shortDate} · {meta.timeRange}
								</span>
							</span>
							{meta.relativeChip && kind !== "completed" && (
								<span className="inline-flex items-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] px-2.5 py-0.5 rs-text-caption font-semibold text-[var(--rs-ink-muted)]">
									{meta.relativeChip}
								</span>
							)}
						</div>
					</div>

					{/* EISD `.row-open` pill (`Buka ›`) + circular expand toggle (`⌄`) */}
					<div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
						<button
							type="button"
							onClick={() => router.push(`/kegiatan/${ev.id}` as Route)}
							className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] pr-2.5 pl-3.5 rs-text-footnote font-bold text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-nav-pill)] transition-[background-color,border-color,transform] duration-[var(--rs-dur-press)] hover:border-[var(--rs-brand-tint-2)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.96]"
						>
							<span>Buka</span>
							<CaretRight size={13} weight="bold" aria-hidden="true" />
						</button>
						<button
							type="button"
							aria-expanded={expanded}
							aria-label={
								expanded
									? `Sembunyikan rincian ${ev.title}`
									: `Lihat rincian ${ev.title}`
							}
							onClick={() => toggleExpanded(ev.id)}
							className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] text-[var(--rs-ink-muted)] shadow-[var(--rs-shadow-nav-pill)] transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] hover:text-[var(--rs-brand-ink)] active:scale-[0.94]"
						>
							<CaretDown
								size={15}
								weight="bold"
								aria-hidden="true"
								className={cn(
									"transition-transform duration-[var(--rs-dur-fast)] ease-[var(--rs-ease-standard)]",
									expanded && "rotate-180",
								)}
							/>
						</button>
					</div>
				</div>

				{/* EISD `.schedule-sub` frosted inner strip (expanded by default on featured active event, toggleable on all) */}
				{expanded && (
					<div className="mt-3 flex flex-col gap-3 rounded-rs-lg border border-[var(--rs-line)] bg-[var(--rs-surface)] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
						<div className="flex flex-wrap items-center gap-2">
							{kind === "published" && canScan && (
								<button
									type="button"
									onClick={() => router.push("/scan" as Route)}
									className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] px-3.5 rs-text-footnote font-bold text-[var(--rs-ink)] shadow-[var(--rs-shadow-nav-pill)] transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] hover:text-[var(--rs-brand-ink)] active:scale-[0.96]"
								>
									<QrCode size={15} weight="bold" aria-hidden="true" />
									<span>Scan QR</span>
								</button>
							)}
							{kind === "published" && canSubmitExcuse && (
								<button
									type="button"
									onClick={() =>
										router.push(`/kegiatan/${ev.id}/izin` as Route)
									}
									className="inline-flex min-h-9 cursor-pointer items-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] px-3.5 rs-text-footnote font-bold text-[var(--rs-ink)] shadow-[var(--rs-shadow-nav-pill)] transition-[background-color,color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] hover:text-[var(--rs-brand-ink)] active:scale-[0.96]"
								>
									Ajukan izin
								</button>
							)}
							{kind !== "published" && (
								<button
									type="button"
									onClick={() => router.push(`/kegiatan/${ev.id}` as Route)}
									className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] px-3.5 rs-text-footnote font-bold text-[var(--rs-brand-ink)] shadow-[var(--rs-shadow-nav-pill)] transition-[background-color,transform] duration-[var(--rs-dur-press)] hover:bg-[var(--rs-brand-tint)] active:scale-[0.96]"
								>
									<span>
										{kind === "completed"
											? "Lihat rekap kehadiran"
											: "Kelola draf"}
									</span>
									<CaretRight size={13} weight="bold" aria-hidden="true" />
								</button>
							)}
						</div>

						<div className="min-w-0 flex-1 sm:max-w-[66%]">
							<div className="flex items-center gap-1.5 rs-text-eyebrow text-[var(--rs-ink-muted)]">
								<CalendarDots size={13} weight="bold" aria-hidden="true" />
								<span>RINCIAN KEGIATAN</span>
							</div>
							{ev.description && ev.description.trim().length > 0 && (
								<p className="mt-1 line-clamp-2 rs-text-footnote text-[var(--rs-ink-muted)]">
									{ev.description}
								</p>
							)}
							<div className="mt-2 flex flex-wrap items-center gap-1.5">
								<span className="inline-flex items-center gap-1.5 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface-2)] px-2.5 py-1 rs-text-caption text-[var(--rs-ink)]">
									<span className="font-bold text-[var(--rs-brand-ink)]">
										Tanggal
									</span>
									<span>{meta.fullDate}</span>
								</span>
								<span className="inline-flex items-center gap-1.5 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface-2)] px-2.5 py-1 rs-text-caption text-[var(--rs-ink)]">
									<span className="font-bold text-[var(--rs-brand-ink)]">
										Waktu
									</span>
									<span className="rs-tabular">{meta.timeRange}</span>
								</span>
								{meta.durationLabel && (
									<span className="inline-flex items-center gap-1.5 rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface-2)] px-2.5 py-1 rs-text-caption text-[var(--rs-ink)]">
										<span className="font-bold text-[var(--rs-brand-ink)]">
											Durasi
										</span>
										<span>{meta.durationLabel}</span>
									</span>
								)}
							</div>
						</div>
					</div>
				)}
			</article>
		);
	};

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
				<Card surface="solid" className="p-4 sm:p-6">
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
						<div className="flex flex-col gap-3">
							{/* Active / Published events */}
							{publishedEvents.map((ev) => renderAgendaRow(ev, "published"))}

							{/* Draft events (for managers/HCO/KADEP) */}
							{draftEvents.length > 0 && (
								<div className="mt-2 flex flex-col gap-1.5">
									<div className="flex items-center gap-2 px-1 py-1.5">
										<NotePencil
											size={15}
											weight="fill"
											className="text-[var(--rs-warning-ink)]"
											aria-hidden="true"
										/>
										<span className="rs-text-eyebrow text-[var(--rs-warning-ink)]">
											DRAF KEGIATAN
										</span>
										<span className="rs-tabular rs-text-caption font-bold text-[var(--rs-ink-subtle)]">
											{draftEvents.length}
										</span>
									</div>
									<div className="flex flex-col divide-y divide-[var(--rs-line)]">
										{draftEvents.map((ev) => (
											<div key={ev.id} className="py-1 first:pt-0 last:pb-0">
												{renderAgendaRow(ev, "draft")}
											</div>
										))}
									</div>
								</div>
							)}

							{/* Completed events — EISD `SUDAH SELESAI` section */}
							{completedEvents.length > 0 && (
								<div className="mt-2 flex flex-col gap-1.5">
									<div className="flex items-center gap-2 px-1 py-1.5">
										<CheckCircle
											size={16}
											weight="fill"
											className="text-[var(--rs-success-ink)]"
											aria-hidden="true"
										/>
										<span className="rs-text-eyebrow text-[var(--rs-success-ink)]">
											SUDAH SELESAI
										</span>
										<span className="rs-tabular rs-text-caption font-bold text-[var(--rs-ink-subtle)]">
											{completedEvents.length}
										</span>
									</div>
									<div className="flex flex-col divide-y divide-[var(--rs-line)]">
										{completedEvents.map((ev) => (
											<div key={ev.id} className="py-1 first:pt-0 last:pb-0">
												{renderAgendaRow(ev, "completed")}
											</div>
										))}
									</div>
								</div>
							)}
						</div>
					)}
				</Card>
			)}

			{/* ABS-06: Riwayat kehadiran & izin — EISD `#grading` rows with 4px left status bar & day tile */}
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

					<Card surface="solid" className="p-4 sm:p-6">
						<div className="mb-4 flex items-center justify-between gap-2">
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
							<div className="flex flex-col gap-2.5">
								{historyItems.map((item) => {
									const timing = formatTimingLabel(
										item.timingClass ?? item.presence,
									);
									const rowKey = item.attendanceId ?? item.event.id;
									const meta = formatScheduleMeta(
										item.attendanceAt ?? item.event.startsAt,
									);
									const barColor =
										timing.tone === "success"
											? "bg-[var(--rs-accent)]"
											: timing.tone === "warning"
												? "bg-[var(--rs-warning-ink)]"
												: "bg-[var(--rs-line-strong)]";
									const methodLabel =
										item.source === "QR"
											? "Scan QR"
											: item.source === "MANUAL"
												? "Manual"
												: item.presence;
									return (
										<article
											key={rowKey}
											className="relative overflow-hidden rounded-rs-lg bg-[var(--rs-surface-2)] transition-colors duration-[var(--rs-dur-fast)] hover:bg-[var(--rs-brand-tint)]"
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
												className="flex min-h-18 w-full cursor-pointer items-center justify-between gap-3 py-3 pr-3.5 pl-4.5 text-left transition-transform duration-[var(--rs-dur-press)] active:scale-[0.99]"
											>
												<div className="flex min-w-0 flex-1 items-center gap-3">
													<div className="hidden size-12 shrink-0 flex-col items-center justify-center rounded-rs-md bg-[var(--rs-surface)] text-center shadow-[var(--rs-shadow-nav-pill)] sm:flex">
														<span className="rs-text-caption font-bold text-[var(--rs-ink-muted)]">
															{meta.day}
														</span>
														<span className="rs-text-footnote rs-tabular font-extrabold text-[var(--rs-ink)]">
															{meta.startTime}
														</span>
													</div>
													<div className="min-w-0 flex-1">
														<p className="rs-text-headline truncate text-[var(--rs-ink)]">
															{item.event.title}
														</p>
														<p className="rs-text-footnote rs-tabular mt-0.5 truncate text-[var(--rs-ink-muted)]">
															{meta.shortDate} · {meta.startTime} WIB ·{" "}
															{methodLabel}
														</p>
													</div>
												</div>
												<div className="flex shrink-0 items-center gap-2">
													<Badge tone={timing.tone}>{timing.label}</Badge>
													<span className="inline-flex size-8 items-center justify-center rounded-rs-full border border-[var(--rs-line)] bg-[var(--rs-surface)] text-[var(--rs-brand-ink)]">
														<CaretRight
															size={13}
															weight="bold"
															aria-hidden="true"
														/>
													</span>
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
