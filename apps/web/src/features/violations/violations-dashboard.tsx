"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Building2, TrendingUp, UserRound } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AreaChart, BarChart, ChartEmpty } from "@/components/charts/charts";
import { FilterBar } from "@/components/native/filter";
import { ListSkeleton } from "@/components/native/list";
import { Page } from "@/components/native/page";
import { StatCard } from "@/components/native/stat";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/utils/trpc";
import {
	buildBuildingTabOptions,
	buildPeriodOptions,
	dailyTrend,
	formatDateRangeLabel,
	formatMonthLabel,
	groupTrendByWeek,
	monthRangeFromYm,
} from "./violations-dashboard-data";
import { ViolationsSectionNav } from "./violations-section-nav";
import {
	formatViolationDate,
	todayInJakarta,
	violationError,
	violationTypeLabel,
} from "./violations-ui";

export function ViolationsDashboard({
	canFilterBuilding,
}: {
	canFilterBuilding: boolean;
}) {
	const [selectedPeriod, setSelectedPeriod] = useState("");
	const [periodOptions, setPeriodOptions] = useState<
		Array<{ value: string; label: string }>
	>([]);
	const [dateFrom, setDateFrom] = useState("");
	const [dateTo, setDateTo] = useState("");
	const [selectedBuildingId, setSelectedBuildingId] = useState("");

	useEffect(() => {
		const currentDay = todayInJakarta();
		const currentYm = currentDay.slice(0, 7);
		const range = monthRangeFromYm(currentYm);
		setSelectedPeriod(currentYm);
		setPeriodOptions(buildPeriodOptions(currentDay));
		setDateFrom(range.dateFrom);
		setDateTo(range.dateTo);
	}, []);

	const isRangeValid = Boolean(dateFrom && dateTo && dateFrom <= dateTo);
	const periodLabel =
		selectedPeriod && selectedPeriod !== "custom"
			? formatMonthLabel(selectedPeriod)
			: formatDateRangeLabel(dateFrom, dateTo);

	const buildings = useQuery({
		...trpc.violations.activeBuildings.queryOptions({}),
		enabled: canFilterBuilding,
		retry: false,
	});

	const overviewStats = useQuery({
		...trpc.violations.statistics.queryOptions({
			dateFrom,
			dateTo,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
		enabled: isRangeValid,
	});

	const buildingTabs = buildBuildingTabOptions(
		buildings.data,
		overviewStats.data?.byBuilding,
	);

	const filteredStats = useQuery({
		...trpc.violations.statistics.queryOptions({
			dateFrom,
			dateTo,
			buildingId: selectedBuildingId,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
		enabled: Boolean(isRangeValid && selectedBuildingId),
	});

	const stats = selectedBuildingId ? filteredStats : overviewStats;

	const recentReports = useQuery({
		...trpc.violations.list.queryOptions({
			view: "ACTIVE",
			dateFrom,
			dateTo,
			...(selectedBuildingId ? { buildingId: selectedBuildingId } : {}),
			limit: 5,
			offset: 0,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
		enabled: isRangeValid,
	});

	const allBuildingsStats = overviewStats.data?.byBuilding ?? [];
	const totalActive = stats.data?.totalActive ?? 0;
	const topBuilding = allBuildingsStats[0] ?? null;
	const affectedBuildingsCount = allBuildingsStats.filter(
		(item) => item.count > 0,
	).length;
	const totalActiveBuildings = buildingTabs.length;
	const typeStats = stats.data?.byType ?? [];
	const topType = typeStats[0] ?? null;
	const top3Types = typeStats.slice(0, 3);
	const maxTypeCount = Math.max(1, ...top3Types.map((item) => item.count));
	const top5Buildings = allBuildingsStats.slice(0, 5);

	const weeklyTrend = groupTrendByWeek(stats.data?.trend ?? []);
	const days = dailyTrend(stats.data?.trend ?? [], dateFrom, dateTo);
	const peakDay = days.reduce<(typeof days)[number] | null>(
		(peak, day) => (!peak || day.count > peak.count ? day : peak),
		null,
	);
	const avgPerWeek =
		weeklyTrend.length > 0
			? (totalActive / weeklyTrend.length).toFixed(1)
			: "0";
	const recentItems = recentReports.data?.items ?? [];
	const selectedBuildingName =
		buildingTabs.find((building) => building.id === selectedBuildingId)?.name ??
		"Semua gedung";
	const currentYm = periodOptions[0]?.value;
	const activeFilterCount =
		(selectedPeriod && selectedPeriod !== currentYm ? 1 : 0) +
		(selectedBuildingId ? 1 : 0);
	const resetFilters = () => {
		const ym = todayInJakarta().slice(0, 7);
		const range = monthRangeFromYm(ym);
		setSelectedPeriod(ym);
		setDateFrom(range.dateFrom);
		setDateTo(range.dateTo);
		setSelectedBuildingId("");
	};

	return (
		<Page
			title="Rekap pelanggaran"
			subtitle="Ringkasan laporan aktif per rentang tanggal dan gedung"
			toolbar={<ViolationsSectionNav current="dashboard" />}
		>
			<FilterBar
				title="Filter rekap"
				label="Filter rekap pelanggaran"
				activeCount={activeFilterCount}
				onClear={resetFilters}
				summary={`${periodLabel} · ${selectedBuildingName}`}
				fields={(prefix) => (
					<>
						<div className="space-y-1.5">
							<Label htmlFor={`${prefix}-period-select`}>Periode cepat</Label>
							<Select
								id={`${prefix}-period-select`}
								value={selectedPeriod}
								onChange={(event) => {
									const next = event.target.value;
									setSelectedPeriod(next);
									if (next && next !== "custom") {
										const range = monthRangeFromYm(next);
										setDateFrom(range.dateFrom);
										setDateTo(range.dateTo);
									}
								}}
							>
								{periodOptions.map((option) => (
									<option key={option.value} value={option.value}>
										{option.label}
									</option>
								))}
								<option value="custom">Rentang kustom</option>
							</Select>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor={`${prefix}-date-from`}>Dari tanggal</Label>
							<Input
								id={`${prefix}-date-from`}
								type="date"
								value={dateFrom}
								onChange={(event) => {
									setSelectedPeriod("custom");
									setDateFrom(event.target.value);
								}}
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor={`${prefix}-date-to`}>Sampai tanggal</Label>
							<Input
								id={`${prefix}-date-to`}
								type="date"
								value={dateTo}
								onChange={(event) => {
									setSelectedPeriod("custom");
									setDateTo(event.target.value);
								}}
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor={`${prefix}-building-select`}>Gedung asrama</Label>
							<Select
								id={`${prefix}-building-select`}
								value={selectedBuildingId}
								onChange={(event) => setSelectedBuildingId(event.target.value)}
							>
								<option value="">Semua gedung</option>
								{buildingTabs.map((building) => (
									<option key={building.key} value={building.id}>
										{building.name}
									</option>
								))}
							</Select>
						</div>
					</>
				)}
			/>
			{!isRangeValid && dateFrom && dateTo && (
				<p role="alert" className="text-body text-danger">
					Tanggal mulai tidak boleh melebihi tanggal akhir.
				</p>
			)}

			{!isRangeValid ? null : stats.isPending ? (
				<ListSkeleton rows={4} label="Memuat rekap…" />
			) : stats.isError ? (
				<Card className="resora-panel">
					<CardContent className="space-y-3 p-6" role="alert">
						<p>{violationError(stats.error)}</p>
						<Button variant="outline" onClick={() => void stats.refetch()}>
							Coba lagi
						</Button>
					</CardContent>
				</Card>
			) : (
				stats.data && (
					<>
						<div className="n-stat-grid">
							<StatCard
								tone="danger"
								icon={<AlertTriangle />}
								label="Total pelanggaran"
								value={totalActive}
								unit="kasus"
								hint={periodLabel}
							/>
							<StatCard
								tone="primary"
								icon={<Building2 />}
								label="Gedung terbanyak"
								value={topBuilding?.buildingName ?? "-"}
								hint={
									topBuilding
										? `${topBuilding.count} kasus aktif · lintas gedung`
										: "0 kasus aktif · lintas gedung"
								}
							/>
							<StatCard
								tone="accent"
								icon={<Building2 />}
								label="Gedung terdampak"
								value={affectedBuildingsCount}
								unit={`/ ${totalActiveBuildings || affectedBuildingsCount} gedung`}
								hint="Memiliki minimal 1 laporan aktif"
							/>
							<StatCard
								tone="success"
								icon={<TrendingUp />}
								label="Rata-rata mingguan"
								value={avgPerWeek}
								unit="kasus / pekan"
								hint="Berdasarkan laporan aktif tercatat"
							/>
						</div>

						<div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4">
							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="text-caption text-foreground">
										Jenis Terbanyak
									</p>
									<div className="my-2">
										<p className="truncate text-subtitle">
											{topType
												? violationTypeLabel(topType.violationType)
												: "-"}
										</p>
										<p className="mt-0.5 text-caption text-primary">
											{topType ? `${topType.count} Laporan` : "0 Laporan"}
										</p>
									</div>
									<span className="inline-flex w-fit rounded-md bg-primary-tint px-2.5 py-0.5 text-caption text-link">
										{periodLabel}
									</span>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="text-caption text-foreground">
										Persentase dari Penghuni
									</p>
									<div className="my-2">
										<p className="text-metric text-muted-foreground">—</p>
									</div>
									<p className="font-normal text-caption text-muted-foreground">
										Data penghuni belum tersedia. Akan terisi setelah data
										penghuni per periode kepengurusan diinput.
									</p>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="space-y-3 p-4">
									<p className="text-caption text-foreground">
										Jenis Pelanggaran Teratas
									</p>
									{top3Types.length === 0 ? (
										<p className="font-normal text-caption text-muted-foreground">
											Belum ada laporan pada periode ini.
										</p>
									) : (
										top3Types.map((item) => (
											<div key={item.violationType} className="space-y-1">
												<div className="flex items-center justify-between gap-2 font-normal text-caption">
													<span className="font-medium">
														{violationTypeLabel(item.violationType)}
													</span>
													<span className="font-semibold tabular-nums">
														{item.count}
													</span>
												</div>
												<div className="h-1.5 overflow-hidden rounded-full bg-surface-subtle">
													<div
														className="h-full rounded-full bg-primary"
														style={{
															width: `${Math.round((item.count / maxTypeCount) * 100)}%`,
														}}
													/>
												</div>
											</div>
										))
									)}
								</CardContent>
							</Card>
						</div>

						<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
							<Card className="resora-panel">
								<CardContent className="space-y-4 p-5">
									<div className="flex items-center justify-between gap-2">
										<h2 className="text-subtitle">Tren Laporan Harian</h2>
										<span className="text-caption text-muted-foreground">
											{periodLabel}
										</span>
									</div>
									{totalActive > 0 && days.length > 1 ? (
										<>
											<AreaChart
												categories={days.map((day) => day.label)}
												values={days.map((day) => day.count)}
												seriesName="Laporan aktif"
												label="Tren laporan pelanggaran harian"
												height={220}
											/>
											<p className="font-normal text-caption text-muted-foreground">
												Rata-rata{" "}
												<strong className="text-foreground">
													{avgPerWeek} kasus/pekan
												</strong>
												{peakDay && peakDay.count > 0 && (
													<>
														{" "}
														· tertinggi{" "}
														<strong className="text-foreground">
															{peakDay.label} ({peakDay.count} kasus)
														</strong>
													</>
												)}
											</p>
										</>
									) : (
										<ChartEmpty
											message={`Belum ada laporan aktif pada periode ${periodLabel}.`}
										/>
									)}
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="space-y-4 p-5">
									<div className="flex items-start justify-between gap-2">
										<div>
											<h2 className="text-subtitle">
												Gedung dengan Laporan Terbanyak
											</h2>
											<p className="font-normal text-caption text-muted-foreground">
												Distribusi aktual berdasarkan laporan aktif pada periode
												terpilih
											</p>
										</div>
										<span className="rounded-md bg-danger-tint px-2 py-0.5 text-caption text-danger">
											TOP 5
										</span>
									</div>
									{top5Buildings.length ? (
										<BarChart
											horizontal
											showValues
											categories={top5Buildings.map(
												(item) => item.buildingName,
											)}
											values={top5Buildings.map((item) => item.count)}
											seriesName="Laporan aktif"
											label="Lima gedung dengan laporan terbanyak"
											valueSuffix=" kasus"
										/>
									) : (
										<p className="rounded-xl border border-border border-dashed p-6 text-center text-body text-muted-foreground">
											Belum ada laporan aktif pada periode {periodLabel}.
										</p>
									)}
								</CardContent>
							</Card>
						</div>

						<Card className="resora-panel">
							<CardContent className="space-y-4 p-5">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div>
										<h2 className="text-subtitle">
											Perbandingan Pelanggaran Antar-Gedung
										</h2>
										<p className="font-normal text-caption text-muted-foreground">
											Jumlah laporan aktif pada periode terpilih · lintas gedung
										</p>
									</div>
									<span className="rounded-full border border-border bg-background px-3 py-1 text-caption text-muted-foreground">
										{periodLabel}
									</span>
								</div>

								{allBuildingsStats.length ? (
									<BarChart
										horizontal
										showValues
										token="--chart-2"
										categories={allBuildingsStats.map(
											(item) => item.buildingName,
										)}
										values={allBuildingsStats.map((item) => item.count)}
										seriesName="Laporan aktif"
										label="Perbandingan laporan aktif antar-gedung"
									/>
								) : (
									<p className="rounded-xl border border-border border-dashed p-6 text-center text-body text-muted-foreground">
										Belum ada laporan aktif pada periode {periodLabel}.
									</p>
								)}

								<p className="text-center font-normal text-caption text-muted-foreground">
									{topBuilding && topBuilding.count > 0
										? `${topBuilding.buildingName} memiliki laporan aktif terbanyak (${topBuilding.count} kasus) pada periode ini.`
										: "Perbandingan berdasarkan laporan aktif, tidak termasuk laporan yang dihapus."}
								</p>
							</CardContent>
						</Card>

						<Card className="resora-panel">
							<CardContent className="space-y-4 p-5">
								<div className="flex items-center justify-between gap-2">
									<div>
										<h2 className="text-subtitle">Pelanggaran Terbaru</h2>
										<p className="font-normal text-caption text-muted-foreground">
											Ketuk laporan untuk info lengkap, edit, atau bukti KTM
										</p>
									</div>
									<Link
										href="/violations"
										className="text-caption text-primary hover:underline"
									>
										Lihat Semua
									</Link>
								</div>

								{recentReports.isPending ? (
									<p className="py-6 text-center text-body text-muted-foreground">
										Memuat laporan terbaru…
									</p>
								) : recentItems.length ? (
									<div className="divide-y divide-border">
										{recentItems.map((item) => (
											<Link
												key={item.id}
												href={`/violations/${item.id}`}
												className="flex items-center justify-between gap-3 rounded-xl px-2 py-3 transition hover:bg-muted/60"
											>
												<div className="flex min-w-0 items-center gap-3">
													<div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
														<UserRound aria-hidden="true" className="size-5" />
													</div>
													<div className="min-w-0 space-y-0.5">
														<div className="flex flex-wrap items-center gap-1.5">
															<span className="rounded bg-warning-tint px-1.5 py-0.5 text-caption text-warning">
																{item.publicCode}
															</span>
															<span className="rounded bg-primary-tint px-1.5 py-0.5 text-caption text-link">
																{item.recordedBuildingName}
															</span>
														</div>
														<p className="truncate text-subtitle">
															{item.studentName ?? "Data disamarkan"}
															{item.studentNim ? ` · ${item.studentNim}` : ""}
														</p>
														{item.description && (
															<p className="truncate font-normal text-caption text-muted-foreground">
																{item.description}
															</p>
														)}
														<p className="font-normal text-caption text-muted-foreground">
															{item.incidentDate
																? formatViolationDate(item.incidentDate)
																: "-"}
															{item.reporterName
																? ` · Pelapor: ${item.reporterName}`
																: ""}
														</p>
													</div>
												</div>
												<span className="shrink-0 rounded-md bg-success-tint px-2.5 py-0.5 text-caption text-success">
													Aktif
												</span>
											</Link>
										))}
									</div>
								) : (
									<p className="rounded-xl border border-border border-dashed p-6 text-center text-body text-muted-foreground">
										Belum ada pelanggaran tercatat pada periode {periodLabel}.
									</p>
								)}
							</CardContent>
						</Card>
					</>
				)
			)}
		</Page>
	);
}
