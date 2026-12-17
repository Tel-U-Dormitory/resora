"use client";

import type { AppRouter } from "@resora/api/routers/index";
import type { UseQueryResult } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { CalendarDays, QrCode } from "lucide-react";
import type { Route } from "next";
import { EmptyState } from "@/components/empty-state";
import {
	eventErrorMessage,
	formatEventSchedule,
	statusMeta,
} from "@/components/event-feedback";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";

type DtEvent =
	inferRouterOutputs<AppRouter>["attendance"]["list"]["events"][number];

export function DtEventsTab({
	eventsQuery,
	dtScopedEvents,
}: {
	eventsQuery: UseQueryResult<unknown, unknown>;
	dtScopedEvents: readonly DtEvent[];
}) {
	return (
		<section aria-labelledby="dt-events-heading" className="grid gap-2">
			<SectionLabel id="dt-events-heading">
				Absensi & event Dorm Team
			</SectionLabel>
			{eventsQuery.isPending ? (
				<ListSkeleton label="Memuat daftar event & absensi DT…" />
			) : eventsQuery.isError ? (
				<ListMessage
					alert
					tone="danger"
					title="Daftar absensi DT gagal dimuat"
					description={eventErrorMessage(eventsQuery.error)}
					action={
						<Button
							variant="outline"
							onClick={() => void eventsQuery.refetch()}
						>
							Coba kembali
						</Button>
					}
				/>
			) : !dtScopedEvents.length ? (
				<EmptyState
					variant="folder"
					title="Belum ada kegiatan atau absensi DT"
					description="Buat kegiatan absensi pertama untuk anggota Dorm Team."
				/>
			) : (
				<ListGroup
					label="Daftar event & absensi DT"
					busy={eventsQuery.isFetching}
				>
					{dtScopedEvents.map((ev) => {
						const external = Boolean(
							(ev as { isExternalCommitteeQr?: boolean }).isExternalCommitteeQr,
						);
						return (
							<ListRow
								key={ev.id}
								href={`/events/${ev.id}` as Route}
								leading={external ? <QrCode /> : <CalendarDays />}
								tone="accent"
								overline={external ? "Kepanitiaan HCO · QR DT" : undefined}
								title={ev.title}
								supporting={formatEventSchedule(ev.startsAt, ev.endsAt)}
								trailing={
									<StatusDot tone={statusMeta(ev.status).tone}>
										{statusMeta(ev.status).label}
									</StatusDot>
								}
								chevron
							/>
						);
					})}
				</ListGroup>
			)}
		</section>
	);
}
