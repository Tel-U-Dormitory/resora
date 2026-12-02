"use client";

import type { ParticipantRegistration } from "@resora/api/modules/activity/activity.contracts";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { ArrowRight } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { formatEventSchedule } from "@/components/event-feedback";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPersonalTrpc, trpcClient } from "@/utils/trpc";

const dateTime = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});
const limit = 20;

function RegistrationStatus({
	status,
	registeredAt,
	cancelledAt,
}: Pick<ParticipantRegistration, "status" | "registeredAt" | "cancelledAt">) {
	return (
		<div className="space-y-1">
			<span
				className={
					status === "CANCELLED"
						? "inline-flex items-center rounded-md bg-danger-tint px-2.5 py-0.5 font-semibold text-danger text-xs"
						: "inline-flex items-center rounded-md bg-success-tint px-2.5 py-0.5 font-semibold text-success text-xs"
				}
			>
				{status === "CANCELLED" ? "Dibatalkan" : "Terdaftar"}
			</span>
			<p className="text-muted-foreground text-xs">
				Didaftarkan {dateTime.format(new Date(registeredAt))} WIB
			</p>
			{cancelledAt && (
				<p className="text-muted-foreground text-xs">
					Dibatalkan {dateTime.format(new Date(cancelledAt))} WIB
				</p>
			)}
		</div>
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
					<Card>
						<CardContent className="space-y-3">
							<p role="alert">
								{inaccessible
									? "Pendaftaran ini tidak dapat diakses."
									: "Detail pendaftaran belum dapat dimuat."}
							</p>
							{!inaccessible && (
								<Button variant="outline" onClick={() => void query.refetch()}>
									Coba kembali
								</Button>
							)}
						</CardContent>
					</Card>
				) : !data ? (
					<div role="status" aria-label="Memuat detail pendaftaran">
						<Skeleton className="h-36" />
					</div>
				) : (
					<Card>
						<CardContent className="min-w-0 space-y-4">
							<div className="space-y-2">
								<h2 className="break-words font-semibold">
									{data.event?.title ?? "Event tidak tersedia"}
								</h2>
								{data.event && (
									<>
										<p className="text-muted-foreground text-sm">
											{formatEventSchedule(
												data.event.startsAt,
												data.event.endsAt,
											)}
										</p>
										{data.event.description && (
											<p className="whitespace-pre-wrap break-words text-sm">
												{data.event.description}
											</p>
										)}
									</>
								)}
							</div>
							<div className="space-y-1 border-border border-t pt-4">
								<h2 className="font-semibold text-sm">Status pendaftaran</h2>
								<RegistrationStatus {...data.registration} />
							</div>
						</CardContent>
					</Card>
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
					<Card>
						<CardContent className="space-y-3">
							<p role="alert">Riwayat pendaftaran belum dapat dimuat.</p>
							<Button variant="outline" onClick={() => void query.refetch()}>
								Coba kembali
							</Button>
						</CardContent>
					</Card>
				) : !data ? (
					<div role="status" aria-label="Memuat riwayat pendaftaran">
						<Skeleton className="h-36" />
					</div>
				) : (
					<Card>
						<CardContent className="space-y-4">
							{data.registrations.length === 0 ? (
								<p>Tidak ada riwayat pendaftaran di halaman ini.</p>
							) : (
								<ul className="divide-y divide-border">
									{data.registrations.map((item) => (
										<li
											key={item.registrationId}
											className="flex flex-wrap items-center justify-between gap-3 py-4"
										>
											<div className="min-w-0 space-y-1.5">
												<h2 className="break-words font-semibold text-foreground">
													{item.eventTitle ?? "Event tidak tersedia"}
												</h2>
												<RegistrationStatus {...item} />
											</div>
											<Link
												href={`/events?view=registration-history&registrationId=${item.registrationId}`}
												className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 font-semibold text-foreground text-xs transition-colors hover:border-border-control hover:bg-surface-subtle sm:min-h-9 sm:rounded-lg"
											>
												Lihat detail pendaftaran
												<ArrowRight size={14} aria-hidden="true" />
											</Link>
										</li>
									))}
								</ul>
							)}
							{(page > 0 || data.hasMore) && (
								<div className="flex flex-wrap items-center gap-2">
									<Button
										variant="outline"
										disabled={page === 0}
										onClick={() => setPage(page - 1)}
									>
										Sebelumnya
									</Button>
									<span className="text-sm">Halaman {page + 1}</span>
									<Button
										variant="outline"
										disabled={!data.hasMore}
										onClick={() => setPage(page + 1)}
									>
										Berikutnya
									</Button>
								</div>
							)}
						</CardContent>
					</Card>
				)}
			</div>
		</Page>
	);
}
