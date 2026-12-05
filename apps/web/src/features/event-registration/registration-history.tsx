"use client";

import type { ParticipantRegistration } from "@resora/api/modules/activity/activity.contracts";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { CalendarDays, Ticket } from "lucide-react";
import type { Route } from "next";
import { useState } from "react";
import { formatEventSchedule } from "@/components/event-feedback";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { getPersonalTrpc, trpcClient } from "@/utils/trpc";

const dateTime = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});
const limit = 20;

function registrationSummary({
	status,
	registeredAt,
	cancelledAt,
}: Pick<ParticipantRegistration, "status" | "registeredAt" | "cancelledAt">) {
	return status === "CANCELLED" && cancelledAt
		? `Dibatalkan ${dateTime.format(new Date(cancelledAt))} WIB`
		: `Didaftarkan ${dateTime.format(new Date(registeredAt))} WIB`;
}

function RegistrationStatus({
	status,
}: Pick<ParticipantRegistration, "status">) {
	return (
		<StatusDot tone={status === "CANCELLED" ? "danger" : "success"}>
			{status === "CANCELLED" ? "Dibatalkan" : "Terdaftar"}
		</StatusDot>
	);
}

export function RegistrationHistoryDetail({
	accountId,
	registrationId,
}: {
	accountId: string;
	registrationId: string;
}) {
	const input = { registrationId };
	const query = useQuery({
		...getPersonalTrpc(accountId).activity.getMyRegistrationDetail.queryOptions(
			input,
		),
		queryFn: async ({ signal }) => {
			const result = await trpcClient.activity.getMyRegistrationDetail.query(
				input,
				{ signal },
			);
			if (
				result.accountId !== accountId ||
				result.registration.registrationId !== registrationId
			)
				throw new Error("REGISTRATION_SCOPE_CHANGED");
			return result;
		},
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const code =
		query.error instanceof TRPCClientError ? query.error.data?.code : undefined;
	const inaccessible =
		code === "NOT_FOUND" ||
		code === "FORBIDDEN" ||
		code === "UNAUTHORIZED" ||
		query.error?.message === "REGISTRATION_SCOPE_CHANGED";
	const data =
		query.isFetchedAfterMount &&
		!query.isFetching &&
		!query.isError &&
		!query.isPaused
			? query.data
			: undefined;
	return (
		<Page
			title="Detail pendaftaran saya"
			back={"/events?view=registration-history" as Route}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{query.isError || query.isPaused ? (
					<ListMessage
						alert
						title={
							inaccessible
								? "Pendaftaran ini tidak dapat diakses."
								: "Detail pendaftaran belum dapat dimuat."
						}
						action={
							inaccessible ? undefined : (
								<Button variant="outline" onClick={() => void query.refetch()}>
									Coba kembali
								</Button>
							)
						}
					/>
				) : !data ? (
					<ListSkeleton rows={2} label="Memuat detail pendaftaran…" />
				) : (
					<>
						<section className="grid gap-2 px-1">
							<RegistrationStatus status={data.registration.status} />
							<h2 className="break-words text-foreground text-title">
								{data.event?.title ?? "Event tidak tersedia"}
							</h2>
							{data.event && (
								<p className="flex items-center gap-2 text-body text-muted-foreground">
									<CalendarDays
										className="size-4 shrink-0"
										aria-hidden="true"
									/>
									{formatEventSchedule(data.event.startsAt, data.event.endsAt)}
								</p>
							)}
							{data.event?.description && (
								<p className="whitespace-pre-wrap break-words text-body text-foreground">
									{data.event.description}
								</p>
							)}
						</section>
						<section
							aria-labelledby="registration-status"
							className="grid gap-2"
						>
							<SectionLabel id="registration-status">
								Status pendaftaran
							</SectionLabel>
							<ListGroup label="Status pendaftaran">
								<ListRow
									leading={<Ticket />}
									tone={
										data.registration.status === "CANCELLED"
											? "danger"
											: "success"
									}
									title={
										data.registration.status === "CANCELLED"
											? "Dibatalkan"
											: "Terdaftar"
									}
									supporting={registrationSummary(data.registration)}
								/>
							</ListGroup>
						</section>
					</>
				)}
			</div>
		</Page>
	);
}

export function RegistrationHistory({ accountId }: { accountId: string }) {
	const [page, setPage] = useState(0);
	const input = { offset: page * limit, limit };
	const api = getPersonalTrpc(accountId).activity.myRegistrationHistory;
	const query = useQuery({
		...api.queryOptions(input),
		queryFn: async ({ signal }) => {
			const result = await trpcClient.activity.myRegistrationHistory.query(
				input,
				{ signal },
			);
			if (result.accountId !== accountId)
				throw new Error("REGISTRATION_SCOPE_CHANGED");
			return result;
		},
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const data =
		query.isFetchedAfterMount &&
		!query.isFetching &&
		!query.isError &&
		!query.isPaused
			? query.data
			: undefined;
	return (
		<Page
			title="Riwayat pendaftaran saya"
			subtitle="Status pendaftaran kegiatan yang pernah diikuti"
			back="/events"
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{query.isError || query.isPaused ? (
					<ListMessage
						alert
						title="Riwayat pendaftaran belum dapat dimuat."
						action={
							<Button variant="outline" onClick={() => void query.refetch()}>
								Coba kembali
							</Button>
						}
					/>
				) : !data ? (
					<ListSkeleton rows={3} label="Memuat riwayat pendaftaran…" />
				) : data.registrations.length === 0 ? (
					<ListMessage
						icon={<Ticket />}
						title="Belum ada riwayat pendaftaran"
					/>
				) : (
					<>
						<ListGroup label="Riwayat pendaftaran">
							{data.registrations.map((item) => (
								<ListRow
									key={item.registrationId}
									href={
										`/events?view=registration-history&registrationId=${item.registrationId}` as Route
									}
									leading={<Ticket />}
									tone={item.status === "CANCELLED" ? "danger" : "primary"}
									title={item.eventTitle ?? "Event tidak tersedia"}
									supporting={registrationSummary(item)}
									trailing={<RegistrationStatus status={item.status} />}
									chevron
								/>
							))}
						</ListGroup>
						{(page > 0 || data.hasMore) && (
							<nav
								aria-label="Halaman riwayat pendaftaran"
								className="flex items-center justify-between gap-2"
							>
								<Button
									variant="outline"
									size="sm"
									disabled={page === 0}
									onClick={() => setPage(page - 1)}
								>
									Sebelumnya
								</Button>
								<span className="text-muted-foreground text-support">
									Halaman {page + 1}
								</span>
								<Button
									variant="outline"
									size="sm"
									disabled={!data.hasMore}
									onClick={() => setPage(page + 1)}
								>
									Berikutnya
								</Button>
							</nav>
						)}
					</>
				)}
			</div>
		</Page>
	);
}
