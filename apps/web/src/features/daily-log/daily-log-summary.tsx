"use client";

import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
	Building2,
	ChartColumnBig,
	Download,
	TriangleAlert,
	UsersRound,
} from "lucide-react";
import type { Route } from "next";
import { useState } from "react";
import { toast } from "sonner";
import { FilterBar } from "@/components/native/filter";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
} from "@/components/native/list";
import { AppBarAction, Page } from "@/components/native/page";
import { Button } from "@/components/ui/button";
import { trpc, trpcClient } from "@/utils/trpc";
import { Field } from "./daily-log-feed";
import {
	activityTone,
	DAILY_LOG_ACTIVITY_LABELS,
	DAILY_LOG_CONTEXT_LABELS,
	DAILY_LOG_REVIEW_LABELS,
	DAILY_LOG_REVIEW_STATUSES,
	dailyLogErrorMessage,
	reviewTone,
	toCsv,
} from "./daily-log-ui";

/** Per building/period recap (FR-LOG-012) and CSV export (FR-LOG-024). */
export function DailyLogSummary() {
	const [periodId, setPeriodId] = useState("");
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const options = useQuery({
		...trpc.dailyLog.filterOptions.queryOptions(),
		meta: { errorHandledLocally: true },
	});
	const input = {
		periodId: periodId || undefined,
		from: from || undefined,
		to: to || undefined,
	};
	const summary = useQuery({
		...trpc.dailyLog.summary.queryOptions(input),
		meta: { errorHandledLocally: true },
	});
	const exporter = useMutation({
		mutationFn: () => trpcClient.dailyLog.export.query(input),
		onSuccess: (result) => {
			const csv = toCsv(
				[
					"Tanggal",
					"Konteks",
					"Nama konteks",
					"Jenis",
					"Lokasi",
					"Ringkasan",
					"Penulis",
					"Departemen penulis",
					"Status review",
					"Terbatas",
				],
				result.rows.map((row) => [
					row.activityDate,
					DAILY_LOG_CONTEXT_LABELS[row.contextType],
					row.context,
					DAILY_LOG_ACTIVITY_LABELS[row.activityType],
					row.location,
					row.summary,
					row.author,
					row.authorDepartmentCode,
					DAILY_LOG_REVIEW_LABELS[row.reviewStatus],
					row.isRestricted ? "Ya" : "Tidak",
				]),
			);
			const url = URL.createObjectURL(
				new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = `rekap-berita-acara-${new Date().toISOString().slice(0, 10)}.csv`;
			link.click();
			URL.revokeObjectURL(url);
			toast.success(
				result.truncated
					? `Diekspor ${result.rows.length} baris pertama. Persempit periode untuk sisanya.`
					: `Diekspor ${result.rows.length} laporan.`,
				{ description: "Uraian, foto, dan catatan tidak ikut diekspor." },
			);
		},
		onError: (error) => toast.error(dailyLogErrorMessage(error)),
	});

	const data = summary.data;
	const periodName =
		options.data?.periods.find((period) => period.periodId === periodId)
			?.name ?? "Semua periode";
	const filterSummary =
		from || to
			? `${periodName} · ${from ? shortDate(from) : "…"} – ${to ? shortDate(to) : "…"}`
			: periodName;
	const scopeNote =
		options.data?.oversightScope === "DEPARTMENT"
			? "Cakupan: laporan departemenmu."
			: "Cakupan: seluruh laporan SR.";

	return (
		<Page
			title="Ringkasan berita acara"
			subtitle={scopeNote}
			back="/berita-acara"
			actions={
				<AppBarAction
					label={exporter.isPending ? "Menyiapkan CSV…" : "Ekspor rekap CSV"}
					icon={<Download aria-hidden="true" />}
					onClick={() => {
						if (exporter.isPending) return;
						if (!data?.total) {
							toast.info("Belum ada laporan untuk diekspor pada filter ini.");
							return;
						}
						exporter.mutate();
					}}
				/>
			}
		>
			<div className="grid gap-5">
				<FilterBar
					title="Filter ringkasan"
					activeCount={[periodId, from, to].filter(Boolean).length}
					onClear={() => {
						setPeriodId("");
						setFrom("");
						setTo("");
					}}
					summary={filterSummary}
					fields={(prefix) => (
						<>
							<Field label="Periode kepengurusan" id={`${prefix}-period`}>
								<Select
									id={`${prefix}-period`}
									value={periodId}
									onChange={(event) => setPeriodId(event.target.value)}
								>
									<option value="">Semua periode</option>
									{options.data?.periods.map((period) => (
										<option key={period.periodId} value={period.periodId}>
											{period.name}
										</option>
									))}
								</Select>
							</Field>
							<Field label="Dari tanggal" id={`${prefix}-from`}>
								<Input
									id={`${prefix}-from`}
									type="date"
									value={from}
									max={to || undefined}
									onChange={(event) => setFrom(event.target.value)}
								/>
							</Field>
							<Field label="Sampai tanggal" id={`${prefix}-to`}>
								<Input
									id={`${prefix}-to`}
									type="date"
									value={to}
									min={from || undefined}
									onChange={(event) => setTo(event.target.value)}
								/>
							</Field>
						</>
					)}
				/>

				{summary.isPending ? (
					<ListSkeleton rows={4} label="Menghitung ringkasan…" />
				) : summary.isError ? (
					<ListMessage
						alert
						tone="danger"
						icon={<TriangleAlert aria-hidden="true" />}
						title="Ringkasan tidak dapat dimuat"
						description={dailyLogErrorMessage(summary.error)}
						action={
							<Button variant="outline" onClick={() => void summary.refetch()}>
								Coba lagi
							</Button>
						}
					/>
				) : !data?.total ? (
					<ListMessage
						icon={<ChartColumnBig aria-hidden="true" />}
						title="Belum ada laporan pada rentang ini"
						description="Ubah periode atau tanggal."
					/>
				) : (
					<>
						<section aria-labelledby="summary-status" className="grid gap-2">
							<SectionLabel id="summary-status">
								{data.total} laporan dari {data.authors} SR
							</SectionLabel>
							<div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-4">
								{DAILY_LOG_REVIEW_STATUSES.map((code) => (
									<div
										key={code}
										className="grid gap-1 rounded-2xl bg-surface p-3 shadow-[var(--elevation-card)]"
									>
										<span className="text-foreground text-title tabular-nums">
											{data.byReviewStatus.find(
												(row) => row.reviewStatus === code,
											)?.total ?? 0}
										</span>
										<StatusDot tone={reviewTone[code]}>
											{DAILY_LOG_REVIEW_LABELS[code]}
										</StatusDot>
									</div>
								))}
							</div>
						</section>

						<div className="grid gap-5 lg:grid-cols-2">
							<section
								aria-labelledby="summary-building"
								className="grid gap-2"
							>
								<SectionLabel id="summary-building">Per gedung</SectionLabel>
								{data.byBuilding.length ? (
									<ListGroup label="Jumlah laporan per gedung">
										{data.byBuilding.map((row) => (
											<ListRow
												key={row.buildingId}
												href={`/berita-acara/gedung/${row.buildingId}` as Route}
												leading={<Building2 />}
												tone={row.needsFollowUp ? "warning" : "neutral"}
												title={row.name}
												supporting={
													row.needsFollowUp
														? `${row.needsFollowUp} perlu tindak lanjut`
														: undefined
												}
												meta={`${row.total}`}
												chevron
											/>
										))}
									</ListGroup>
								) : (
									<p className="text-body text-text-secondary">
										Tidak ada laporan berkonteks gedung.
									</p>
								)}
							</section>

							<div className="grid content-start gap-5">
								<section aria-labelledby="summary-type" className="grid gap-2">
									<SectionLabel id="summary-type">
										Per jenis aktivitas
									</SectionLabel>
									<ListGroup label="Jumlah laporan per jenis">
										{data.byActivityType
											.sort((a, b) => b.total - a.total)
											.map((row) => (
												<ListRow
													key={row.activityType}
													leading={<ChartColumnBig />}
													tone={activityTone[row.activityType]}
													title={DAILY_LOG_ACTIVITY_LABELS[row.activityType]}
													meta={`${row.total}`}
												/>
											))}
									</ListGroup>
								</section>
								{data.byDepartment.length > 0 && (
									<section
										aria-labelledby="summary-dept"
										className="grid gap-2"
									>
										<SectionLabel id="summary-dept">
											Per departemen
										</SectionLabel>
										<ListGroup label="Jumlah laporan per departemen">
											{data.byDepartment.map((row) => (
												<ListRow
													key={row.departmentCode}
													leading={<UsersRound />}
													title={`Departemen ${row.name}`}
													meta={`${row.total}`}
												/>
											))}
										</ListGroup>
									</section>
								)}
							</div>
						</div>
					</>
				)}
			</div>
		</Page>
	);
}

const shortDateFormat = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});

function shortDate(value: string) {
	return shortDateFormat.format(new Date(`${value}T00:00:00Z`));
}
