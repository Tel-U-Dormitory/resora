"use client";

import type { ParticipantRegistration } from "@resora/api/modules/activity/activity.contracts";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import Link from "next/link";
import { useState } from "react";
import { formatEventSchedule } from "@/components/event-feedback";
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
		<>
			<p className="text-sm">
				{status === "CANCELLED" ? "Dibatalkan" : "Terdaftar"}
			</p>
			<p className="text-muted-foreground text-sm">
				Didaftarkan {dateTime.format(new Date(registeredAt))} WIB
			</p>
			{cancelledAt && (
				<p className="text-muted-foreground text-sm">
					Dibatalkan {dateTime.format(new Date(cancelledAt))} WIB
				</p>
			)}
		</>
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
		<section className="resora-page min-w-0 space-y-5">
			<Link
				href="/events?view=registration-history"
				className="focus-ring inline-flex min-h-11 items-center rounded-md text-primary text-sm underline"
			>
				Kembali ke riwayat pendaftaran
			</Link>
			<h1 className="font-bold text-2xl tracking-tight">
				Detail pendaftaran saya
			</h1>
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
		</section>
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
		<section className="resora-page min-w-0 space-y-5">
			<Link
				href="/events"
				className="focus-ring inline-flex min-h-11 items-center rounded-md text-primary text-sm underline"
			>
				Kembali ke kegiatan
			</Link>
			<h1 className="font-bold text-2xl tracking-tight">
				Riwayat pendaftaran saya
			</h1>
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
									<li key={item.registrationId} className="space-y-1 py-3">
										<h2 className="break-words font-semibold">
											{item.eventTitle ?? "Event tidak tersedia"}
										</h2>
										<RegistrationStatus {...item} />
										<Link
											href={`/events?view=registration-history&registrationId=${item.registrationId}`}
											className="focus-ring inline-flex min-h-11 items-center rounded-md text-primary text-sm underline"
										>
											Lihat detail pendaftaran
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
		</section>
	);
}
