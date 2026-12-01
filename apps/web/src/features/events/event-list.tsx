"use client";

import { Card, CardContent } from "@resora/ui/components/card";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
	const lastPage = Math.max(0, Math.ceil(matching.length / 25) - 1);
	const currentPage = Math.min(page, lastPage);
	const events = matching.slice(currentPage * 25, (currentPage + 1) * 25);
	return (
		<section className="resora-page resora-events resora-events-list space-y-6">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<h1 className="font-bold text-2xl tracking-tight">
						{dtManageView
							? "Absensi & kegiatan DT"
							: management
								? "Kelola kegiatan"
								: "Kegiatan"}
					</h1>
					<p className="hidden text-muted-foreground text-sm sm:block">
						{dtManageView
							? "Buat dan kelola kegiatan serta sesi absensi QR untuk Dorm Team."
							: management
								? "Atur kegiatan dan kehadiran Senior Resident."
								: "Kegiatan yang mengundang kamu."}
					</p>
				</div>
				<div className="flex w-full flex-wrap gap-2 sm:w-auto">
					{canViewRegistrationHistory && (
						<Link
							href="/events?view=registration-history"
							className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border px-4 py-2.5 font-semibold text-sm hover:bg-muted sm:w-auto"
						>
							Riwayat pendaftaran saya
						</Link>
					)}
					{canCreateRegistration && !dtManageView && (
						<Link
							href="/events?view=registration"
							className="focus-ring inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-border px-4 py-2.5 font-semibold text-sm hover:bg-muted sm:w-auto"
						>
							Kelola pendaftaran
						</Link>
					)}
					{management && (
						<Link
							href={dtManageView ? "/events/new?scope=dt" : "/events/new"}
							className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-sm text-white hover:bg-primary-hover hover:text-white sm:w-auto"
						>
							<Plus size={18} aria-hidden="true" />
							{dtManageView ? "Buat absensi DT" : "Buat event"}
						</Link>
					)}
				</div>
			</div>
			{management && canReadPoints && (
				<Link
					href="/penilaian?tab=points"
					className="focus-ring inline-flex min-h-11 items-center rounded-xl border border-border px-4 py-2 font-semibold text-sm hover:bg-muted"
				>
					Rekap Poin Kehadiran
				</Link>
			)}
			{management && query.data?.isSuperadmin && (
				<label
					htmlFor="event-visibility"
					className="block max-w-xs space-y-2 text-sm"
				>
					Visibilitas event
					<Select
						id="event-visibility"
						value={visibility}
						disabled={query.isFetching}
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
				</label>
			)}
			<label htmlFor="event-search" className="block space-y-2 text-sm">
				Cari judul atau deskripsi kegiatan
				<Input
					id="event-search"
					type="search"
					value={search}
					onChange={(event) => {
						setSearch(event.target.value);
						setPage(0);
					}}
				/>
			</label>
			{query.fetchStatus === "paused" && (
				<p role="status">
					Koneksi terputus. Daftar yang sudah dimuat bisa belum terbaru.
				</p>
			)}
			{(query.isPending || query.isPlaceholderData) && (
				<div role="status" className="grid gap-3">
					<span className="sr-only">Memuat event…</span>
					{[1, 2, 3, 4].map((id) => (
						<Skeleton key={id} className="h-48 w-full rounded-xl" />
					))}
				</div>
			)}
			{query.error && (
				<Card className="resora-panel">
					<CardContent className="space-y-4">
						<p role="alert" className="text-destructive text-sm">
							{eventErrorMessage(query.error)}
						</p>
						<div className="flex flex-wrap items-center gap-4">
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
					</CardContent>
				</Card>
			)}
			{query.data &&
				!query.error &&
				!query.isPlaceholderData &&
				events.length === 0 && (
					<Card className="resora-panel py-0">
						<CardContent className="p-2">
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
									) : management && visibility === "NON_ARCHIVED" ? (
										<Link
											href={
												dtManageView ? "/events/new?scope=dt" : "/events/new"
											}
											className="focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-semibold text-primary-foreground text-xs hover:bg-primary-hover"
										>
											<Plus size={15} aria-hidden="true" />
											{dtManageView ? "Buat absensi DT" : "Buat event"}
										</Link>
									) : undefined
								}
							/>
						</CardContent>
					</Card>
				)}
			{!query.error && !query.isPlaceholderData && events.length > 0 && (
				<Card className="resora-panel gap-0 py-0" aria-busy={query.isFetching}>
					<div className="resora-event-list-head hidden grid-cols-[minmax(0,1fr)_180px_140px] items-center gap-6 border-border border-b bg-muted/30 px-6 py-3 font-medium text-muted-foreground text-xs min-[1200px]:grid">
						<span>Kegiatan & jadwal</span>
						<span>Status</span>
						<span className="text-right">Detail kegiatan</span>
					</div>
					<CardContent className="divide-y divide-border px-4 sm:px-6">
						{events.map((event) => (
							<article
								key={event.id}
								className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-4 py-5 sm:py-6 min-[1200px]:grid-cols-[minmax(0,1fr)_180px_140px] min-[1200px]:items-center min-[1200px]:gap-6"
							>
								<div className="min-w-0 space-y-2">
									<h2 className="truncate font-semibold text-base leading-snug">
										<Link
											className="focus-ring rounded-md transition-colors hover:text-primary"
											href={`/events/${event.id}`}
										>
											{event.title}
										</Link>
									</h2>
									<p className="flex min-w-0 items-center gap-2 text-muted-foreground text-xs leading-relaxed sm:text-sm">
										<CalendarDays
											className="size-4 shrink-0"
											aria-hidden="true"
										/>
										<span className="truncate">
											{formatEventSchedule(event.startsAt, event.endsAt)}
										</span>
									</p>
								</div>
								<div className="flex max-w-36 flex-col items-end gap-2 self-start min-[1200px]:max-w-none min-[1200px]:items-start min-[1200px]:self-center">
									<StatusBadge status={event.status} />
									{event.visibility !== "VISIBLE" && (
										<StatusBadge status={event.visibility} />
									)}
								</div>
								<Link
									className="focus-ring col-span-2 inline-flex min-h-11 items-center justify-between gap-2 rounded-xl bg-muted/40 px-3.5 font-medium text-sm transition-colors hover:bg-muted min-[1200px]:col-span-1"
									href={`/events/${event.id}`}
									aria-label={`Lihat detail ${event.title}`}
								>
									Lihat detail
									<ArrowRight size={16} data-action-arrow aria-hidden="true" />
								</Link>
							</article>
						))}
					</CardContent>
				</Card>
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
						<p className="text-sm">
							Halaman {currentPage + 1} dari {lastPage + 1} · {matching.length}{" "}
							hasil pada daftar ini
						</p>
						<div className="flex flex-wrap gap-2">
							<Button
								variant="outline"
								disabled={currentPage === 0 || query.isFetching}
								onClick={() => setPage(currentPage - 1)}
							>
								Sebelumnya
							</Button>
							<Button
								variant="outline"
								disabled={currentPage === lastPage || query.isFetching}
								onClick={() => setPage(currentPage + 1)}
							>
								Berikutnya
							</Button>
						</div>
					</nav>
				)}
		</section>
	);
}
