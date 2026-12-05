"use client";

import { Card, CardContent } from "@resora/ui/components/card";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import {
	eventErrorMessage,
	formatEventSchedule,
	StatusBadge,
} from "@/components/event-feedback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/utils/trpc";
import type {
	DashboardActivity,
	DashboardAttendanceActivity,
} from "./dashboard.contracts";
import {
	previewFailureState,
	requestDashboardActivities,
} from "./dashboard-preview-api";
import { useDashboardPreview } from "./dashboard-preview-context";

function ActivityCard({
	activity,
	href,
}: {
	activity: DashboardActivity;
	href?: `/events/${string}`;
}) {
	return (
		<div className="resora-mm-list-row resora-hit-card">
			<span
				className="resora-mm-list-icon"
				data-tone="accent"
				aria-hidden="true"
			>
				<CalendarDays className="size-5" />
			</span>
			<div className="min-w-0 flex-1">
				<h3 className="resora-mm-list-title">
					{href ? (
						<Link
							className="resora-hit-target focus-ring rounded-md"
							href={href}
						>
							{activity.title}
						</Link>
					) : (
						activity.title
					)}
				</h3>
				<p className="resora-mm-list-meta">
					{formatEventSchedule(activity.startsAt, activity.endsAt)}
				</p>
			</div>
			<span className="resora-mm-chip" data-tone="info">
				Terjadwal
			</span>
		</div>
	);
}

function AttendanceHistoryCard({
	items,
	linkEvents,
}: {
	items: DashboardAttendanceActivity[];
	linkEvents: boolean;
}) {
	return (
		<div className="resora-mm-table-wrap">
			<table className="resora-mm-table" data-stack-mobile="">
				<thead>
					<tr>
						<th scope="col">Kegiatan</th>
						<th scope="col">Jadwal</th>
						<th scope="col">Status</th>
					</tr>
				</thead>
				<tbody>
					{items.map((item) => (
						<tr key={item.id}>
							<td>
								<span className="resora-mm-table-title">
									<span
										className="resora-mm-list-icon"
										data-tone="primary"
										aria-hidden="true"
									>
										<CalendarDays className="size-5" />
									</span>
									{linkEvents ? (
										<Link
											href={`/events/${item.id}`}
											className="focus-ring rounded-sm hover:text-link"
										>
											{item.title}
										</Link>
									) : (
										item.title
									)}
								</span>
							</td>
							<td className="whitespace-nowrap">
								{formatEventSchedule(item.startsAt, item.endsAt)}
							</td>
							<td>
								<StatusBadge status={item.presence} />
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

function EmptyAttendance() {
	return (
		<Card className="resora-panel py-0">
			<CardContent className="p-2">
				<EmptyState
					compact
					variant="history"
					title="Belum ada riwayat kehadiran."
					description="Catatan kehadiran kamu akan muncul setelah mengikuti kegiatan."
				/>
			</CardContent>
		</Card>
	);
}

export function DashboardActivities({
	personalSr,
	part = "all",
}: {
	personalSr: boolean;
	part?: "all" | "upcoming" | "history";
}) {
	const { fixture, previewMode, identityKey, scenarios } =
		useDashboardPreview();
	const preview = useQuery({
		queryKey: [
			"dashboard-preview",
			identityKey,
			previewMode,
			"activities",
			scenarios.activities ?? "ready",
		],
		queryFn: ({ signal }) => {
			if (!fixture) throw new Error("Preview disabled");
			return requestDashboardActivities(fixture, scenarios.activities, signal);
		},
		enabled: !!fixture,
		retry: false,
		gcTime: 0,
		meta: { errorHandledLocally: true },
	});
	const query = useQuery({
		...trpc.attendance.list.queryOptions({ visibility: "NON_ARCHIVED" }),
		enabled: !fixture,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const ownHistory = useQuery({
		...trpc.attendance.ownHistory.queryOptions({ offset: 0, limit: 5 }),
		enabled: !fixture && personalSr && previewMode === "personal",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const now = Date.now();
	const events =
		query.data?.events
			.filter(
				(event) =>
					event.status === "PUBLISHED" &&
					event.visibility === "VISIBLE" &&
					new Date(event.startsAt).getTime() >= now,
			)
			.sort(
				(first, second) =>
					new Date(first.startsAt).getTime() -
					new Date(second.startsAt).getTime(),
			)
			.slice(0, 4) ?? [];
	const fixtureActivities = preview.data?.activities ?? [];
	const forbidden = query.error?.data?.code === "FORBIDDEN";
	const showPersonalHistory = personalSr && previewMode === "personal";
	const historyItems = fixture
		? (preview.data?.attendanceHistory ?? [])
		: ownHistory.data?.items.slice(0, 5).map((item) => ({
				id: item.event.id,
				title: item.event.title,
				startsAt: item.event.startsAt,
				endsAt: item.event.endsAt,
				presence: item.presence,
			}));
	const historyForbidden = ownHistory.error?.data?.code === "FORBIDDEN";

	const showUpcoming = part !== "history";
	return (
		<>
			{showUpcoming && (
				<section
					aria-labelledby="dashboard-activities-title"
					className="resora-mm-section"
				>
					<div className="resora-mm-card-head">
						<h2
							id="dashboard-activities-title"
							className="resora-mm-card-title"
						>
							Kegiatan Mendatang
						</h2>
						{!fixture && (
							<Link
								className="focus-ring -my-2.5 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-caption text-primary hover:underline"
								href="/events"
							>
								Lihat jadwal
							</Link>
						)}
					</div>
					{fixture ? (
						preview.isPending ? (
							<div
								role="status"
								className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
							>
								<span className="sr-only">Memuat kegiatan…</span>
								{[1, 2].map((item) => (
									<Skeleton key={item} className="h-32 w-full rounded-2xl" />
								))}
							</div>
						) : preview.error ? (
							<div role="alert" className="space-y-3">
								<p>{previewFailureState(preview.error).message}</p>
								<Button
									variant="outline"
									onClick={() => void preview.refetch()}
								>
									Muat ulang kegiatan
								</Button>
							</div>
						) : fixtureActivities.length ? (
							<div className="space-y-2.5">
								{fixtureActivities.map((activity) => (
									<ActivityCard key={activity.id} activity={activity} />
								))}
							</div>
						) : (
							<EmptyActivities />
						)
					) : query.isPending ? (
						<div
							role="status"
							className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
						>
							<span className="sr-only">Memuat kegiatan…</span>
							{[1, 2, 3].map((item) => (
								<Skeleton key={item} className="h-32 w-full rounded-xl" />
							))}
						</div>
					) : query.error ? (
						<Card className="resora-panel">
							<CardContent className="space-y-3 p-4 sm:p-5">
								<p
									role={
										query.data && query.isRefetchError && !forbidden
											? "status"
											: "alert"
									}
									className={
										query.data && query.isRefetchError && !forbidden
											? "text-body text-muted-foreground"
											: "text-body text-destructive"
									}
								>
									{forbidden
										? "Akses ke daftar kegiatan ditolak."
										: query.data && query.isRefetchError
											? "Data kegiatan yang tersimpan ditampilkan; pembaruan gagal."
											: eventErrorMessage(query.error)}
								</p>
								{query.data &&
									query.isRefetchError &&
									!forbidden &&
									events.length > 0 && (
										<div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
											{events.map((event) => (
												<ActivityCard
													key={event.id}
													activity={{
														id: event.id,
														title: event.title,
														startsAt: event.startsAt,
														endsAt: event.endsAt,
													}}
													href={`/events/${event.id}`}
												/>
											))}
										</div>
									)}
								<Button
									variant="outline"
									disabled={query.isFetching}
									onClick={() => void query.refetch()}
								>
									Coba kembali
								</Button>
							</CardContent>
						</Card>
					) : events.length ? (
						<div className="space-y-2.5">
							{events.map((event) => (
								<ActivityCard
									key={event.id}
									activity={{
										id: event.id,
										title: event.title,
										startsAt: event.startsAt,
										endsAt: event.endsAt,
									}}
									href={`/events/${event.id}`}
								/>
							))}
						</div>
					) : (
						<EmptyActivities />
					)}
					{!fixture && query.isRefetching && !query.error && (
						<p
							className="font-normal text-caption text-muted-foreground"
							role="status"
						>
							Memperbarui kegiatan…
						</p>
					)}
				</section>
			)}

			{showPersonalHistory && part !== "upcoming" && (
				<section aria-label="Riwayat kehadiran" className="resora-mm-section">
					<div className="resora-mm-card-head">
						<h2 className="resora-mm-card-title">Riwayat Kehadiran</h2>
						{!fixture && (
							<Link
								className="focus-ring -my-2.5 inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-caption text-primary hover:underline"
								href="/attendance/history"
							>
								Lihat semua
							</Link>
						)}
					</div>
					{fixture ? (
						preview.isPending ? (
							<div role="status" className="space-y-2">
								<span className="sr-only">Memuat riwayat kehadiran…</span>
								<Skeleton className="h-24 w-full rounded-2xl" />
							</div>
						) : preview.error ? (
							<p role="alert">
								Riwayat kehadiran tidak ditampilkan karena sumber gagal dimuat.
							</p>
						) : historyItems?.length ? (
							<AttendanceHistoryCard items={historyItems} linkEvents={false} />
						) : (
							<EmptyAttendance />
						)
					) : ownHistory.isPending ? (
						<div role="status" className="space-y-2">
							<span className="sr-only">Memuat riwayat kehadiran…</span>
							<Skeleton className="h-24 w-full rounded-xl" />
						</div>
					) : ownHistory.error ? (
						<Card className="resora-panel">
							<CardContent className="space-y-3 p-4 sm:p-5">
								<p role="alert" className="text-body text-destructive">
									{historyForbidden
										? "Akses ke riwayat kehadiran ditolak."
										: eventErrorMessage(ownHistory.error)}
								</p>
								<Button
									variant="outline"
									disabled={ownHistory.isFetching}
									onClick={() => void ownHistory.refetch()}
								>
									Coba kembali
								</Button>
							</CardContent>
						</Card>
					) : historyItems?.length ? (
						<AttendanceHistoryCard items={historyItems} linkEvents />
					) : (
						<EmptyAttendance />
					)}
				</section>
			)}
		</>
	);
}

function EmptyActivities() {
	return (
		<EmptyState
			compact
			variant="calendar"
			title="Belum ada kegiatan mendatang."
			description="Jadwal kegiatan terbaru akan tampil di sini."
		/>
	);
}
