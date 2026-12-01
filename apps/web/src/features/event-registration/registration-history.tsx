"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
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
										<p className="text-sm">
											{item.status === "CANCELLED" ? "Dibatalkan" : "Terdaftar"}
										</p>
										<p className="text-muted-foreground text-sm">
											Didaftarkan {dateTime.format(new Date(item.registeredAt))}{" "}
											WIB
										</p>
										{item.cancelledAt && (
											<p className="text-muted-foreground text-sm">
												Dibatalkan {dateTime.format(new Date(item.cancelledAt))}{" "}
												WIB
											</p>
										)}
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
