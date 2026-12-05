"use client";

import {
	type RegistrationReportStatus,
	registrationReportStatusSchema,
} from "@resora/api/modules/activity/activity.contracts";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { Download } from "lucide-react";
import type { Route } from "next";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FilterBar } from "@/components/native/filter";
import { Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getPersonalTrpc, trpcClient } from "@/utils/trpc";
import { configurationMatchesScope } from "./configuration-model";

const limit = 20;
const dateTime = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});
const countFormat = new Intl.NumberFormat("id-ID");

const STATUS_SUMMARY = {
	ALL: "Semua status peserta",
	REGISTERED: "Peserta terdaftar",
	CANCELLED: "Peserta dibatalkan",
} as const;

export function RegistrationReport({
	accountId,
	departmentCode,
	eventId,
}: {
	accountId: string;
	departmentCode: string;
	eventId: string;
}) {
	const [page, setPage] = useState(0);
	const [status, setStatus] = useState<RegistrationReportStatus>("ALL");
	const [accessLost, setAccessLost] = useState(false);
	const [exporting, setExporting] = useState(false);
	const exportRequest = useRef<AbortController | null>(null);
	useEffect(() => () => exportRequest.current?.abort(), []);
	const input = { eventId, offset: page * limit, limit, status };
	const api = getPersonalTrpc(accountId).activity;
	function checkScope(scope: {
		accountId: string;
		departmentCode: string;
		eventId: string;
	}) {
		if (
			scope.accountId !== accountId ||
			!configurationMatchesScope(scope, eventId, departmentCode)
		)
			throw new Error("REGISTRATION_SCOPE_CHANGED");
	}
	const query = useQuery({
		queryKey: [...api.getRegistrationReport.pathKey(), departmentCode, input],
		queryFn: async ({ signal }) => {
			const report = await trpcClient.activity.getRegistrationReport.query(
				input,
				{ signal },
			);
			checkScope(report.scope);
			if (report.status !== status)
				throw new Error("REGISTRATION_SCOPE_CHANGED");
			return report;
		},
		refetchOnMount: "always",
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const denied = accessLost || isScopeError(query.error);
	const data =
		!denied &&
		!query.isError &&
		!query.isPaused &&
		!query.isFetching &&
		query.isFetchedAfterMount
			? query.data
			: undefined;
	async function exportReport() {
		if (exportRequest.current) return;
		const request = new AbortController();
		exportRequest.current = request;
		setExporting(true);
		try {
			const csv = await trpcClient.activity.exportRegistrationReport.query(
				{ eventId, status },
				{ signal: request.signal },
			);
			if (request.signal.aborted) return;
			checkScope(csv.scope);
			if (csv.status !== status) throw new Error("REGISTRATION_SCOPE_CHANGED");
			const url = URL.createObjectURL(
				new Blob([csv.content], { type: "text/csv;charset=utf-8" }),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = csv.filename;
			link.click();
			URL.revokeObjectURL(url);
			toast.success("Rekap CSV disiapkan untuk diunduh.");
		} catch (error) {
			if (request.signal.aborted) return;
			if (isScopeError(error)) setAccessLost(true);
			toast.error(
				error instanceof TRPCClientError &&
					error.data?.code === "PAYLOAD_TOO_LARGE"
					? "Rekap terlalu besar untuk diunduh sekaligus."
					: "Rekap belum dapat diunduh. Coba kembali.",
			);
		} finally {
			if (!request.signal.aborted) setExporting(false);
			exportRequest.current = null;
		}
	}
	return (
		<Page
			title="Rekap pendaftaran"
			back={`/events/${eventId}/registration` as Route}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				{!denied && (
					<FilterBar
						title="Filter peserta"
						activeCount={status === "ALL" ? 0 : 1}
						canClear={status !== "ALL" && !exporting}
						onClear={() => {
							setStatus("ALL");
							setPage(0);
						}}
						summary={STATUS_SUMMARY[status]}
						fields={(prefix) => (
							<div className="space-y-1.5">
								<Label htmlFor={`${prefix}-registration-status`}>
									Status peserta
								</Label>
								<Select
									id={`${prefix}-registration-status`}
									value={status}
									disabled={exporting}
									onChange={(event) => {
										const parsed = registrationReportStatusSchema.safeParse(
											event.target.value,
										);
										if (!parsed.success) return;
										setStatus(parsed.data);
										setPage(0);
									}}
								>
									<option value="ALL">Semua status</option>
									<option value="REGISTERED">Terdaftar</option>
									<option value="CANCELLED">Dibatalkan</option>
								</Select>
							</div>
						)}
					/>
				)}
				{denied ? (
					<p role="alert">
						Akun ini tidak dapat mengakses rekap pendaftaran event ini.
					</p>
				) : query.isError || query.isPaused ? (
					<Card>
						<CardContent className="space-y-3">
							<p role="alert">Rekap pendaftaran belum dapat dimuat.</p>
							<Button variant="outline" onClick={() => void query.refetch()}>
								Coba kembali
							</Button>
						</CardContent>
					</Card>
				) : !data ? (
					<div role="status" aria-label="Memuat rekap pendaftaran">
						<Skeleton className="h-36" />
					</div>
				) : (
					<>
						<Card className="resora-panel">
							<CardContent className="space-y-4">
								<h2 className="break-words font-semibold text-foreground">
									{data.eventTitle}
								</h2>
								<dl className="grid gap-3 text-body sm:grid-cols-2">
									<div className="rounded-xl bg-surface-subtle p-3.5">
										<dt className="font-normal text-caption text-muted-foreground">
											Pendaftar aktif
										</dt>
										<dd className="mt-1 text-foreground text-title tabular-nums">
											{countFormat.format(data.totals.active)}
										</dd>
									</div>
									<div className="rounded-xl bg-surface-subtle p-3.5">
										<dt className="font-normal text-caption text-muted-foreground">
											Pendaftaran dibatalkan
										</dt>
										<dd className="mt-1 text-foreground text-title tabular-nums">
											{countFormat.format(data.totals.cancelled)}
										</dd>
									</div>
								</dl>
								<p className="font-normal text-caption text-muted-foreground">
									Angka di atas mencakup seluruh event. CSV mengikuti filter
									status peserta. Data konfirmasi dan kehadiran belum tersedia.
								</p>
								<Button
									type="button"
									variant="outline"
									loading={exporting}
									disabled={exporting}
									onClick={() => void exportReport()}
								>
									<Download size={15} aria-hidden="true" />
									Unduh rekap CSV
								</Button>
							</CardContent>
						</Card>
						<Card className="resora-panel">
							<CardContent className="space-y-3">
								<h2 className="font-semibold text-foreground">
									Daftar peserta
								</h2>
								{data.participants.length === 0 ? (
									<p className="text-body text-muted-foreground">
										Tidak ada pendaftaran di halaman ini.
									</p>
								) : (
									<ul className="divide-y divide-border">
										{data.participants.map((row) => (
											<li
												key={row.registrationId}
												className="grid gap-2 py-3.5 text-body sm:grid-cols-2 sm:items-center"
											>
												<div className="min-w-0 space-y-1">
													<p className="break-words font-semibold text-foreground">
														{row.name ?? "Nama tidak tersedia"}
													</p>
													<span
														className={
															row.status === "REGISTERED"
																? "inline-flex items-center rounded-md bg-success-tint px-2.5 py-0.5 text-caption text-success"
																: "inline-flex items-center rounded-md bg-danger-tint px-2.5 py-0.5 text-caption text-danger"
														}
													>
														{row.status === "REGISTERED"
															? "Terdaftar"
															: "Dibatalkan"}
													</span>
												</div>
												<div className="font-normal text-caption text-muted-foreground sm:text-right">
													<p>
														Didaftarkan{" "}
														{dateTime.format(new Date(row.registeredAt))} WIB
													</p>
													{row.cancelledAt && (
														<p>
															Dibatalkan{" "}
															{dateTime.format(new Date(row.cancelledAt))} WIB
														</p>
													)}
												</div>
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
										<span className="text-body">Halaman {page + 1}</span>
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
					</>
				)}
			</div>
		</Page>
	);
}

function isScopeError(error: unknown) {
	if (error instanceof TRPCClientError)
		return ["UNAUTHORIZED", "FORBIDDEN", "NOT_FOUND"].includes(
			error.data?.code ?? "",
		);
	return (
		error instanceof Error && error.message === "REGISTRATION_SCOPE_CHANGED"
	);
}
