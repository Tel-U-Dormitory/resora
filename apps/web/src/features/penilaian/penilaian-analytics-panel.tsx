"use client";

import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@resora/ui/components/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@resora/ui/components/dropdown-menu";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	Download,
	Eye,
	Printer,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	BarChart,
	ChartEmpty,
	RadialProgress,
} from "@/components/charts/charts";
import { FilterBar } from "@/components/native/filter";
import { ListGroup, ListRow, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { IconAction } from "@/components/ui/icon-action";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	formatAuditActionLabel,
	formatPenilaianScore,
	formatPeriodStatusLabel,
	penilaianErrorMessage,
	penilaianStatusBadgeClass,
	triggerCsvDownload,
} from "./penilaian-ui";

const auditTimeFormatter = new Intl.DateTimeFormat("id-ID", {
	day: "numeric",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	timeZone: "Asia/Jakarta",
});

export function PenilaianAnalyticsPanel({
	evaluationPeriodId,
	canViewPreFinal,
	canViewAllFinal,
}: {
	evaluationPeriodId: string;
	canViewPreFinal: boolean;
	canViewAllFinal: boolean;
}) {
	const [search, setSearch] = useState("");
	const [departmentCode, setDepartmentCode] = useState("");
	const [buildingCode, setBuildingCode] = useState("");
	const [page, setPage] = useState(1);
	const [selectedTargetUserId, setSelectedTargetUserId] = useState<
		string | null
	>(null);

	const filterInput = {
		evaluationPeriodId,
		...(search.trim() ? { query: search.trim() } : {}),
		...(departmentCode.trim() ? { departmentCode: departmentCode.trim() } : {}),
		...(buildingCode.trim() ? { buildingCode: buildingCode.trim() } : {}),
	};

	const analyticsQuery = useQuery({
		...trpc.penilaian.analytics.queryOptions(filterInput),
		enabled: Boolean(evaluationPeriodId) && canViewAllFinal,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	// Unfiltered aggregates supply the department/building choices, so the
	// options do not shrink while a filter is applied.
	const filterOptionsQuery = useQuery({
		...trpc.penilaian.analytics.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId) && canViewAllFinal,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const departmentOptions = [...(filterOptionsQuery.data?.byDepartment ?? [])]
		.map((item) => item.departmentCode)
		.sort((a, b) => a.localeCompare(b));
	const buildingOptions = [...(filterOptionsQuery.data?.byBuilding ?? [])].sort(
		(a, b) => a.buildingCode.localeCompare(b.buildingCode),
	);

	const recapQuery = useQuery({
		...trpc.penilaian.recapList.queryOptions(filterInput),
		enabled: Boolean(evaluationPeriodId) && canViewAllFinal,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const detailQuery = useQuery({
		...trpc.penilaian.memberDetail.queryOptions({
			evaluationPeriodId,
			targetUserId: selectedTargetUserId ?? "",
		}),
		enabled: Boolean(evaluationPeriodId) && Boolean(selectedTargetUserId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const auditsQuery = useQuery({
		...trpc.penilaian.auditHistory.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId) && canViewPreFinal,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const handleExport = async (aggregateOnly: boolean) => {
		try {
			const result = await trpcClient.penilaian.exportRecapCsv.query({
				...filterInput,
				aggregateOnly,
			});
			triggerCsvDownload(result.filename, result.content);
		} catch (err) {
			toast.error(penilaianErrorMessage(err));
		}
	};

	if (analyticsQuery.isLoading || recapQuery.isLoading) {
		return (
			<Card>
				<CardContent className="p-5">
					<p className="text-body text-muted-foreground">
						Memuat analitik dan rekap seluruh SR…
					</p>
				</CardContent>
			</Card>
		);
	}

	if (analyticsQuery.error || recapQuery.error) {
		return (
			<Card>
				<CardContent className="p-5">
					<p role="alert" className="text-body text-danger">
						{penilaianErrorMessage(analyticsQuery.error ?? recapQuery.error)}
					</p>
				</CardContent>
			</Card>
		);
	}

	const analytics = analyticsQuery.data;
	const recap = recapQuery.data;
	if (!analytics || !recap) return null;

	const pageSize = 15;
	const safePage = Math.min(
		page,
		Math.max(1, Math.ceil(recap.rows.length / pageSize)),
	);
	const pageRows = recap.rows.slice(
		(safePage - 1) * pageSize,
		safePage * pageSize,
	);

	const rankedDepartments = analytics.byDepartment
		.filter((dept) => dept.averageTotalScore !== null)
		.sort((a, b) => (b.averageTotalScore ?? 0) - (a.averageTotalScore ?? 0));
	const departmentExtremes =
		rankedDepartments.length > 1
			? {
					top: rankedDepartments[0],
					bottom: rankedDepartments[rankedDepartments.length - 1],
				}
			: null;

	return (
		<div className="space-y-4">
			<Card>
				<CardContent className="space-y-4 p-5">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-foreground text-subtitle">
								Analitik Kinerja SR · {analytics.period.name}
							</h2>
							<p className="font-normal text-caption text-muted-foreground">
								Status: {formatPeriodStatusLabel(analytics.period.status)} ·
								Versi {analytics.period.version}
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2 print:hidden">
							<IconAction
								icon={Printer}
								label="Cetak / Simpan PDF"
								tooltip="Cetak atau simpan PDF"
								onClick={() => window.print()}
							/>
							<DropdownMenu>
								<DropdownMenuTrigger
									render={
										<Button
											type="button"
											variant="outline"
											size="sm"
											className="gap-1.5"
										/>
									}
								>
									<Download size={14} aria-hidden="true" />
									<span>Ekspor CSV</span>
									<ChevronDown size={14} aria-hidden="true" />
								</DropdownMenuTrigger>
								<DropdownMenuContent align="end">
									<DropdownMenuItem onClick={() => void handleExport(false)}>
										Ekspor Rekap CSV
									</DropdownMenuItem>
									<DropdownMenuItem onClick={() => void handleExport(true)}>
										Ekspor Agregat Departemen
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					</div>

					<div data-keep-cols="" className="grid grid-cols-3 gap-2 sm:gap-3">
						<div className="rounded-xl border border-border bg-surface-subtle p-3.5">
							<p className="font-normal text-caption text-muted-foreground">
								Rata-rata Nilai Total
							</p>
							<p className="mt-1 text-foreground text-title tabular-nums">
								{formatPenilaianScore(analytics.summary.averageTotalScore)}
							</p>
							<p className="font-normal text-caption text-muted-foreground">
								SR yang telah lengkap
							</p>
						</div>
						<div className="rounded-xl border border-border bg-surface-subtle p-3.5">
							<p className="font-normal text-caption text-muted-foreground">
								Nilai Terendah
							</p>
							<p className="mt-1 text-foreground text-title tabular-nums">
								{formatPenilaianScore(analytics.summary.minTotalScore)}
							</p>
						</div>
						<div className="rounded-xl border border-border bg-surface-subtle p-3.5">
							<p className="font-normal text-caption text-muted-foreground">
								Nilai Tertinggi
							</p>
							<p className="mt-1 text-foreground text-title tabular-nums">
								{formatPenilaianScore(analytics.summary.maxTotalScore)}
							</p>
						</div>
					</div>

					<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
						<section
							aria-labelledby="analytics-completion"
							className="flex flex-col rounded-xl border border-border bg-surface p-4"
						>
							<h3
								id="analytics-completion"
								className="text-foreground text-subtitle"
							>
								Kelengkapan Penilaian
							</h3>
							<p className="font-normal text-caption text-muted-foreground">
								SR dengan seluruh komponen nilai terisi
							</p>
							<div className="flex flex-1 items-center justify-center">
								<RadialProgress
									percent={analytics.summary.completionPercentage}
									label="Lengkap"
									height={240}
								/>
							</div>
							<p className="text-center font-normal text-caption text-muted-foreground tabular-nums">
								{analytics.summary.assessedCount} dari{" "}
								{analytics.summary.totalSr} SR lengkap
							</p>
						</section>
						<section
							aria-labelledby="analytics-distribution"
							className="rounded-xl border border-border bg-surface p-4 lg:col-span-2"
						>
							<h3
								id="analytics-distribution"
								className="text-foreground text-subtitle"
							>
								Distribusi Nilai SR
							</h3>
							<p className="font-normal text-caption text-muted-foreground">
								Jumlah SR per rentang nilai total
							</p>
							{analytics.distribution.some((bucket) => bucket.count > 0) ? (
								<BarChart
									categories={analytics.distribution.map((b) => b.label)}
									values={analytics.distribution.map((b) => b.count)}
									seriesName="Jumlah SR"
									label="Distribusi nilai SR"
									token="--chart-2"
									valueSuffix=" SR"
									showValues
									height={260}
								/>
							) : (
								<ChartEmpty message="Belum ada SR dengan nilai lengkap." />
							)}
						</section>
					</div>

					<section
						aria-labelledby="analytics-department"
						className="rounded-xl border border-border bg-surface p-4"
					>
						<div className="flex flex-wrap items-start justify-between gap-2">
							<div>
								<h3
									id="analytics-department"
									className="text-foreground text-subtitle"
								>
									Rata-rata Nilai per Departemen
								</h3>
								<p className="font-normal text-caption text-muted-foreground">
									Angka dalam kurung: SR lengkap / total SR departemen
								</p>
							</div>
							{departmentExtremes && (
								<p className="font-normal text-caption text-muted-foreground tabular-nums">
									Tertinggi{" "}
									<strong className="text-foreground">
										{departmentExtremes.top.departmentCode}
									</strong>{" "}
									(
									{formatPenilaianScore(
										departmentExtremes.top.averageTotalScore,
									)}
									) · terendah{" "}
									<strong className="text-foreground">
										{departmentExtremes.bottom.departmentCode}
									</strong>{" "}
									(
									{formatPenilaianScore(
										departmentExtremes.bottom.averageTotalScore,
									)}
									)
								</p>
							)}
						</div>
						{rankedDepartments.length ? (
							<BarChart
								horizontal
								categories={rankedDepartments.map(
									(dept) =>
										`${dept.departmentCode} (${dept.assessedCount}/${dept.totalSr})`,
								)}
								values={rankedDepartments.map(
									(dept) => dept.averageTotalScore ?? 0,
								)}
								seriesName="Rata-rata nilai"
								label="Rata-rata nilai per departemen"
								showValues
							/>
						) : (
							<ChartEmpty message="Belum ada departemen dengan nilai lengkap." />
						)}
					</section>
				</CardContent>
			</Card>

			<Card>
				<CardContent className="space-y-4 p-5">
					<FilterBar
						title="Filter SR"
						activeCount={[departmentCode, buildingCode].filter(Boolean).length}
						onClear={() => {
							setDepartmentCode("");
							setBuildingCode("");
							setPage(1);
						}}
						search={
							<Input
								aria-label="Cari NIM atau nama SR"
								type="search"
								className="h-11 rounded-xl"
								placeholder="Cari NIM atau nama SR…"
								value={search}
								onChange={(event) => {
									setSearch(event.target.value);
									setPage(1);
								}}
							/>
						}
						fields={() => (
							<>
								<Select
									aria-label="Departemen"
									value={departmentCode}
									onChange={(event) => {
										setDepartmentCode(event.target.value);
										setPage(1);
									}}
								>
									<option value="">Semua departemen</option>
									{departmentOptions.map((code) => (
										<option key={code} value={code}>
											{code}
										</option>
									))}
								</Select>
								<Select
									aria-label="Gedung"
									value={buildingCode}
									onChange={(event) => {
										setBuildingCode(event.target.value);
										setPage(1);
									}}
								>
									<option value="">Semua gedung</option>
									{buildingOptions.map((building) => (
										<option
											key={building.buildingCode}
											value={building.buildingCode}
										>
											{building.buildingName ||
												`Gedung ${building.buildingCode}`}
										</option>
									))}
								</Select>
							</>
						)}
					/>

					{pageRows.length > 0 && (
						<ListGroup label="Rekap nilai SR" className="md:hidden">
							{pageRows.map((row) => (
								<ListRow
									key={row.userId}
									title={row.name}
									supporting={`${row.nim} · ${row.departmentCode} · ${row.buildingCode}`}
									trailing={
										<span className="flex flex-col items-end gap-0.5">
											<span className="text-foreground text-subtitle tabular-nums">
												{formatPenilaianScore(row.totalWeightedScore)}
											</span>
											<StatusDot tone={row.isComplete ? "success" : "warning"}>
												{row.isComplete ? "Lengkap" : "Belum lengkap"}
											</StatusDot>
										</span>
									}
									chevron
									onClick={() => setSelectedTargetUserId(row.userId)}
								/>
							))}
						</ListGroup>
					)}
					<div className="hidden overflow-x-auto md:block">
						<table className="w-full text-left text-body">
							<thead>
								<tr className="border-border border-b font-normal text-caption text-muted-foreground">
									<th className="px-3 py-2 font-semibold">SR</th>
									<th className="px-3 py-2 font-semibold">Dept / Gedung</th>
									<th className="px-3 py-2 font-semibold">Kelengkapan</th>
									<th className="px-3 py-2 text-right font-semibold">
										Total Nilai
									</th>
									<th className="px-3 py-2 text-right font-semibold">
										Kehadiran
									</th>
									<th className="px-3 py-2 text-right font-semibold">
										Poin +/-
									</th>
									<th className="px-3 py-2 text-right font-semibold">
										Eksternal
									</th>
									<th className="px-3 py-2 text-right font-semibold">Aksi</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{pageRows.map((row) => (
									<tr key={row.userId}>
										<td className="px-3 py-2.5">
											<p className="font-semibold text-foreground">
												{row.name}
											</p>
											<p className="font-normal text-caption text-muted-foreground tabular-nums">
												{row.nim}
											</p>
										</td>
										<td className="px-3 py-2.5 font-normal text-caption">
											{row.departmentCode} · {row.buildingCode}
										</td>
										<td className="px-3 py-2.5">
											<span
												className={`rounded-full border px-2 py-0.5 text-caption ${penilaianStatusBadgeClass(row.isComplete ? "APPROVED" : "BELUM_LENGKAP")}`}
											>
												{row.isComplete ? "Lengkap" : "Belum Lengkap"}
											</span>
										</td>
										<td className="px-3 py-2.5 text-right font-bold tabular-nums">
											{formatPenilaianScore(row.totalWeightedScore)}
										</td>
										<td className="px-3 py-2.5 text-right tabular-nums">
											{formatPenilaianScore(row.attendancePointsTotal)}
										</td>
										<td className="px-3 py-2.5 text-right tabular-nums">
											{formatPenilaianScore(row.netAdjustmentPoints)}
										</td>
										<td className="px-3 py-2.5 text-right tabular-nums">
											{formatPenilaianScore(row.externalScoreAverage)}
										</td>
										<td className="px-3 py-2.5 text-right">
											<IconAction
												icon={Eye}
												label={`Lihat detail ${row.name ?? "SR"}`}
												tooltip="Lihat detail"
												size="sm"
												onClick={() => setSelectedTargetUserId(row.userId)}
											/>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
					{recap.rows.length > 15 && (
						<div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-normal text-caption">
							<p className="text-muted-foreground tabular-nums">
								Halaman {Math.min(page, Math.ceil(recap.rows.length / 15))} dari{" "}
								{Math.ceil(recap.rows.length / 15)} · {recap.rows.length} SR
							</p>
							<div className="flex items-center gap-1">
								<IconAction
									icon={ChevronLeft}
									label="Halaman sebelumnya"
									tooltip="Sebelumnya"
									size="sm"
									disabled={page <= 1}
									onClick={() => setPage((p) => Math.max(1, p - 1))}
								/>
								<IconAction
									icon={ChevronRight}
									label="Halaman berikutnya"
									tooltip="Berikutnya"
									size="sm"
									disabled={page >= Math.ceil(recap.rows.length / 15)}
									onClick={() =>
										setPage((p) =>
											Math.min(Math.ceil(recap.rows.length / 15), p + 1),
										)
									}
								/>
							</div>
						</div>
					)}
				</CardContent>
			</Card>

			{canViewPreFinal && auditsQuery.data && auditsQuery.data.length > 0 && (
				<Card>
					<CardContent className="space-y-3 p-5">
						<h3 className="text-foreground text-subtitle">
							Riwayat Audit Penilaian (Terbaru)
						</h3>
						<ul className="divide-y divide-border text-body">
							{auditsQuery.data.slice(0, 15).map((entry) => (
								<li key={entry.id} className="grid gap-0.5 py-2.5">
									<div className="flex flex-wrap items-baseline justify-between gap-x-3">
										<span className="font-semibold text-foreground">
											{formatAuditActionLabel(entry.action)}
										</span>
										<time
											dateTime={new Date(entry.createdAt).toISOString()}
											className="font-normal text-caption text-muted-foreground tabular-nums"
										>
											{auditTimeFormatter.format(new Date(entry.createdAt))}
										</time>
									</div>
									<p className="font-normal text-caption text-muted-foreground">
										{entry.actorName ?? "Sistem"}
										{entry.targetName ? ` → ${entry.targetName}` : ""}
									</p>
									{entry.reason && (
										<p
											className="line-clamp-2 font-normal text-caption text-text-secondary"
											title={entry.reason}
										>
											{entry.reason}
										</p>
									)}
								</li>
							))}
						</ul>
					</CardContent>
				</Card>
			)}

			<Dialog
				open={Boolean(selectedTargetUserId)}
				onOpenChange={(open) => {
					if (!open) setSelectedTargetUserId(null);
				}}
			>
				<DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
					<DialogTitle className="text-foreground text-title">
						Detail Penilaian SR
					</DialogTitle>
					<DialogDescription className="font-normal text-caption text-muted-foreground">
						Rincian nilai indikator, riwayat evaluasi, kehadiran, dan
						penyesuaian poin sesuai hak akses.
					</DialogDescription>
					{detailQuery.isLoading ? (
						<p className="mt-4 text-body text-muted-foreground">
							Memuat detail…
						</p>
					) : detailQuery.error ? (
						<p role="alert" className="mt-4 text-body text-danger">
							{penilaianErrorMessage(detailQuery.error)}
						</p>
					) : detailQuery.data ? (
						<div className="mt-4 space-y-4 text-body">
							<div className="flex flex-wrap items-start justify-between gap-2">
								<div>
									<p className="font-bold text-foreground">
										{detailQuery.data.member.name} (
										{detailQuery.data.member.nim})
									</p>
									<p className="font-normal text-caption text-muted-foreground">
										{detailQuery.data.member.departmentCode} ·{" "}
										{detailQuery.data.member.positionCode} ·{" "}
										{detailQuery.data.member.buildingName}
									</p>
								</div>
								{detailQuery.data.member.thresholdStatus && (
									<span
										className={`rounded-full border px-2.5 py-0.5 text-caption ${penilaianStatusBadgeClass(detailQuery.data.member.thresholdStatus)}`}
									>
										{detailQuery.data.member.thresholdStatus ===
										"MEMENUHI_STANDAR"
											? "Memenuhi Standar"
											: "Perlu Peningkatan"}
									</span>
								)}
							</div>

							<div className="grid grid-cols-2 gap-2 font-normal text-caption sm:grid-cols-3">
								<div className="rounded-lg border border-border p-2.5">
									Event Tahunan (25%):{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.annualWeighted,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									Event Bulanan (10%):{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.monthlyWeighted,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									Event Mingguan (10%):{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.weeklyWeighted,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									Departemen (25%):{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.departmentWeighted,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									GForm SR/Maba (50%):{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.gformWeighted,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border bg-surface-subtle p-2.5">
									Total Berbobot:{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.totalWeightedScore,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									Kehadiran (RESORA / Fallback):{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.detailed?.resoraAttendancePoints,
										)}{" "}
										/{" "}
										{formatPenilaianScore(
											detailQuery.data.member.detailed
												?.fallbackAttendancePoints,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									Poin +/- Bersih:{" "}
									<strong>
										{formatPenilaianScore(
											detailQuery.data.member.netAdjustmentPoints,
										)}
									</strong>
								</div>
								<div className="rounded-lg border border-border p-2.5">
									Eksternal (ASUS/Ditmawa):{" "}
									<strong>
										{detailQuery.data.member.externalScoreAverage !== null
											? `${formatPenilaianScore(detailQuery.data.member.externalScoreAverage)} / 50`
											: "—"}
									</strong>
								</div>
							</div>

							{detailQuery.data.member.detailed && (
								<>
									{detailQuery.data.member.detailed.eventHistory.length > 0 && (
										<div className="space-y-1.5">
											<p className="text-caption text-foreground">
												Rincian Indikator Event
											</p>
											<div className="space-y-1.5">
												{detailQuery.data.member.detailed.eventHistory.map(
													(evt) => (
														<div
															key={evt.periodEventId}
															className="rounded-lg border border-border bg-surface-subtle px-3 py-2 font-normal text-caption"
														>
															<div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-foreground">
																<span>
																	{evt.title} ({evt.category})
																</span>
																<span className="tabular-nums">
																	Rata-rata{" "}
																	{formatPenilaianScore(evt.rawAverage)} ·
																	Berbobot{" "}
																	{formatPenilaianScore(evt.weightedScore)}
																</span>
															</div>
															{evt.indicators && (
																<p className="mt-1 text-muted-foreground tabular-nums">
																	Komitmen{" "}
																	{formatPenilaianScore(
																		evt.indicators.commitment,
																	)}{" "}
																	· Teamwork{" "}
																	{formatPenilaianScore(
																		evt.indicators.teamwork,
																	)}{" "}
																	· Sikap{" "}
																	{formatPenilaianScore(
																		evt.indicators.attitude,
																	)}{" "}
																	· Kontribusi{" "}
																	{formatPenilaianScore(
																		evt.indicators.contribution,
																	)}
																</p>
															)}
														</div>
													),
												)}
											</div>
										</div>
									)}

									{detailQuery.data.member.detailed.departmentQuarters.length >
										0 && (
										<div className="space-y-1.5">
											<p className="text-caption text-foreground">
												Rincian Indikator Departemen
											</p>
											{detailQuery.data.member.detailed.departmentQuarters.map(
												(q) => (
													<div
														key={q.quarterNumber}
														className="rounded-lg border border-border bg-surface-subtle px-3 py-2 font-normal text-caption"
													>
														<div className="flex justify-between font-semibold">
															<span>Kuartal {q.quarterNumber}</span>
															<span className="tabular-nums">
																Rata-rata {formatPenilaianScore(q.rawAverage)} ·
																Berbobot {formatPenilaianScore(q.weightedScore)}
															</span>
														</div>
														<p className="mt-1 text-muted-foreground tabular-nums">
															Komitmen {formatPenilaianScore(q.commitment)} ·
															Teamwork {formatPenilaianScore(q.teamwork)} ·
															Sikap {formatPenilaianScore(q.attitude)} ·
															Kontribusi {formatPenilaianScore(q.contribution)}
														</p>
													</div>
												),
											)}
										</div>
									)}

									{detailQuery.data.member.detailed.fallbackEntries.length >
										0 && (
										<div className="space-y-1">
											<p className="text-caption text-foreground">
												Detail Kehadiran Fallback / Sidak
											</p>
											<ul className="space-y-1 font-normal text-caption">
												{detailQuery.data.member.detailed.fallbackEntries.map(
													(fb) => (
														<li
															key={fb.id}
															className="flex justify-between rounded border border-border px-2.5 py-1.5"
														>
															<span>
																{fb.activityTitle} ({fb.activityDate})
															</span>
															<span className="font-semibold tabular-nums">
																{formatPenilaianScore(fb.earnedPoints)} /{" "}
																{formatPenilaianScore(fb.maxPoints)}
															</span>
														</li>
													),
												)}
											</ul>
										</div>
									)}

									{detailQuery.data.member.detailed.pointTransactions.length >
										0 && (
										<div className="space-y-1">
											<p className="text-caption text-foreground">
												Riwayat Transaksi Poin
											</p>
											<ul className="space-y-1 font-normal text-caption">
												{detailQuery.data.member.detailed.pointTransactions.map(
													(pt) => (
														<li
															key={pt.id}
															className="flex justify-between gap-2 rounded border border-border px-2.5 py-1.5"
														>
															<span>
																{pt.category}: {pt.reason} ({pt.status})
															</span>
															<span className="shrink-0 font-semibold tabular-nums">
																{pt.transactionType === "ADDITION" ? "+" : "-"}
																{formatPenilaianScore(pt.points)}
															</span>
														</li>
													),
												)}
											</ul>
										</div>
									)}

									{detailQuery.data.member.detailed.evaluatorDetails && (
										<div className="space-y-2 rounded-xl border border-border bg-surface-subtle p-3">
											<p className="text-caption text-foreground">
												Identitas Penilai & Komentar (Khusus HCO & SUPERADMIN)
											</p>
											{detailQuery.data.member.detailed.evaluatorDetails
												.eventScores.length > 0 && (
												<div className="space-y-1">
													<p className="text-caption text-muted-foreground">
														Penilaian Event
													</p>
													{detailQuery.data.member.detailed.evaluatorDetails.eventScores.map(
														(es) => (
															<div
																key={es.id}
																className="rounded border border-border bg-surface px-2.5 py-1.5 font-normal text-caption"
															>
																<p className="font-medium text-foreground">
																	{es.eventTitle} · Penilai: {es.evaluatorName}{" "}
																	({formatPenilaianScore(es.averageScore)})
																</p>
																<p className="font-normal text-caption text-muted-foreground tabular-nums">
																	K:{es.commitment} · T:{es.teamwork} · S:
																	{es.attitude} · Kt:{es.contribution}
																</p>
																{es.comment && (
																	<p className="mt-0.5 text-foreground italic">
																		“{es.comment}”
																	</p>
																)}
															</div>
														),
													)}
												</div>
											)}
											{detailQuery.data.member.detailed.evaluatorDetails
												.departmentScores.length > 0 && (
												<div className="space-y-1">
													<p className="text-caption text-muted-foreground">
														Penilaian Departemen
													</p>
													{detailQuery.data.member.detailed.evaluatorDetails.departmentScores.map(
														(ds) => (
															<div
																key={ds.id}
																className="rounded border border-border bg-surface px-2.5 py-1.5 font-normal text-caption"
															>
																<p className="font-medium text-foreground">
																	Q{ds.quarterNumber} · Penilai:{" "}
																	{ds.evaluatorName} (
																	{formatPenilaianScore(ds.averageScore)})
																</p>
																<p className="font-normal text-caption text-muted-foreground tabular-nums">
																	K:{ds.commitment} · T:{ds.teamwork} · S:
																	{ds.attitude} · Kt:{ds.contribution}
																</p>
																{ds.comment && (
																	<p className="mt-0.5 text-foreground italic">
																		“{ds.comment}”
																	</p>
																)}
															</div>
														),
													)}
												</div>
											)}
											{detailQuery.data.member.detailed.evaluatorDetails
												.gformResponses.length > 0 && (
												<div className="space-y-1">
													<p className="text-caption text-muted-foreground">
														Respons GForm (Responden & Komentar)
													</p>
													{detailQuery.data.member.detailed.evaluatorDetails.gformResponses.map(
														(gf) => (
															<div
																key={gf.id}
																className="rounded border border-border bg-surface px-2.5 py-1.5 font-normal text-caption"
															>
																<p className="font-medium text-foreground">
																	{gf.sourceType === "SR_MABA"
																		? "GForm SR/Maba"
																		: "Eksternal"}{" "}
																	S{gf.cycleNumber} · {gf.respondentKey} (
																	{gf.respondentRole}) · Skor {gf.totalScore}
																</p>
																{gf.comment && (
																	<p className="mt-0.5 text-foreground italic">
																		“{gf.comment}”
																	</p>
																)}
															</div>
														),
													)}
												</div>
											)}
										</div>
									)}
								</>
							)}

							{detailQuery.data.member.missingComponents.length > 0 && (
								<p className="font-normal text-caption text-warning">
									Belum lengkap:{" "}
									{detailQuery.data.member.missingComponents.join(", ")}
								</p>
							)}
						</div>
					) : null}
					<div className="mt-5 flex justify-end">
						<DialogClose
							render={
								<Button type="button" variant="outline" className="min-h-11">
									Tutup
								</Button>
							}
						/>
					</div>
				</DialogContent>
			</Dialog>
		</div>
	);
}
