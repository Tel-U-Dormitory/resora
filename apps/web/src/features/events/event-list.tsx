"use client";

import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	BarChart3,
	CalendarDays,
	ChevronLeft,
	ChevronRight,
	ClipboardList,
	History,
	Plus,
	RotateCcw,
	Search,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { AppBarAction, Fab, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { trpc } from "@/utils/trpc";
import {
	eventErrorMessage,
	formatEventSchedule,
	StatusBadge,
} from "../../components/event-feedback";
import { DeletedDraftHistory } from "./event-admin-history";

const visibilityFilters = [
	["NON_ARCHIVED", "Semua nonarsip"],
	["VISIBLE", "Ditampilkan"],
	["HIDDEN", "Disembunyikan"],
	["ARCHIVED", "Diarsipkan"],
] as const;

export default function EventList({
	canReadPoints = false,
	canCreateRegistration = false,
	canViewRegistrationHistory = false,
}: {
	canReadPoints?: boolean;
	canCreateRegistration?: boolean;
	canViewRegistrationHistory?: boolean;
} = {}) {
	const params = useSearchParams();
	const [search, setSearch] = useState("");
	const [page, setPage] = useState(0);
	const [visibility, setVisibility] =
		useState<(typeof visibilityFilters)[number][0]>("NON_ARCHIVED");
	const query = useQuery({
		...trpc.attendance.list.queryOptions({
			visibility: params.get("view") === "manage" ? visibility : "NON_ARCHIVED",
		}),
		placeholderData: (previous) => previous,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const dtManageView =
		Boolean(query.data?.canManageDtEvents) && params.get("view") === "dt";
	const management = Boolean(
		(query.data?.canManage && params.get("view") === "manage") || dtManageView,
	);
	const eligibleEvents =
		query.data?.events.filter((event) => {
			if (dtManageView) {
				return Boolean((event as { isDtScoped?: boolean }).isDtScoped);
			}
			return (
				management ||
				(event.status === "PUBLISHED" && event.visibility === "VISIBLE")
			);
		}) ?? [];
	const keyword = search.trim().toLocaleLowerCase("id-ID");
	const matching = eligibleEvents.filter(
		(event) =>
			!keyword ||
			`${event.title} ${event.description ?? ""}`
				.toLocaleLowerCase("id-ID")
				.includes(keyword),
	);
	// Invitees read the list as an agenda: running, then nearest upcoming,
	// then most recent past. Managers keep the server order.
	const now = Date.now();
	const ordered = management ? matching : orderAsAgenda(matching, now);
	const lastPage = Math.max(0, Math.ceil(ordered.length / 25) - 1);
	const currentPage = Math.min(page, lastPage);
	const events = ordered.slice(currentPage * 25, (currentPage + 1) * 25);
	const title = dtManageView
		? "Absensi & kegiatan DT"
		: management
			? "Kelola kegiatan"
			: "Kegiatan";
	const subtitle = dtManageView
		? "Kegiatan dan sesi absensi QR Dorm Team"
		: management
			? "Atur kegiatan dan kehadiran Senior Resident"
			: "Kegiatan yang mengundang kamu";
	const createHref = dtManageView ? "/events/new?scope=dt" : "/events/new";
	const createLabel = dtManageView ? "Buat absensi DT" : "Buat event";
	return (
		<Page
			title={title}
			subtitle={subtitle}
			className="resora-events resora-events-list"
			actions={
				<>
					{management && canReadPoints && (
						<AppBarAction
							label="Rekap Poin Kehadiran"
							href="/penilaian?tab=points"
							icon={<BarChart3 aria-hidden="true" />}
						/>
					)}
					{canViewRegistrationHistory && (
						<AppBarAction
							label="Riwayat pendaftaran saya"
							href="/events?view=registration-history"
							icon={<History aria-hidden="true" />}
						/>
					)}
					{canCreateRegistration && !dtManageView && (
						<AppBarAction
							label="Kelola pendaftaran"
							href="/events?view=registration"
							icon={<ClipboardList aria-hidden="true" />}
						/>
					)}
				</>
			}
			fab={
				management ? (
					<Fab
						href={createHref}
						icon={<Plus aria-hidden="true" />}
						label={createLabel}
					/>
				) : undefined
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
				<div className="flex flex-wrap items-center gap-2">
					<div className="relative min-w-0 flex-1 basis-56">
						<Search
							size={16}
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
						/>
						<Input
							id="event-search"
							type="search"
							aria-label="Cari judul atau deskripsi kegiatan"
							placeholder="Cari kegiatan…"
							value={search}
							className="h-11 rounded-xl bg-surface pl-9"
							onChange={(event) => {
								setSearch(event.target.value);
								setPage(0);
							}}
						/>
					</div>
					{management && query.data?.isSuperadmin && (
						<div className="w-full sm:w-48">
							<label htmlFor="event-visibility" className="sr-only">
								Visibilitas event
							</label>
							<Select
								id="event-visibility"
								value={visibility}
								disabled={query.isFetching}
								className="h-11"
								onChange={(event) => {
									setVisibility(event.target.value as typeof visibility);
									setPage(0);
								}}
							>
								{visibilityFilters.map(([value, label]) => (
									<option key={value} value={value}>
										{label}
									</option>
								))}
							</Select>
						</div>
					)}
					{(search || (management && visibility !== "NON_ARCHIVED")) && (
						<IconAction
							label="Reset filter kegiatan"
							tooltip="Reset filter"
							icon={<RotateCcw size={15} aria-hidden="true" />}
							onClick={() => {
								setSearch("");
								setVisibility("NON_ARCHIVED");
								setPage(0);
							}}
						/>
					)}
				</div>
				{query.fetchStatus === "paused" && (
					<p role="status" className="text-muted-foreground text-xs">
						Koneksi terputus. Daftar yang sudah dimuat bisa belum terbaru.
					</p>
				)}
				{(query.isPending || query.isPlaceholderData) && (
					<ListSkeleton rows={5} label="Memuat event…" />
				)}
				{query.error && (
					<ListMessage
						alert
						tone="danger"
						title="Kegiatan gagal dimuat"
						description={eventErrorMessage(query.error)}
						action={
							<div className="flex flex-wrap items-center justify-center gap-4">
								<Button
									variant="outline"
									disabled={query.isFetching}
									loading={query.isFetching}
									onClick={() => query.refetch()}
								>
									{query.isFetching ? "Memuat event…" : "Coba kembali"}
								</Button>
								<Link
									className="focus-ring rounded-md text-primary text-sm underline"
									href="/login?reason=session"
								>
									Periksa sesi
								</Link>
							</div>
						}
					/>
				)}
				{query.data &&
					!query.error &&
					!query.isPlaceholderData &&
					events.length === 0 && (
						<div className="rounded-xl bg-surface p-2 shadow-[var(--elevation-card)]">
							<EmptyState
								variant="calendar"
								title={
									keyword
										? "Tidak ada kegiatan yang cocok"
										: "Belum ada kegiatan"
								}
								description={
									keyword
										? "Ubah kata pencarian atau hapus pencarian untuk melihat daftar semula."
										: management && visibility !== "NON_ARCHIVED"
											? "Tidak ada event yang sesuai dengan filter visibilitas ini."
											: management
												? "Mulai dengan membuat draft event, lalu pilih peserta yang ingin diundang."
												: "Kegiatan akan muncul di sini setelah kamu menerima undangan."
								}
								action={
									keyword ? (
										<Button variant="outline" onClick={() => setSearch("")}>
											Hapus pencarian
										</Button>
									) : undefined
								}
							/>
						</div>
					)}
				{!query.error &&
					!query.isPlaceholderData &&
					events.length > 0 &&
					!management &&
					agendaSections(events, now).map((section) => (
						<div key={section.key} className="space-y-2">
							<SectionLabel>{section.label}</SectionLabel>
							<ListGroup
								label={`Kegiatan ${section.label.toLowerCase()}`}
								busy={query.isFetching}
							>
								{section.events.map((event) => (
									<ListRow
										key={event.id}
										href={`/events/${event.id}` as Route}
										leading={<CalendarDays />}
										tone={section.key === "past" ? "neutral" : "accent"}
										title={event.title}
										supporting={formatEventSchedule(
											event.startsAt,
											event.endsAt,
										)}
										trailing={
											section.key === "live" ? (
												<StatusDot tone="success">Berlangsung</StatusDot>
											) : undefined
										}
										chevron
									/>
								))}
							</ListGroup>
						</div>
					))}
				{!query.error &&
					!query.isPlaceholderData &&
					events.length > 0 &&
					management && (
						<ListGroup label="Daftar kegiatan" busy={query.isFetching}>
							{events.map((event) => (
								<ListRow
									key={event.id}
									href={`/events/${event.id}` as Route}
									leading={<CalendarDays />}
									tone="accent"
									title={event.title}
									supporting={formatEventSchedule(event.startsAt, event.endsAt)}
									trailing={
										management && (
											<span className="flex flex-col items-end gap-1">
												<StatusBadge status={event.status} />
												{event.visibility !== "VISIBLE" && (
													<StatusBadge status={event.visibility} />
												)}
											</span>
										)
									}
									chevron
								/>
							))}
						</ListGroup>
					)}

				{management && query.data?.isSuperadmin && <DeletedDraftHistory />}
				{!query.error &&
					!query.isPending &&
					!query.isPlaceholderData &&
					matching.length > 25 && (
						<nav
							aria-label="Halaman kegiatan"
							className="flex flex-wrap items-center justify-between gap-3"
						>
							<p className="text-muted-foreground text-xs tabular-nums">
								Halaman {currentPage + 1} dari {lastPage + 1} ·{" "}
								{matching.length} kegiatan
							</p>
							<div className="flex items-center gap-1">
								<IconAction
									size="sm"
									label="Halaman sebelumnya"
									tooltip="Sebelumnya"
									disabled={currentPage === 0 || query.isFetching}
									icon={<ChevronLeft size={16} aria-hidden="true" />}
									onClick={() => setPage(currentPage - 1)}
								/>
								<IconAction
									size="sm"
									label="Halaman berikutnya"
									tooltip="Berikutnya"
									disabled={currentPage === lastPage || query.isFetching}
									icon={<ChevronRight size={16} aria-hidden="true" />}
									onClick={() => setPage(currentPage + 1)}
								/>
							</div>
						</nav>
					)}
			</div>
		</Page>
	);
}

type AgendaEvent = { startsAt: string | Date; endsAt: string | Date };

function agendaKey(event: AgendaEvent, now: number) {
	const start = new Date(event.startsAt).getTime();
	const end = new Date(event.endsAt).getTime();
	if (start <= now && now <= end) return "live" as const;
	return start > now ? ("upcoming" as const) : ("past" as const);
}

function orderAsAgenda<T extends AgendaEvent>(events: T[], now: number) {
	const rank = { live: 0, upcoming: 1, past: 2 };
	return [...events].sort((a, b) => {
		const ka = agendaKey(a, now);
		const kb = agendaKey(b, now);
		if (ka !== kb) return rank[ka] - rank[kb];
		const sa = new Date(a.startsAt).getTime();
		const sb = new Date(b.startsAt).getTime();
		return ka === "past" ? sb - sa : sa - sb;
	});
}

function agendaSections<T extends AgendaEvent>(events: T[], now: number) {
	const labels = {
		live: "Sedang berlangsung",
		upcoming: "Akan datang",
		past: "Sudah lewat",
	};
	const sections: { key: keyof typeof labels; label: string; events: T[] }[] =
		[];
	for (const event of events) {
		const key = agendaKey(event, now);
		let section = sections.find((item) => item.key === key);
		if (!section) {
			section = { key, label: labels[key], events: [] };
			sections.push(section);
		}
		section.events.push(event);
	}
	return sections;
}
