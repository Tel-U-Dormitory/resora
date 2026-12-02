"use client";

import { Input } from "@resora/ui/components/input";
import { Label } from "@resora/ui/components/label";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	AlertTriangle,
	Building2,
	CalendarRange,
	FileText,
	TrendingUp,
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
	formatDateRangeLabel,
	formatMonthLabel,
	groupTrendByWeek,
	monthRangeFromYm,
} from "./violations-dashboard-data";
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
	const maxTopBuildingCount = Math.max(
		1,
		...top5Buildings.map((item) => item.count),
	);

	const weeklyTrend = groupTrendByWeek(stats.data?.trend ?? []);
	const maxWeeklyCount = Math.max(1, ...weeklyTrend.map((item) => item.count));
	const avgPerWeek =
		weeklyTrend.length > 0
			? (totalActive / weeklyTrend.length).toFixed(1)
			: "0";
	const maxComparisonCount = Math.max(
		1,
		...allBuildingsStats.map((item) => item.count),
	);
	const recentItems = recentReports.data?.items ?? [];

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
						Ringkasan laporan aktif berdasarkan rentang tanggal dan gedung
						asrama.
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
				<CardContent className="space-y-4 p-4">
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
						<div className="space-y-1.5">
							<Label htmlFor="dashboard-period-select">Periode cepat</Label>
							<Select
								id="dashboard-period-select"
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
							<Label htmlFor="dashboard-date-from">Dari tanggal</Label>
							<Input
								id="dashboard-date-from"
								type="date"
								value={dateFrom}
								onChange={(event) => {
									setSelectedPeriod("custom");
									setDateFrom(event.target.value);
								}}
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="dashboard-date-to">Sampai tanggal</Label>
							<Input
								id="dashboard-date-to"
								type="date"
								value={dateTo}
								onChange={(event) => {
									setSelectedPeriod("custom");
									setDateTo(event.target.value);
								}}
							/>
						</div>
						<div className="flex items-center gap-2 text-muted-foreground text-xs lg:justify-end">
							<CalendarRange aria-hidden="true" className="size-4 shrink-0" />
							<span>{periodLabel || "Pilih rentang tanggal"}</span>
						</div>
					</div>

					{!isRangeValid && dateFrom && dateTo && (
						<p role="alert" className="text-danger text-sm">
							Tanggal mulai tidak boleh melebihi tanggal akhir.
						</p>
					)}

					<div
						role="tablist"
						aria-label="Filter gedung asrama"
						className="flex items-center gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
					>
						<button
							type="button"
							role="tab"
							aria-selected={selectedBuildingId === ""}
							onClick={() => setSelectedBuildingId("")}
							className={`shrink-0 rounded-full px-3.5 py-1.5 font-semibold text-xs transition ${
								selectedBuildingId === ""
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
								aria-selected={selectedBuildingId === building.id}
								onClick={() => setSelectedBuildingId(building.id)}
								className={`shrink-0 rounded-full px-3.5 py-1.5 font-semibold text-xs transition ${
									selectedBuildingId === building.id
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

			{!isRangeValid ? null : stats.isPending ? (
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
										{periodLabel}
									</span>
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
										Lintas gedung
									</span>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Gedung Terdampak
									</p>
									<div className="my-2 flex items-center justify-between gap-2">
										<div className="flex items-baseline gap-1.5">
											<span className="font-bold text-2xl tabular-nums lg:text-3xl">
												{affectedBuildingsCount}
											</span>
											<span className="font-medium text-muted-foreground text-xs">
												/ {totalActiveBuildings || affectedBuildingsCount}{" "}
												gedung
											</span>
										</div>
										<Building2
											aria-hidden="true"
											className="size-7 shrink-0 text-primary"
										/>
									</div>
									<p className="text-[11px] text-muted-foreground">
										Memiliki minimal 1 laporan aktif
									</p>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Rata-rata Mingguan
									</p>
									<div className="my-2 flex items-center justify-between gap-2">
										<div className="flex items-baseline gap-1.5">
											<span className="font-bold text-2xl tabular-nums lg:text-3xl">
												{avgPerWeek}
											</span>
											<span className="font-medium text-muted-foreground text-xs">
												Kasus / pekan
											</span>
										</div>
										<TrendingUp
											aria-hidden="true"
											className="size-7 shrink-0 text-success"
										/>
									</div>
									<p className="text-[11px] text-muted-foreground">
										Berdasarkan laporan aktif tercatat
									</p>
								</CardContent>
							</Card>
						</div>

						<div className="grid grid-cols-1 gap-3 lg:grid-cols-3 lg:gap-4">
							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Jenis Terbanyak
									</p>
									<div className="my-2">
										<p className="truncate font-bold text-base lg:text-lg">
											{topType
												? violationTypeLabel(topType.violationType)
												: "-"}
										</p>
										<p className="mt-0.5 font-semibold text-primary text-xs">
											{topType ? `${topType.count} Laporan` : "0 Laporan"}
										</p>
									</div>
									<span className="inline-flex w-fit rounded-md bg-primary-tint px-2.5 py-0.5 font-semibold text-[11px] text-link">
										{periodLabel}
									</span>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="flex h-full flex-col justify-between p-4">
									<p className="font-semibold text-foreground text-xs">
										Persentase dari Penghuni
									</p>
									<div className="my-2">
										<p className="font-bold text-2xl text-muted-foreground lg:text-3xl">
											—
										</p>
									</div>
									<p className="text-[11px] text-muted-foreground">
										Data penghuni belum tersedia. Akan terisi setelah data
										penghuni per periode kepengurusan diinput.
									</p>
								</CardContent>
							</Card>

							<Card className="resora-panel">
								<CardContent className="space-y-3 p-4">
									<p className="font-semibold text-foreground text-xs">
										Jenis Pelanggaran Teratas
									</p>
									{top3Types.length === 0 ? (
										<p className="text-muted-foreground text-xs">
											Belum ada laporan pada periode ini.
										</p>
									) : (
										top3Types.map((item) => (
											<div key={item.violationType} className="space-y-1">
												<div className="flex items-center justify-between gap-2 text-xs">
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
												Gedung dengan Laporan Terbanyak
											</h2>
											<p className="text-muted-foreground text-xs">
												Distribusi aktual berdasarkan laporan aktif pada periode
												terpilih
											</p>
										</div>
										<span className="rounded-md bg-danger-tint px-2 py-0.5 font-bold text-danger text-xs">
											TOP 5
										</span>
									</div>
									{top5Buildings.length ? (
										<ul className="space-y-4 py-2">
											{top5Buildings.map((item) => (
												<li key={item.buildingId} className="space-y-1.5">
													<div className="flex items-center justify-between gap-3 text-sm">
														<span className="truncate font-medium">
															{item.buildingName}
														</span>
														<span className="shrink-0 font-semibold text-muted-foreground text-xs tabular-nums">
															{item.count} kasus
														</span>
													</div>
													<div className="h-3 overflow-hidden rounded-md bg-muted">
														<div
															className="h-full rounded-md bg-primary"
															style={{
																width: `${Math.max(6, (item.count / maxTopBuildingCount) * 100)}%`,
															}}
														/>
													</div>
												</li>
											))}
										</ul>
									) : (
										<p className="rounded-xl border border-border border-dashed p-6 text-center text-muted-foreground text-sm">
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

								{allBuildingsStats.length ? (
									<ul className="space-y-3">
										{allBuildingsStats.map((item, idx) => (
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

								{recentReports.isPending ? (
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
															<span className="rounded bg-warning-tint px-1.5 py-0.5 font-bold text-[10px] text-warning">
																{item.publicCode}
															</span>
															<span className="rounded bg-primary-tint px-1.5 py-0.5 font-semibold text-[10px] text-link">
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
												<span className="shrink-0 rounded-md bg-success-tint px-2.5 py-0.5 font-semibold text-success text-xs">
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
