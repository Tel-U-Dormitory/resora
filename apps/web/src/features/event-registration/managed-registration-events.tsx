"use client";

import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { formatEventSchedule, StatusBadge } from "@/components/event-feedback";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPersonalTrpc, trpcClient } from "@/utils/trpc";

const pageSize = 20;
const capacityFormatter = new Intl.NumberFormat("id-ID");

export function ManagedRegistrationEvents({
	accountId,
	departmentCode,
}: {
	accountId: string;
	departmentCode: string;
}) {
	const [page, setPage] = useState(0);
	const input = {
		offset: page * pageSize,
		limit: pageSize,
	};
	const query = useQuery({
		queryKey: [
			...getPersonalTrpc(accountId).activity.listManagedEvents.pathKey(),
			departmentCode,
			input,
		],
		queryFn: async ({ signal }) => {
			const result = await trpcClient.activity.listManagedEvents.query(input, {
				signal,
			});
			if (
				result.scope.accountId !== accountId ||
				result.scope.departmentCode !== departmentCode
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
	const denied = code === "FORBIDDEN" || code === "UNAUTHORIZED";
	const scopeChanged = query.error?.message === "REGISTRATION_SCOPE_CHANGED";
	const data =
		!query.isError &&
		!query.isFetching &&
		!query.isPaused &&
		query.isFetchedAfterMount
			? query.data
			: undefined;
	return (
		<section className="resora-page resora-events min-w-0 space-y-5">
			<div className="space-y-3">
				<Link
					href="/events"
					className="focus-ring inline-flex min-h-11 items-center gap-1.5 rounded-lg font-medium text-muted-foreground text-sm transition-colors hover:text-foreground sm:min-h-9"
				>
					<ArrowLeft size={16} aria-hidden="true" />
					Kembali ke kegiatan
				</Link>
				<header className="flex flex-wrap items-start justify-between gap-3">
					<div className="space-y-1">
						<h1 className="font-bold text-2xl tracking-tight">
							Kelola pendaftaran
						</h1>
						<p className="text-muted-foreground text-sm">
							Atur kuota, sesi, dan rekap peserta pendaftaran event departemen.
						</p>
					</div>
					{!denied && !scopeChanged && (
						<Link
							href="/events/new?registration=1"
							className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 font-semibold text-sm text-white hover:bg-primary-hover hover:text-white sm:min-h-9 sm:w-auto sm:rounded-lg"
						>
							<Plus size={16} aria-hidden="true" />
							Buat event dengan pendaftaran
						</Link>
					)}
				</header>
			</div>
			{!query.isError && !query.isPaused && !data && (
				<div
					role="status"
					aria-label="Memuat event pendaftaran"
					className="space-y-3"
				>
					<Skeleton className="h-36 rounded-xl" />
					<Skeleton className="h-36 rounded-xl" />
				</div>
			)}
			{(query.isError || query.isPaused) && (
				<Card>
					<CardContent className="space-y-3">
						<p role="alert" className="text-sm">
							{denied
								? "Akun ini tidak memiliki akses untuk mengelola pendaftaran."
								: scopeChanged
									? "Akun atau departemen berubah. Muat ulang halaman untuk melanjutkan."
									: query.isPaused
										? "Sambungkan kembali ke internet untuk memuat daftar."
										: "Daftar pendaftaran belum dapat dimuat."}
						</p>
						{scopeChanged && (
							<Button
								variant="outline"
								onClick={() => window.location.reload()}
							>
								Muat ulang halaman
							</Button>
						)}
						{!denied && !scopeChanged && (
							<Button
								variant="outline"
								disabled={query.isFetching}
								onClick={() => void query.refetch()}
							>
								Coba kembali
							</Button>
						)}
					</CardContent>
				</Card>
			)}
			{data && data.events.length === 0 && (
				<Card className="py-0">
					<CardContent className="p-2">
						<EmptyState
							variant="calendar"
							title={
								page === 0
									? "Belum ada event pendaftaran"
									: "Tidak ada event di halaman ini"
							}
							description={
								page === 0
									? "Event yang memiliki pengaturan pendaftaran di departemenmu akan muncul di sini."
									: undefined
							}
						/>
					</CardContent>
				</Card>
			)}
			{data && data.events.length > 0 && (
				<Card className="py-0">
					<ul className="divide-y divide-border px-4 sm:px-6">
						{data.events.map((event) => (
							<li
								key={event.eventId}
								className="grid min-w-0 gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
							>
								<div className="min-w-0 space-y-2">
									<h2 className="break-words font-semibold">{event.title}</h2>
									<p className="text-muted-foreground text-sm">
										{formatEventSchedule(event.startsAt, event.endsAt)}
									</p>
									<div className="flex flex-wrap items-center gap-2">
										<StatusBadge status={event.status} />
										<span
											className={
												event.enabled
													? "inline-flex items-center rounded-md bg-success-tint px-2.5 py-0.5 font-semibold text-success text-xs"
													: "inline-flex items-center rounded-md bg-surface-subtle px-2.5 py-0.5 font-semibold text-muted-foreground text-xs"
											}
										>
											{event.enabled
												? "Konfigurasi aktif"
												: "Konfigurasi nonaktif"}
										</span>
									</div>
									<dl className="grid gap-2 text-sm sm:grid-cols-2">
										<div>
											<dt className="text-muted-foreground">
												Jadwal pendaftaran
											</dt>
											<dd>
												{event.opensAt && event.closesAt
													? formatEventSchedule(event.opensAt, event.closesAt)
													: "Belum diatur"}
											</dd>
										</div>
										<div>
											<dt className="text-muted-foreground">Kuota</dt>
											<dd>
												{event.capacity === null
													? "Tanpa batas kuota"
													: `${capacityFormatter.format(event.capacity)} peserta`}
											</dd>
										</div>
									</dl>
								</div>
								<Link
									href={`/events/${event.eventId}/registration`}
									aria-label={`Pengaturan pendaftaran ${event.title}`}
									className="focus-ring inline-flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 font-semibold text-foreground text-xs transition-colors hover:border-border-control hover:bg-surface-subtle sm:min-h-9 sm:rounded-lg"
								>
									Pengaturan pendaftaran{" "}
									<ArrowRight size={15} aria-hidden="true" />
								</Link>
							</li>
						))}
					</ul>
				</Card>
			)}
			{(page > 0 || data?.hasMore) && !denied && !scopeChanged && (
				<nav
					aria-label="Halaman event pendaftaran"
					className="flex flex-wrap items-center gap-3"
				>
					<p role="status" className="mr-auto text-sm">
						Halaman {page + 1}
					</p>
					<Button
						variant="outline"
						disabled={page === 0}
						onClick={() => setPage(page - 1)}
					>
						Sebelumnya
					</Button>
					<Button
						variant="outline"
						disabled={!data?.hasMore || query.isFetching}
						onClick={() => setPage(page + 1)}
					>
						Berikutnya
					</Button>
				</nav>
			)}
		</section>
	);
}
