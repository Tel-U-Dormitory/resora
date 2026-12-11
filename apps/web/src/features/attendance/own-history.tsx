"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
	CalendarX2,
	CheckCheck,
	CircleSlash,
	Clock3,
	FileCheck2,
} from "lucide-react";
import { useState } from "react";
import {
	eventErrorMessage,
	formatEventSchedule,
	statusMeta,
} from "@/components/event-feedback";
import {
	DetailList,
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	LoadMore,
	StatusDot,
} from "@/components/native/list";
import { Page, PageBanner } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpcClient } from "@/utils/trpc";
import { AttendanceExcuseSection } from "./excuse-requests";

type HistoryPage = Awaited<
	ReturnType<typeof trpcClient.attendance.ownHistory.query>
>;
type HistoryItem = HistoryPage["items"][number];

const PAGE_SIZE = 25;
const dayFormatter = new Intl.DateTimeFormat("id-ID", {
	weekday: "short",
	day: "numeric",
	month: "short",
	timeZone: "Asia/Jakarta",
});
const timeFormatter = new Intl.DateTimeFormat("id-ID", {
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});

/** "Sen, 2 Des · 08.00" — dense one-line schedule for list rows. */
export function shortSchedule(startsAt: string) {
	const start = new Date(startsAt);
	return `${dayFormatter.format(start)} · ${timeFormatter.format(start)} WIB`;
}

function timingLabel(item: HistoryItem) {
	if (item.timingClass === "LATE")
		return item.lateMinutes == null
			? "Terlambat"
			: `Terlambat ${item.lateMinutes} mnt`;
	if (item.timingClass === "EARLY") return "Lebih awal";
	if (item.timingClass) return "Tepat waktu";
	return null;
}

const presenceIcon = {
	PRESENT: { icon: CheckCheck, tone: "success" },
	PENDING: { icon: Clock3, tone: "warning" },
	ABSENT: { icon: CircleSlash, tone: "danger" },
	EXCUSED: { icon: FileCheck2, tone: "info" },
} as const;

/**
 * Personal attendance history as a dense list with incremental loading.
 * Shared by Profil › Kehadiran and the /attendance/history deep link.
 */
export function AttendanceHistoryList({ userId }: { userId: string }) {
	const [selected, setSelected] = useState<HistoryItem | null>(null);
	const history = useInfiniteQuery({
		// Same shape as tRPC personal keys so account isolation stays intact.
		queryKey: [
			[`personal:${userId}:v1`],
			["attendance", "ownHistory"],
			{ type: "infinite", limit: PAGE_SIZE },
		],
		queryFn: ({ pageParam }) =>
			trpcClient.attendance.ownHistory.query({
				offset: pageParam,
				limit: PAGE_SIZE,
			}),
		initialPageParam: 0,
		getNextPageParam: (last) => last.nextOffset ?? undefined,
		retry: false,
		staleTime: 0,
		refetchOnMount: "always",
		meta: {
			errorHandledLocally: true,
			personalResource: "attendance.ownHistory",
		},
	});
	// A failed refresh hides cached rows; a failed "Muat lagi" keeps them.
	const refreshFailed = Boolean(history.error) && !history.isFetchNextPageError;
	const items = refreshFailed
		? []
		: (history.data?.pages.flatMap((page) => page.items) ?? []);

	return (
		<>
			{history.fetchStatus === "paused" && (
				<PageBanner>
					Kamu sedang offline. Riwayat yang tampil bisa belum terbaru;
					sambungkan internet untuk memperbarui.
				</PageBanner>
			)}
			{history.isPending ? (
				<ListSkeleton rows={5} label="Memuat riwayat…" />
			) : refreshFailed ? (
				<ListMessage
					alert
					tone="danger"
					icon={<CalendarX2 aria-hidden="true" />}
					title="Riwayat belum bisa dimuat"
					description={eventErrorMessage(history.error)}
					action={
						<Button variant="outline" onClick={() => history.refetch()}>
							Coba lagi
						</Button>
					}
				/>
			) : items.length === 0 ? (
				<ListMessage
					icon={<CalendarX2 aria-hidden="true" />}
					title="Belum ada riwayat"
					description="Kegiatan yang mengundang kamu akan muncul di sini beserta status kehadirannya."
				/>
			) : (
				<>
					<ListGroup label="Riwayat kehadiran" busy={history.isFetching}>
						{items.map((item) => {
							const status = statusMeta(item.presence);
							const visual =
								presenceIcon[item.presence as keyof typeof presenceIcon] ??
								presenceIcon.PENDING;
							const Icon = visual.icon;
							return (
								<ListRow
									key={item.event.id}
									leading={<Icon aria-hidden="true" />}
									tone={visual.tone}
									title={item.event.title}
									supporting={shortSchedule(item.event.startsAt)}
									trailing={
										<StatusDot tone={status.tone}>
											{item.attendanceAt
												? `${status.label} ${timeFormatter.format(new Date(item.attendanceAt))}`
												: status.label}
										</StatusDot>
									}
									onClick={() => setSelected(item)}
								/>
							);
						})}
					</ListGroup>
					{history.hasNextPage && (
						<LoadMore
							loading={history.isFetchingNextPage}
							onClick={() => void history.fetchNextPage()}
						/>
					)}
					{history.error && (
						<p role="alert" className="n-message-desc px-1">
							{eventErrorMessage(history.error)}
						</p>
					)}
				</>
			)}

			<BottomSheet
				open={selected !== null}
				onOpenChange={(open) => {
					if (!open) setSelected(null);
				}}
				title={selected?.event.title ?? "Detail kehadiran"}
			>
				{selected && (
					<DetailList
						items={[
							{
								label: "Status",
								value: (
									<StatusDot tone={statusMeta(selected.presence).tone}>
										{statusMeta(selected.presence).label}
									</StatusDot>
								),
							},
							{
								label: "Check-in",
								value: selected.attendanceAt
									? `${timeFormatter.format(new Date(selected.attendanceAt))} WIB`
									: "Belum tercatat",
							},
							{
								label: "Ketepatan",
								value: timingLabel(selected) ?? "—",
							},
							{
								label: "Metode",
								value:
									selected.source === "QR"
										? "Scan QR"
										: selected.source === "MANUAL"
											? "Dicatat manual"
											: "Belum tercatat",
							},
							{
								label: "Jadwal",
								value: formatEventSchedule(
									selected.event.startsAt,
									selected.event.endsAt,
								),
							},
							{
								label: "Status kegiatan",
								value: statusMeta(selected.event.status).label,
							},
						]}
					/>
				)}
			</BottomSheet>
		</>
	);
}

export default function OwnHistory({ userId }: { userId: string }) {
	return (
		<Page title="Riwayat kehadiran" back="/profile">
			<div className="space-y-6">
				<AttendanceHistoryList userId={userId} />
				<AttendanceExcuseSection />
			</div>
		</Page>
	);
}
