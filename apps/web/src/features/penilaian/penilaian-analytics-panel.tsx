"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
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
	Award,
	ChevronDown,
	ClipboardCheck,
	Download,
	Edit3,
	EllipsisVertical,
	Eye,
	Printer,
	TrendingDown,
	TrendingUp,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	BarChart,
	ChartEmpty,
	RadialProgress,
} from "@/components/charts/charts";
import { FilterBar } from "@/components/native/filter";
import {
	ListMessage,
	ListSkeleton,
	Segmented,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { IconAction } from "@/components/ui/icon-action";
import { cn } from "@/lib/utils";
import { trpc, trpcClient } from "@/utils/trpc";
import { CorrectScoreSheet } from "./penilaian-admin-panel";
import { ManualScoreSheet } from "./penilaian-manual-score-sheet";
import {
	CompactList,
	CompactRow,
	DataCard,
	FilterPills,
	InfoTip,
	MetricTile,
	MissingComponentsList,
	PaginationBar,
	PenilaianCallout,
	PenilaianStack,
	PenilaianSurface,
	StatCard,
	StatRows,
} from "./penilaian-shared";
import {
	formatAuditActionLabel,
	formatPenilaianScore,
	penilaianErrorMessage,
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

export type AnalyticsView = "summary" | "members" | "audit";
type SortOption = "name" | "score_desc" | "score_asc" | "incomplete_first";
type DetailTab = "summary" | "breakdown" | "evaluators";

export function PenilaianAnalyticsPanel({
	evaluationPeriodId,
	periodStatus,
	canManageGovernance = false,
	canManageManual = false,
	canViewPreFinal,
	canViewAllFinal,
	view: viewTab,
	onViewChange: setViewTab,
}: {
	/** Owned by the workspace so phones can merge it with the sibling views. */
	view: AnalyticsView;
	onViewChange: (next: AnalyticsView) => void;
	evaluationPeriodId: string;
	periodStatus?: "OPEN" | "FINAL" | "REVISING";
	canManageGovernance?: boolean;
	canManageManual?: boolean;
	canViewPreFinal: boolean;
	canViewAllFinal: boolean;
}) {
	const [chartTab, setChartTab] = useState<"distribution" | "department">(
		"distribution",
	);
	const [search, setSearch] = useState("");
	const [departmentCode, setDepartmentCode] = useState("");
	const [buildingCode, setBuildingCode] = useState("");
	const [sortBy, setSortBy] = useState<SortOption>("name");
	const [page, setPage] = useState(1);
	const [selectedTargetUserId, setSelectedTargetUserId] = useState<
		string | null
	>(null);
	const [detailTab, setDetailTab] = useState<DetailTab>("summary");
	const [correctOpen, setCorrectOpen] = useState(false);
	const [manualScoreOpen, setManualScoreOpen] = useState(false);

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
		return <ListSkeleton rows={5} label="Memuat analitik dan rekap SR…" />;
	}

	if (analyticsQuery.error || recapQuery.error) {
		return (
			<ListMessage
				alert
				title="Analitik gagal dimuat"
				description={penilaianErrorMessage(
					analyticsQuery.error ?? recapQuery.error,
				)}
			/>
		);
	}

	const analytics = analyticsQuery.data;
	const recap = recapQuery.data;
	if (!analytics || !recap) return null;

	const sortedRows = [...recap.rows].sort((a, b) => {
		if (sortBy === "score_desc") {
			return (
				(b.totalWeightedScore ?? -1) - (a.totalWeightedScore ?? -1) ||
				(a.name ?? "").localeCompare(b.name ?? "", "id")
			);
		}
		if (sortBy === "score_asc") {
			return (
				(a.totalWeightedScore ?? Number.POSITIVE_INFINITY) -
					(b.totalWeightedScore ?? Number.POSITIVE_INFINITY) ||
				(a.name ?? "").localeCompare(b.name ?? "", "id")
			);
		}
		if (sortBy === "incomplete_first") {
			return (
				Number(a.isComplete) - Number(b.isComplete) ||
				(a.name ?? "").localeCompare(b.name ?? "", "id")
			);
		}
		return (a.name ?? "").localeCompare(b.name ?? "", "id");
	});

	const pageSize = 15;
	const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
	const safePage = Math.min(page, totalPages);
	const pageRows = sortedRows.slice(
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

	const openMemberDetail = (userId: string) => {
		setDetailTab("summary");
		setSelectedTargetUserId(userId);
	};

	const viewOptions: Array<{ value: AnalyticsView; label: string }> = [
		{ value: "summary", label: "Ringkasan" },
		{ value: "members", label: `Daftar SR (${recap.rows.length})` },
		...(canViewPreFinal
			? [{ value: "audit" as const, label: "Audit & Koreksi" }]
			: []),
	];

	const detailMember = detailQuery.data?.member;
	const hasEvaluatorDetails = Boolean(detailMember?.detailed?.evaluatorDetails);

	// Phones: manual input, print and export share one overflow menu.
	const mobileActions = (
		<DropdownMenu>
			<DropdownMenuTrigger
				className="n-icon-btn size-11! shrink-0 md:hidden print:hidden"
				aria-label="Aksi rekap: cetak dan ekspor"
			>
				<EllipsisVertical aria-hidden="true" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="n-menu">
				{(canManageManual || canManageGovernance) &&
					periodStatus !== "FINAL" && (
						<DropdownMenuItem onClick={() => setManualScoreOpen(true)}>
							<Edit3 aria-hidden="true" />
							Input Manual
						</DropdownMenuItem>
					)}
				<DropdownMenuItem onClick={() => window.print()}>
					<Printer aria-hidden="true" />
					Cetak / Simpan PDF
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => void handleExport(false)}>
					<Download aria-hidden="true" />
					Ekspor Rekap Semua SR
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => void handleExport(true)}>
					<Download aria-hidden="true" />
					Ekspor Agregat Departemen
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);

	return (
		<PenilaianStack>
			<div className="hidden flex-wrap items-center justify-between gap-3 md:flex print:hidden">
				<Segmented
					label="Bagian hasil penilaian SR"
					value={viewTab}
					onChange={setViewTab}
					options={viewOptions}
				/>

				<div className="flex flex-wrap items-center gap-2">
					{(canManageManual || canManageGovernance) &&
						periodStatus !== "FINAL" && (
							<Button
								type="button"
								variant="tonal"
								size="sm"
								leftIcon={<Edit3 className="size-3.5" aria-hidden="true" />}
								onClick={() => setManualScoreOpen(true)}
							>
								Input Manual
							</Button>
						)}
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
								Ekspor Rekap Semua SR
							</DropdownMenuItem>
							<DropdownMenuItem onClick={() => void handleExport(true)}>
								Ekspor Agregat Departemen
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>

			{/* Sub-view 1: Summary & Charts */}
			{viewTab === "summary" && (
				<PenilaianStack>
					{/* Phones: one headline score instead of four tiles and a radial chart */}
					<PenilaianSurface className="space-y-3 md:hidden">
						<div className="flex items-start justify-between gap-2">
							<div className="min-w-0">
								<h2 className="font-normal text-caption text-text-secondary">
									Rata-rata total · dari SR yang lengkap
								</h2>
								<p className="font-bold text-foreground text-metric tabular-nums">
									{formatPenilaianScore(analytics.summary.averageTotalScore)}
								</p>
							</div>
							<div className="-mt-1.5 -mr-1.5">{mobileActions}</div>
						</div>
						<div className="space-y-1.5">
							<div className="flex items-baseline justify-between gap-2 text-caption">
								<span className="text-text-secondary">Kelengkapan</span>
								<span className="font-semibold text-foreground tabular-nums">
									{analytics.summary.assessedCount} /{" "}
									{analytics.summary.totalSr} SR (
									{analytics.summary.completionPercentage}%)
								</span>
							</div>
							<div
								role="progressbar"
								aria-label="Kelengkapan penilaian SR"
								aria-valuemin={0}
								aria-valuemax={100}
								aria-valuenow={analytics.summary.completionPercentage}
								className="h-2 overflow-hidden rounded-full bg-[var(--chart-track)]"
							>
								<div
									className="h-full rounded-full bg-primary"
									style={{
										width: `${analytics.summary.completionPercentage}%`,
									}}
								/>
							</div>
						</div>
						<dl className="grid grid-cols-2 divide-x divide-border border-border border-t pt-2.5">
							<div className="pr-3">
								<dt className="flex items-center gap-1 text-caption text-text-secondary">
									<TrendingUp
										className="size-3.5 text-success"
										aria-hidden="true"
									/>
									Tertinggi
								</dt>
								<dd className="font-semibold text-foreground text-subtitle tabular-nums">
									{formatPenilaianScore(analytics.summary.maxTotalScore)}
								</dd>
							</div>
							<div className="pl-3">
								<dt className="flex items-center gap-1 text-caption text-text-secondary">
									<TrendingDown
										className="size-3.5 text-warning"
										aria-hidden="true"
									/>
									Terendah
								</dt>
								<dd className="font-semibold text-foreground text-subtitle tabular-nums">
									{formatPenilaianScore(analytics.summary.minTotalScore)}
								</dd>
							</div>
						</dl>
					</PenilaianSurface>

					<div className="n-stat-grid max-md:hidden!">
						<StatCard
							tone="primary"
							icon={<Award aria-hidden="true" />}
							value={formatPenilaianScore(analytics.summary.averageTotalScore)}
							label="Rata-rata Total"
							hint="Dari SR yang lengkap"
						/>
						<StatCard
							tone="info"
							icon={<ClipboardCheck aria-hidden="true" />}
							value={analytics.summary.assessedCount}
							unit={`/ ${analytics.summary.totalSr} SR`}
							label="Kelengkapan"
							hint={`${analytics.summary.completionPercentage}% selesai`}
						/>
						<StatCard
							tone="success"
							icon={<TrendingUp aria-hidden="true" />}
							value={formatPenilaianScore(analytics.summary.maxTotalScore)}
							label="Nilai Tertinggi"
						/>
						<StatCard
							tone="warning"
							icon={<TrendingDown aria-hidden="true" />}
							value={formatPenilaianScore(analytics.summary.minTotalScore)}
							label="Nilai Terendah"
						/>
					</div>

					<div className="md:hidden print:hidden">
						<FilterPills
							label="Pilih grafik"
							value={chartTab}
							onChange={setChartTab}
							options={[
								{ value: "distribution", label: "Distribusi nilai" },
								{ value: "department", label: "Per departemen" },
							]}
						/>
					</div>

					<div
						className={cn(
							"grid grid-cols-1 gap-5 lg:grid-cols-3",
							chartTab !== "distribution" && "max-md:hidden",
						)}
					>
						<PenilaianSurface className="hidden flex-col space-y-2 md:flex">
							<div className="flex items-center gap-1.5">
								<h3 className="text-foreground text-subtitle">
									Kelengkapan Penilaian
								</h3>
								<InfoTip
									label="Info kelengkapan penilaian"
									content="Persentase SR aktif yang seluruh komponen wajibnya sudah terisi."
								/>
							</div>
							<div className="flex flex-1 items-center justify-center">
								<RadialProgress
									percent={analytics.summary.completionPercentage}
									label="Lengkap"
									height={220}
								/>
							</div>
							<p className="text-center font-normal text-caption text-text-secondary tabular-nums">
								{analytics.summary.assessedCount} dari{" "}
								{analytics.summary.totalSr} SR lengkap
							</p>
						</PenilaianSurface>

						<PenilaianSurface className="space-y-2 lg:col-span-2">
							<div className="flex items-center gap-1.5">
								<h3 className="text-foreground text-subtitle">
									Distribusi Nilai SR
								</h3>
								<InfoTip
									label="Info distribusi nilai SR"
									content="Sebaran jumlah SR berdasarkan rentang total nilai berbobot."
								/>
							</div>
							{analytics.distribution.some((bucket) => bucket.count > 0) ? (
								<BarChart
									categories={analytics.distribution.map((b) => b.label)}
									values={analytics.distribution.map((b) => b.count)}
									seriesName="Jumlah SR"
									label="Distribusi nilai SR"
									token="--chart-2"
									valueSuffix=" SR"
									showValues
									height={240}
								/>
							) : (
								<ChartEmpty message="Belum ada SR dengan nilai lengkap." />
							)}
						</PenilaianSurface>
					</div>

					<PenilaianSurface
						className={cn(
							"space-y-3",
							chartTab !== "department" && "max-md:hidden",
						)}
					>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex items-center gap-1.5">
								<h3 className="text-foreground text-subtitle">
									Rata-rata Nilai per Departemen
								</h3>
								<InfoTip
									label="Info rata-rata per departemen"
									content="Angka dalam kurung menunjukkan jumlah SR yang sudah lengkap dibanding total SR di departemen tersebut."
								/>
							</div>
							{departmentExtremes && (
								<p className="font-normal text-caption text-text-secondary tabular-nums">
									Tertinggi{" "}
									<strong className="text-foreground">
										{departmentExtremes.top.departmentCode}
									</strong>{" "}
									(
									{formatPenilaianScore(
										departmentExtremes.top.averageTotalScore,
									)}
									) · Terendah{" "}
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
					</PenilaianSurface>
				</PenilaianStack>
			)}

			{/* Sub-view 2: All SR Table */}
			{viewTab === "members" && (
				<DataCard
					stickyToolbar
					title="Rekap Nilai Seluruh SR"
					tip="Klik ikon detail pada tiap baris untuk melihat rincian indikator, kehadiran, poin ±, dan komentar."
					toolbar={
						<div className="w-full">
							<FilterBar
								title="Filter SR"
								trailing={<span className="md:hidden">{mobileActions}</span>}
								activeCount={
									[departmentCode, buildingCode].filter(Boolean).length
								}
								onClear={() => {
									setDepartmentCode("");
									setBuildingCode("");
									setPage(1);
								}}
								search={
									<Input
										aria-label="Cari NIM atau nama SR"
										type="search"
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
										<Select
											aria-label="Urutkan daftar SR"
											value={sortBy}
											onChange={(event) => {
												setSortBy(event.target.value as SortOption);
												setPage(1);
											}}
										>
											<option value="name">Urut: Nama A–Z</option>
											<option value="score_desc">Urut: Nilai Tertinggi</option>
											<option value="score_asc">Urut: Nilai Terendah</option>
											<option value="incomplete_first">
												Urut: Belum Lengkap Dulu
											</option>
										</Select>
									</>
								)}
							/>
						</div>
					}
					footer={
						totalPages > 1 ? (
							<PaginationBar
								page={safePage}
								totalPages={totalPages}
								totalItems={sortedRows.length}
								itemLabel="SR"
								onPageChange={setPage}
							/>
						) : undefined
					}
				>
					{pageRows.length === 0 ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Tidak ada SR yang cocok"
								description="Ubah filter atau kata pencarian."
							/>
						</div>
					) : (
						<>
							{/* Phones: complete is the norm, so only incomplete rows get a badge */}
							<div className="border-border border-t md:hidden">
								<CompactList label="Rekap nilai SR">
									{pageRows.map((row) => (
										<CompactRow
											key={row.userId}
											title={row.name}
											supporting={`${row.nim} · ${row.departmentCode} · ${row.buildingCode}`}
											trailing={
												<span className="flex flex-col items-end gap-0.5">
													<span className="font-semibold text-foreground text-subtitle tabular-nums">
														{formatPenilaianScore(row.totalWeightedScore)}
													</span>
													{row.isComplete ? (
														<span className="sr-only">Lengkap</span>
													) : (
														<StatusDot tone="warning">Belum</StatusDot>
													)}
												</span>
											}
											onClick={() => openMemberDetail(row.userId)}
										/>
									))}
								</CompactList>
							</div>

							<div className="hidden overflow-x-auto border-border border-t md:block">
								<table className="w-full text-left text-body">
									<thead>
										<tr className="border-border border-b bg-surface-subtle/50 text-caption text-text-secondary">
											<th className="px-5 py-3 font-semibold">
												Senior Resident
											</th>
											<th className="px-3 py-3 font-semibold">Dept / Gedung</th>
											<th className="px-3 py-3 font-semibold">Status</th>
											<th className="px-3 py-3 text-right font-semibold">
												Total Nilai
											</th>
											<th className="px-3 py-3 text-right font-semibold">
												Kehadiran
											</th>
											<th className="px-3 py-3 text-right font-semibold">
												Poin ±
											</th>
											<th className="px-3 py-3 text-right font-semibold">
												Eksternal
											</th>
											<th className="px-5 py-3 text-right font-semibold">
												Aksi
											</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border">
										{pageRows.map((row) => (
											<tr
												key={row.userId}
												className="transition-colors hover:bg-surface-hover"
											>
												<td className="px-5 py-3">
													<p className="font-semibold text-foreground">
														{row.name}
													</p>
													<p className="font-normal text-caption text-text-secondary tabular-nums">
														{row.nim}
													</p>
												</td>
												<td className="px-3 py-3 font-normal text-caption text-text-secondary">
													{row.departmentCode} · {row.buildingCode}
												</td>
												<td className="px-3 py-3">
													<StatusDot
														tone={row.isComplete ? "success" : "warning"}
													>
														{row.isComplete ? "Lengkap" : "Belum"}
													</StatusDot>
												</td>
												<td className="px-3 py-3 text-right font-bold text-foreground tabular-nums">
													{formatPenilaianScore(row.totalWeightedScore)}
												</td>
												<td className="px-3 py-3 text-right tabular-nums">
													{formatPenilaianScore(row.attendancePointsTotal)}
												</td>
												<td className="px-3 py-3 text-right tabular-nums">
													{formatPenilaianScore(row.netAdjustmentPoints)}
												</td>
												<td className="px-3 py-3 text-right tabular-nums">
													{formatPenilaianScore(row.externalScoreAverage)}
												</td>
												<td className="px-5 py-3 text-right">
													<Button
														type="button"
														size="sm"
														variant="outline"
														leftIcon={
															<Eye className="size-3.5" aria-hidden="true" />
														}
														onClick={() => openMemberDetail(row.userId)}
													>
														Lihat Detail
													</Button>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</>
					)}
				</DataCard>
			)}

			{/* Sub-view 3: Audit & Score Correction */}
			{viewTab === "audit" && canViewPreFinal && (
				<DataCard
					title="Riwayat Audit & Koreksi"
					tip="Semua perubahan konfigurasi periode, finalisasi, pembukaan revisi, dan koreksi nilai tercatat otomatis di sini."
					actions={
						canManageGovernance && periodStatus !== "FINAL" ? (
							<Button
								type="button"
								size="sm"
								leftIcon={<Edit3 className="size-4" aria-hidden="true" />}
								onClick={() => setCorrectOpen(true)}
							>
								Koreksi Nilai SR
							</Button>
						) : undefined
					}
				>
					{auditsQuery.isLoading ? (
						<div className="p-4 sm:p-5">
							<ListSkeleton rows={4} label="Memuat riwayat audit…" />
						</div>
					) : auditsQuery.error ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								alert
								title="Riwayat audit gagal dimuat"
								description={penilaianErrorMessage(auditsQuery.error)}
							/>
						</div>
					) : !auditsQuery.data?.length ? (
						<div className="p-4 sm:p-5">
							<ListMessage
								title="Belum ada catatan audit"
								description="Aktivitas pengelolaan pada periode ini akan tercatat di sini."
							/>
						</div>
					) : (
						<ul className="divide-y divide-border border-border border-t">
							{auditsQuery.data.slice(0, 25).map((entry) => (
								<li
									key={entry.id}
									className="space-y-0.5 px-3.5 py-2.5 sm:px-5 md:space-y-1 md:py-3.5"
								>
									<div className="flex flex-wrap items-baseline justify-between gap-x-2">
										<span className="font-semibold text-foreground text-label">
											{formatAuditActionLabel(entry.action)}
										</span>
										<time
											dateTime={new Date(entry.createdAt).toISOString()}
											className="font-normal text-caption text-text-secondary tabular-nums"
										>
											{auditTimeFormatter.format(new Date(entry.createdAt))}
										</time>
									</div>
									<p className="font-normal text-caption text-text-secondary">
										{entry.actorName ?? "Sistem"}
										{entry.targetName ? ` → ${entry.targetName}` : ""}
									</p>
									{entry.reason && (
										<p className="font-normal text-caption text-foreground">
											{entry.reason}
										</p>
									)}
								</li>
							))}
						</ul>
					)}
				</DataCard>
			)}

			{/* Unified BottomSheet for Member Detail */}
			<BottomSheet
				open={Boolean(selectedTargetUserId)}
				onOpenChange={(open) => {
					if (!open) setSelectedTargetUserId(null);
				}}
				title={detailMember?.name ?? "Detail Penilaian SR"}
				description={
					detailMember
						? `${detailMember.nim} · ${detailMember.departmentCode} · ${detailMember.positionCode} · ${detailMember.buildingName}`
						: undefined
				}
			>
				{detailQuery.isLoading ? (
					<ListSkeleton rows={4} label="Memuat detail penilaian…" />
				) : detailQuery.error ? (
					<ListMessage
						alert
						title="Detail gagal dimuat"
						description={penilaianErrorMessage(detailQuery.error)}
					/>
				) : detailMember ? (
					<div className="space-y-4">
						<FilterPills
							label="Bagian detail penilaian SR"
							value={detailTab}
							onChange={setDetailTab}
							options={[
								{ value: "summary", label: "Ringkasan" },
								{ value: "breakdown", label: "Rincian" },
								...(hasEvaluatorDetails
									? [{ value: "evaluators" as const, label: "Penilai" }]
									: []),
							]}
						/>

						{detailTab === "summary" && (
							<div className="space-y-3">
								{detailMember.thresholdStatus && (
									<StatusDot
										tone={
											detailMember.thresholdStatus === "MEMENUHI_STANDAR"
												? "success"
												: "danger"
										}
									>
										{detailMember.thresholdStatus === "MEMENUHI_STANDAR"
											? "Memenuhi Standar"
											: "Perlu Peningkatan"}
									</StatusDot>
								)}

								<div className="md:hidden">
									<div className="flex items-baseline justify-between gap-3 rounded-xl bg-surface-subtle px-3.5 py-2.5">
										<span className="text-caption text-text-secondary">
											Total Berbobot
										</span>
										<span className="font-bold text-metric text-primary-text tabular-nums">
											{formatPenilaianScore(detailMember.totalWeightedScore)}
										</span>
									</div>
									<StatRows
										className="px-1"
										items={[
											{
												label: "Event Tahunan",
												hint: "25%",
												value: formatPenilaianScore(
													detailMember.annualWeighted,
												),
											},
											{
												label: "Event Bulanan",
												hint: "10%",
												value: formatPenilaianScore(
													detailMember.monthlyWeighted,
												),
											},
											{
												label: "Event Mingguan",
												hint: "10%",
												value: formatPenilaianScore(
													detailMember.weeklyWeighted,
												),
											},
											{
												label: "Departemen",
												hint: "25%",
												value: formatPenilaianScore(
													detailMember.departmentWeighted,
												),
											},
											{
												label: "GForm SR/Maba",
												hint: "50%",
												value: formatPenilaianScore(detailMember.gformWeighted),
											},
											{
												label: "Kehadiran",
												hint: `RESORA ${formatPenilaianScore(detailMember.detailed?.resoraAttendancePoints)} · FB ${formatPenilaianScore(detailMember.detailed?.fallbackAttendancePoints)}`,
												value: formatPenilaianScore(
													detailMember.attendancePointsTotal,
												),
											},
											{
												label: "Poin ± Bersih",
												value: formatPenilaianScore(
													detailMember.netAdjustmentPoints,
												),
											},
											{
												label: "Eksternal",
												value:
													detailMember.externalScoreAverage !== null
														? `${formatPenilaianScore(detailMember.externalScoreAverage)} / 50`
														: "—",
											},
										]}
									/>
								</div>

								<div className="hidden gap-2.5 md:grid md:grid-cols-3">
									<MetricTile
										label="Total Berbobot"
										value={formatPenilaianScore(
											detailMember.totalWeightedScore,
										)}
										tone="primary"
									/>
									<MetricTile
										label="Event Tahunan"
										value={formatPenilaianScore(detailMember.annualWeighted)}
										hint="25%"
									/>
									<MetricTile
										label="Event Bulanan"
										value={formatPenilaianScore(detailMember.monthlyWeighted)}
										hint="10%"
									/>
									<MetricTile
										label="Event Mingguan"
										value={formatPenilaianScore(detailMember.weeklyWeighted)}
										hint="10%"
									/>
									<MetricTile
										label="Departemen"
										value={formatPenilaianScore(
											detailMember.departmentWeighted,
										)}
										hint="25%"
									/>
									<MetricTile
										label="GForm SR/Maba"
										value={formatPenilaianScore(detailMember.gformWeighted)}
										hint="50%"
									/>
									<MetricTile
										label="Kehadiran"
										value={formatPenilaianScore(
											detailMember.attendancePointsTotal,
										)}
										hint={`RESORA ${formatPenilaianScore(detailMember.detailed?.resoraAttendancePoints)} · FB ${formatPenilaianScore(detailMember.detailed?.fallbackAttendancePoints)}`}
									/>
									<MetricTile
										label="Poin ± Bersih"
										value={formatPenilaianScore(
											detailMember.netAdjustmentPoints,
										)}
									/>
									<MetricTile
										label="Eksternal"
										value={
											detailMember.externalScoreAverage !== null
												? `${formatPenilaianScore(detailMember.externalScoreAverage)} / 50`
												: "—"
										}
									/>
								</div>

								{detailMember.missingComponents.length > 0 && (
									<details className="overflow-hidden rounded-xl border border-warning/30 bg-[var(--warning-tint)]">
										<summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 font-semibold text-caption text-warning">
											<span>
												Kurang {detailMember.missingComponents.length} komponen
												wajib
											</span>
											<span className="font-normal underline">
												Lihat rincian
											</span>
										</summary>
										<div className="border-warning/20 border-t px-3 py-2.5">
											<MissingComponentsList
												items={detailMember.missingComponents}
												compact
											/>
										</div>
									</details>
								)}
							</div>
						)}

						{detailTab === "breakdown" && detailMember.detailed && (
							<div className="space-y-4">
								{detailMember.detailed.eventHistory.length > 0 && (
									<div className="space-y-2">
										<p className="text-foreground text-label">
											Rincian Event ({detailMember.detailed.eventHistory.length}
											)
										</p>
										{detailMember.detailed.eventHistory.map((evt) => (
											<div
												key={evt.periodEventId}
												className="space-y-1 rounded-xl bg-surface-subtle p-3 font-normal text-caption"
											>
												<div className="flex flex-wrap justify-between gap-2 font-semibold text-foreground">
													<span>
														{evt.title} ({evt.category})
													</span>
													<span className="tabular-nums">
														Rata {formatPenilaianScore(evt.rawAverage)} ·
														Berbobot {formatPenilaianScore(evt.weightedScore)}
													</span>
												</div>
												{evt.indicators && (
													<p className="text-text-secondary tabular-nums">
														K:{formatPenilaianScore(evt.indicators.commitment)}{" "}
														· T:{formatPenilaianScore(evt.indicators.teamwork)}{" "}
														· S:{formatPenilaianScore(evt.indicators.attitude)}{" "}
														· Kt:
														{formatPenilaianScore(evt.indicators.contribution)}
													</p>
												)}
											</div>
										))}
									</div>
								)}

								{detailMember.detailed.departmentQuarters.length > 0 && (
									<div className="space-y-2">
										<p className="text-foreground text-label">
											Rincian Departemen
										</p>
										{detailMember.detailed.departmentQuarters.map((q) => (
											<div
												key={q.quarterNumber}
												className="space-y-1 rounded-xl bg-surface-subtle p-3 font-normal text-caption"
											>
												<div className="flex justify-between font-semibold text-foreground">
													<span>Triwulan {q.quarterNumber}</span>
													<span className="tabular-nums">
														Rata {formatPenilaianScore(q.rawAverage)} · Berbobot{" "}
														{formatPenilaianScore(q.weightedScore)}
													</span>
												</div>
												<p className="text-text-secondary tabular-nums">
													K:{formatPenilaianScore(q.commitment)} · T:
													{formatPenilaianScore(q.teamwork)} · S:
													{formatPenilaianScore(q.attitude)} · Kt:
													{formatPenilaianScore(q.contribution)}
												</p>
											</div>
										))}
									</div>
								)}

								{detailMember.detailed.fallbackEntries.length > 0 && (
									<div className="space-y-1.5">
										<p className="text-foreground text-label">
											Kehadiran Fallback / Sidak
										</p>
										{detailMember.detailed.fallbackEntries.map((fb) => (
											<div
												key={fb.id}
												className="flex justify-between rounded-xl bg-surface-subtle px-3 py-2 font-normal text-caption"
											>
												<span>
													{fb.activityTitle} ({fb.activityDate})
												</span>
												<span className="font-semibold tabular-nums">
													{formatPenilaianScore(fb.earnedPoints)} /{" "}
													{formatPenilaianScore(fb.maxPoints)}
												</span>
											</div>
										))}
									</div>
								)}

								{detailMember.detailed.pointTransactions.length > 0 && (
									<div className="space-y-1.5">
										<p className="text-foreground text-label">Transaksi Poin</p>
										{detailMember.detailed.pointTransactions.map((pt) => (
											<div
												key={pt.id}
												className="flex justify-between gap-2 rounded-xl bg-surface-subtle px-3 py-2 font-normal text-caption"
											>
												<span>
													{pt.category}: {pt.reason} ({pt.status})
												</span>
												<span className="shrink-0 font-semibold tabular-nums">
													{pt.transactionType === "ADDITION" ? "+" : "−"}
													{formatPenilaianScore(pt.points)}
												</span>
											</div>
										))}
									</div>
								)}
							</div>
						)}

						{detailTab === "evaluators" &&
							detailMember.detailed?.evaluatorDetails && (
								<div className="space-y-4">
									<PenilaianCallout tone="info">
										Identitas penilai & komentar hanya terlihat oleh HCO aktif
										dan SUPERADMIN (tidak ditampilkan ke SR yang dinilai).
									</PenilaianCallout>

									{detailMember.detailed.evaluatorDetails.eventScores.length >
										0 && (
										<div className="space-y-2">
											<p className="text-foreground text-label">
												Penilaian Event
											</p>
											{detailMember.detailed.evaluatorDetails.eventScores.map(
												(es) => (
													<div
														key={es.id}
														className="space-y-1 rounded-xl bg-surface-subtle p-3 font-normal text-caption"
													>
														<p className="font-semibold text-foreground">
															{es.eventTitle} · {es.evaluatorName} (
															{formatPenilaianScore(es.averageScore)})
														</p>
														<p className="text-text-secondary tabular-nums">
															K:{es.commitment} · T:{es.teamwork} · S:
															{es.attitude} · Kt:{es.contribution}
														</p>
														{es.comment && (
															<p className="text-foreground italic">
																“{es.comment}”
															</p>
														)}
													</div>
												),
											)}
										</div>
									)}

									{detailMember.detailed.evaluatorDetails.departmentScores
										.length > 0 && (
										<div className="space-y-2">
											<p className="text-foreground text-label">
												Penilaian Departemen
											</p>
											{detailMember.detailed.evaluatorDetails.departmentScores.map(
												(ds) => (
													<div
														key={ds.id}
														className="space-y-1 rounded-xl bg-surface-subtle p-3 font-normal text-caption"
													>
														<p className="font-semibold text-foreground">
															TW{ds.quarterNumber} · {ds.evaluatorName} (
															{formatPenilaianScore(ds.averageScore)})
														</p>
														<p className="text-text-secondary tabular-nums">
															K:{ds.commitment} · T:{ds.teamwork} · S:
															{ds.attitude} · Kt:{ds.contribution}
														</p>
														{ds.comment && (
															<p className="text-foreground italic">
																“{ds.comment}”
															</p>
														)}
													</div>
												),
											)}
										</div>
									)}

									{detailMember.detailed.evaluatorDetails.gformResponses
										.length > 0 && (
										<div className="space-y-2">
											<p className="text-foreground text-label">
												Respons Formulir / GForm
											</p>
											{detailMember.detailed.evaluatorDetails.gformResponses.map(
												(gf) => (
													<div
														key={gf.id}
														className="space-y-1 rounded-xl bg-surface-subtle p-3 font-normal text-caption"
													>
														<p className="font-semibold text-foreground">
															{gf.sourceType === "SR_MABA"
																? "SR/Maba"
																: "Eksternal"}{" "}
															S{gf.cycleNumber} · {gf.respondentKey} (
															{gf.respondentRole}) · Skor {gf.totalScore}
														</p>
														{gf.comment && (
															<p className="text-foreground italic">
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
					</div>
				) : null}
			</BottomSheet>

			{canManageGovernance && periodStatus !== "FINAL" && (
				<CorrectScoreSheet
					open={correctOpen}
					onOpenChange={setCorrectOpen}
					evaluationPeriodId={evaluationPeriodId}
				/>
			)}
			{(canManageManual || canManageGovernance) && periodStatus !== "FINAL" && (
				<ManualScoreSheet
					open={manualScoreOpen}
					onOpenChange={setManualScoreOpen}
					evaluationPeriodId={evaluationPeriodId}
					members={recap.rows.map((m) => ({
						userId: m.userId,
						name: m.name,
						nim: m.nim,
						departmentCode: m.departmentCode,
					}))}
				/>
			)}
		</PenilaianStack>
	);
}
