"use client";

import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	AlertTriangle,
	Building2,
	FileText,
	Flame,
	Percent,
	UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/utils/trpc";
import {
	buildBuildingTabOptions,
	buildPeriodOptions,
	DUMMY_DEFAULT_BUILDING_COUNT,
	DUMMY_RESIDENTS_PER_BUILDING,
	DUMMY_VIOLATION_CATEGORIES,
	formatMonthLabel,
	formatViolationPercentage,
	groupTrendByWeek,
	monthRangeFromYm,
} from "./violations-dashboard-data";
import {
	formatViolationDate,
	todayInJakarta,
	violationError,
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
	const [selectedBuildingKey, setSelectedBuildingKey] = useState("");

	useEffect(() => {
		const currentDay = todayInJakarta();
		const currentYm = currentDay.slice(0, 7);
		setSelectedPeriod(currentYm);
		setPeriodOptions(buildPeriodOptions(currentDay));
	}, []);

	const { dateFrom, dateTo } = selectedPeriod
		? monthRangeFromYm(selectedPeriod)
		: { dateFrom: "", dateTo: "" };
	const periodLabel = selectedPeriod ? formatMonthLabel(selectedPeriod) : "";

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
		enabled: Boolean(dateFrom && dateTo),
	});

	const buildingTabs = buildBuildingTabOptions(
		buildings.data,
		overviewStats.data?.byBuilding,
	);
	const selectedBuildingTab =
		buildingTabs.find((tab) => tab.key === selectedBuildingKey) ?? null;
	const buildingId = selectedBuildingTab?.id ?? "";
	const isDummyBuildingSelected = Boolean(
		selectedBuildingTab && !selectedBuildingTab.id,
	);

	const filteredStats = useQuery({
		...trpc.violations.statistics.queryOptions({
			dateFrom,
			dateTo,
			buildingId,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
		enabled: Boolean(dateFrom && dateTo && buildingId),
	});

	const stats = buildingId ? filteredStats : overviewStats;

	const recentReports = useQuery({
		...trpc.violations.list.queryOptions({
			view: "ACTIVE",
			dateFrom,
			dateTo,
			...(buildingId ? { buildingId } : {}),
			limit: 4,
			offset: 0,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
		enabled: Boolean(dateFrom && dateTo && !isDummyBuildingSelected),
	});

	const allBuildingsStats = overviewStats.data?.byBuilding;
	const buildingCount = buildingTabs.length || DUMMY_DEFAULT_BUILDING_COUNT;
	const residentBase = selectedBuildingTab
		? DUMMY_RESIDENTS_PER_BUILDING
		: buildingCount * DUMMY_RESIDENTS_PER_BUILDING;

	const totalActive = isDummyBuildingSelected
		? 0
		: (stats.data?.totalActive ?? 0);
	const topBuilding = allBuildingsStats?.[0] ?? null;
	const sortedCategories = [...DUMMY_VIOLATION_CATEGORIES].sort(
		(a, b) => b.count - a.count,
	);
	const topCategory = sortedCategories[0];
	const top3Categories = sortedCategories.slice(0, 3);
	const maxCategoryCount = Math.max(
		1,
		...top3Categories.map((item) => item.count),
	);

	const weeklyTrend = groupTrendByWeek(
		isDummyBuildingSelected ? [] : (stats.data?.trend ?? []),
	);
	const maxWeeklyCount = Math.max(1, ...weeklyTrend.map((item) => item.count));
	const comparisonRows = allBuildingsStats ?? [];
	const maxComparisonCount = Math.max(
		1,
		...comparisonRows.map((item) => item.count),
	);
	const recentItems = isDummyBuildingSelected
		? []
		: (recentReports.data?.items ?? []);

	return (
		<section className="resora-page space-y-6">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div className="space-y-2">
					<p className="font-semibold text-primary text-xs uppercase tracking-[0.14em]">
						Asrama · Senior Resident
					</p>
					<h1 className="font-bold text-2xl tracking-tight">
						Dashboard rekap pelanggaran
					</h1>
					<p className="max-w-2xl text-muted-foreground text-sm">
						Ringkasan laporan aktif berdasarkan periode bulan dan gedung asrama.
					</p>
				</div>
				<Link
					href="/violations"
					className="focus-ring inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-sm text-white hover:bg-primary-hover hover:text-white sm:min-h-9 sm:rounded-lg"
				>
					<FileText size={15} aria-hidden="true" />
					Data laporan
				</Link>
			</header>

			<nav
				aria-label="Bagian pelanggaran"
				className="grid w-full grid-cols-3 gap-1 rounded-xl bg-surface-subtle p-1 sm:inline-flex sm:w-auto"
			>
				<Link
					className="focus-ring inline-flex min-h-10 items-center justify-center rounded-lg bg-surface px-2.5 text-center font-semibold text-foreground text-xs shadow-xs sm:min-h-9 sm:px-4 sm:text-sm"
					href="/violations/dashboard"
				>
					Dashboard rekap
				</Link>
				<Link
					className="focus-ring inline-flex min-h-10 items-center justify-center rounded-lg px-2.5 text-center font-semibold text-muted-foreground text-xs transition-colors hover:text-foreground sm:min-h-9 sm:px-4 sm:text-sm"
					href="/violations"
				>
					Laporan aktif
				</Link>
				<Link
					className="focus-ring inline-flex min-h-10 items-center justify-center rounded-lg px-2.5 text-center font-semibold text-muted-foreground text-xs transition-colors hover:text-foreground sm:min-h-9 sm:px-4 sm:text-sm"
					href="/violations/history"
				>
					Riwayat hapus
				</Link>
			</nav>

			<Card className="resora-panel">
				<CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
					<div className="flex shrink-0 flex-wrap items-center gap-3">
						<label
							htmlFor="dashboard-period-select"
							className="font-semibold text-muted-foreground text-xs uppercase tracking-wider"
						>
							Rekapan Periode
						</label>
						<Select
							id="dashboard-period-select"
							value={selectedPeriod}
							onChange={(event) => setSelectedPeriod(event.target.value)}
							className="w-auto min-w-[180px]"
						>
							{periodOptions.map((option) => (
								<option key={option.value} value={option.value}>
									{option.label}
								</option>
							))}
						</Select>
					</div>

					<div
						role="tablist"
						aria-label="Filter gedung asrama"
						className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:max-w-[68%] lg:pb-0 [&::-webkit-scrollbar]:hidden"
					>
						<button
							type="button"
							role="tab"
							aria-selected={selectedBuildingKey === ""}
							onClick={() => setSelectedBuildingKey("")}
							className={`shrink-0 rounded-full px-3.5 py-1.5 font-semibold text-xs transition ${
								selectedBuildingKey === ""
									? "bg-primary text-white"
									: "bg-surface-subtle text-muted-foreground hover:text-foreground"
							}`}
						>
							Semua Gedung
						</button>
						{buildingTabs.map((building) => (
							<button
								key={building.key}
								type="button"
								role="tab"
								aria-selected={selectedBuildingKey === building.key}
								onClick={() => setSelectedBuildingKey(building.key)}
								className={`shrink-0 rounded-full px-3.5 py-1.5 font-semibold text-xs transition ${
									selectedBuildingKey === building.key
										? "bg-primary text-white"
										: "bg-surface-subtle text-muted-foreground hover:text-foreground"
								}`}
							>
								{building.name}
							</button>
						))}
					</div>
				</CardContent>
			</Card>

			{stats.isPending ? (
				<p role="status" className="py-8 text-center text-muted-foreground">
					Memuat rekap…
				</p>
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
						<div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Total Pelanggaran
									</p>
									<div className="my-2 flex items-center justify-between gap-2">
										<div className="flex items-baseline gap-1.5">
											<span className="font-bold text-2xl tabular-nums lg:text-3xl">
												{totalActive}
											</span>
											<span className="font-medium text-muted-foreground text-xs">
												Kasus
											</span>
										</div>
										<AlertTriangle
											aria-hidden="true"
											className="size-7 shrink-0 text-danger"
										/>
									</div>
									<span className="inline-flex w-fit rounded-md bg-success-tint px-2.5 py-0.5 font-semibold text-[11px] text-success">
										Rekap {periodLabel}
									</span>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Presentase Pelanggar
									</p>
									<div className="my-2 flex items-center justify-between gap-2">
										<span className="font-bold text-2xl text-danger tabular-nums lg:text-3xl">
											{formatViolationPercentage(totalActive, residentBase)}
										</span>
										<Percent
											aria-hidden="true"
											className="size-7 shrink-0 text-danger"
										/>
									</div>
									<p className="text-[11px] text-muted-foreground">
										Dari {residentBase.toLocaleString("id-ID")} penghuni (dummy)
									</p>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Gedung Terbanyak
									</p>
									<div className="my-2">
										<p className="truncate font-bold text-base lg:text-lg">
											{topBuilding?.buildingName ?? "-"}
										</p>
										<p className="mt-0.5 font-semibold text-primary text-xs">
											{topBuilding
												? `${topBuilding.count} Kasus Aktif`
												: "0 Kasus Aktif"}
										</p>
									</div>
									<span className="inline-flex w-fit items-center gap-1 rounded-md bg-primary-tint px-2.5 py-0.5 font-semibold text-[11px] text-link">
										<Building2 aria-hidden="true" className="size-3" />
										{buildingCount} Gedung Asrama
									</span>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Jenis Dominan
									</p>
									<div className="my-2">
										<p className="truncate font-bold text-base lg:text-lg">
											{topCategory?.name ?? "-"}
										</p>
										<p className="mt-0.5 font-semibold text-success text-xs">
											{topCategory
												? `${topCategory.count} Laporan`
												: "0 Laporan"}
										</p>
									</div>
									<span className="inline-flex w-fit items-center gap-1 rounded-md bg-warning-tint px-2.5 py-0.5 font-semibold text-[11px] text-warning">
										<Flame aria-hidden="true" className="size-3" />
										Data Dummy
									</span>
								</CardContent>
							</Card>
						</div>

						<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
							<Card className="resora-panel">
								<CardContent className="space-y-4 p-5">
									<div className="flex items-center justify-between gap-2">
										<h2 className="font-semibold text-base lg:text-lg">
											Tren Pelanggaran Mingguan
										</h2>
										<span className="font-medium text-muted-foreground text-xs">
											{periodLabel}
										</span>
									</div>
									<div className="grid h-48 grid-cols-4 items-end gap-3 rounded-xl border border-border bg-background px-4 pt-6 pb-3">
										{weeklyTrend.map((week, idx) => {
											const heightPct =
												week.count === 0
													? 4
													: Math.max(
															12,
															Math.round((week.count / maxWeeklyCount) * 100),
														);
											return (
												<div
													key={week.label}
													className="flex h-full flex-col items-center justify-end gap-2"
												>
													<span className="font-semibold text-xs tabular-nums">
														{week.count}
													</span>
													<div className="flex h-28 w-full items-end justify-center">
														<div
															className={`w-8 rounded-t-md transition-all sm:w-10 ${
																idx === 0 ? "bg-primary" : "bg-primary/70"
															}`}
															style={{ height: `${heightPct}%` }}
														/>
													</div>
													<span className="text-[11px] text-muted-foreground">
														{week.label}
													</span>
												</div>
											);
										})}
									</div>
									<div className="flex items-center justify-center gap-2 text-muted-foreground text-xs">
										<span className="inline-block size-2.5 rounded-xs bg-primary" />
										<span>Jumlah Pelanggaran per Pekan</span>
									</div>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="space-y-4 p-5">
									<div className="flex items-start justify-between gap-2">
										<div>
											<h2 className="font-semibold text-base lg:text-lg">
												Kategori Pelanggaran
											</h2>
											<p className="text-muted-foreground text-xs">
												Rekap kategori dominan (menggunakan data dummy)
											</p>
										</div>
										<span className="font-bold text-danger text-xs">TOP 3</span>
									</div>
									<ul className="space-y-4 py-2">
										{top3Categories.map((category) => (
											<li key={category.name} className="space-y-1.5">
												<div className="flex items-center justify-between gap-3 text-sm">
													<span className="font-medium">{category.name}</span>
													<span className="font-semibold text-muted-foreground text-xs tabular-nums">
														{category.count} kasus
													</span>
												</div>
												<div className="h-3 overflow-hidden rounded-md bg-muted">
													<div
														className="h-full rounded-md bg-accent"
														style={{
															width: `${Math.max(6, (category.count / maxCategoryCount) * 100)}%`,
														}}
													/>
												</div>
											</li>
										))}
									</ul>
									<div className="flex items-center gap-2 text-muted-foreground text-xs">
										<span className="inline-block size-2.5 rounded-xs bg-accent" />
										<span>Jumlah Kasus (Dummy)</span>
									</div>
								</CardContent>
							</Card>
						</div>

						<Card className="resora-panel">
							<CardContent className="space-y-4 p-5">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div>
										<h2 className="font-semibold text-base lg:text-lg">
											Perbandingan Pelanggaran Antar-Gedung
										</h2>
										<p className="text-muted-foreground text-xs">
											Jumlah laporan aktif pada periode terpilih · lintas gedung
										</p>
									</div>
									<span className="rounded-full border border-border bg-background px-3 py-1 font-medium text-muted-foreground text-xs">
										{periodLabel}
									</span>
								</div>

								{comparisonRows.length ? (
									<ul className="space-y-3">
										{comparisonRows.map((item, idx) => (
											<li
												key={item.buildingId}
												className="grid grid-cols-[8rem_minmax(0,1fr)_3rem] items-center gap-3 text-sm sm:grid-cols-[11rem_minmax(0,1fr)_3.5rem]"
											>
												<span className="truncate font-medium">
													{item.buildingName}
												</span>
												<div className="h-3 overflow-hidden rounded-md bg-muted">
													<div
														className={`h-full rounded-md ${
															idx === 0 ? "bg-danger" : "bg-primary/65"
														}`}
														style={{
															width: `${Math.max(4, (item.count / maxComparisonCount) * 100)}%`,
														}}
													/>
												</div>
												<span className="text-right font-semibold tabular-nums">
													{item.count}
												</span>
											</li>
										))}
									</ul>
								) : (
									<p className="rounded-xl border border-border border-dashed p-6 text-center text-muted-foreground text-sm">
										Belum ada laporan aktif pada periode {periodLabel}.
									</p>
								)}

								<p className="text-center text-muted-foreground text-xs">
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
										<h2 className="font-semibold text-base lg:text-lg">
											Pelanggaran Terbaru
										</h2>
										<p className="text-muted-foreground text-xs">
											Ketuk laporan untuk info lengkap, edit, atau bukti KTM
										</p>
									</div>
									<Link
										href="/violations"
										className="font-semibold text-primary text-xs hover:underline sm:text-sm"
									>
										Lihat Semua
									</Link>
								</div>

								{!isDummyBuildingSelected && recentReports.isPending ? (
									<p className="py-6 text-center text-muted-foreground text-sm">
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
															<span className="rounded bg-warning/15 px-1.5 py-0.5 font-bold text-[10px] text-warning">
																{item.publicCode}
															</span>
															<span className="rounded bg-primary-soft px-1.5 py-0.5 font-semibold text-[10px] text-primary">
																{item.recordedBuildingName}
															</span>
														</div>
														<p className="truncate font-semibold text-sm">
															{item.studentName ?? "Data disamarkan"}
															{item.studentNim ? ` · ${item.studentNim}` : ""}
														</p>
														{item.description && (
															<p className="truncate text-muted-foreground text-xs">
																{item.description}
															</p>
														)}
														<p className="text-[11px] text-muted-foreground">
															{item.incidentDate
																? formatViolationDate(item.incidentDate)
																: "-"}
															{item.reporterName
																? ` · Pelapor: ${item.reporterName}`
																: ""}
														</p>
													</div>
												</div>
												<span className="shrink-0 rounded-full bg-success/10 px-3 py-1 font-semibold text-success text-xs">
													Aktif
												</span>
											</Link>
										))}
									</div>
								) : (
									<p className="rounded-xl border border-border border-dashed p-6 text-center text-muted-foreground text-sm">
										Belum ada pelanggaran tercatat pada periode {periodLabel}.
									</p>
								)}
							</CardContent>
						</Card>
					</>
				)
			)}
		</section>
	);
}
