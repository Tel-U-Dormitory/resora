"use client";

import {
	ChartBar,
	DownloadSimple,
	MagnifyingGlass,
	Warning,
} from "@phosphor-icons/react";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { SelectField } from "@resora/ui/components/field";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import Link from "@/components/tautan";
import { type PointsActivity, PointsSheet } from "@/features/attendance/public";
import { downloadCsv } from "@/lib/download";
import { notify } from "@/lib/notify";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

export function HalamanPoin() {
	const { access } = useAccess();
	const periodsQuery = useQuery({
		...trpc.attendance.pointsPeriods.queryOptions(),
		enabled: access.authenticated,
		retry: false,
	});
	const periods = periodsQuery.data ?? [];
	const [selectedPeriodId, setSelectedPeriodId] = React.useState("");
	const activePeriodId = selectedPeriodId || periods[0]?.periodId || "";
	const queryClient = useQueryClient();
	const [exporting, setExporting] = React.useState(false);
	const canClassify = hasPermission(access, "events.scoring");
	async function handleExport() {
		setExporting(true);
		try {
			const file = await queryClient.fetchQuery({
				...trpc.attendance.exportPointsCsv.queryOptions({
					periodId: activePeriodId,
				}),
				staleTime: 0,
			});
			downloadCsv(file.filename, file.content);
		} catch {
			notify.error("Ekspornya tersandung. Cek koneksimu, lalu coba lagi.");
		} finally {
			setExporting(false);
		}
	}
	const recapQuery = useQuery({
		...trpc.attendance.pointsRecap.queryOptions({ periodId: activePeriodId }),
		enabled: Boolean(activePeriodId),
		retry: false,
	});
	const [search, setSearch] = React.useState("");
	const needle = search.trim().toLowerCase();
	const peringkat = React.useMemo(() => {
		const urut = [...(recapQuery.data?.participants ?? [])].sort(
			(a, b) => b.totalPoints - a.totalPoints || a.name.localeCompare(b.name),
		);
		return urut.map((row) => ({
			...row,
			rank: urut.findIndex((r) => r.totalPoints === row.totalPoints) + 1,
		}));
	}, [recapQuery.data]);
	const podium =
		peringkat.length > 3 && peringkat[2].totalPoints > 0
			? peringkat.slice(0, 3)
			: [];
	const rows = peringkat.filter(
		(row) =>
			!needle ||
			`${row.name} ${row.currentBuildingName ?? ""}`
				.toLowerCase()
				.includes(needle),
	);
	const canCorrect = hasPermission(access, "events.manual_attendance");
	const lockedQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		enabled: canCorrect,
		retry: false,
	});
	const [selectedUserId, setSelectedUserId] = React.useState<string | null>(
		null,
	);
	const selected = recapQuery.data?.participants.find(
		(row) => row.userId === selectedUserId,
	);
	const activities: PointsActivity[] = (selected?.events ?? [])
		.flatMap((cell) => {
			const event = recapQuery.data?.events.find(
				(ev) => ev.eventId === cell.eventId,
			);
			if (!event || cell.maximumPoints === null) return [];
			const day = new Date(event.startsAt).toLocaleDateString("en-CA", {
				timeZone: "Asia/Jakarta",
			});
			return [
				{
					...cell,
					title: event.title,
					startsAt: event.startsAt,
					isLocked: (lockedQuery.data ?? []).some(
						(period) =>
							period.isLocked &&
							(!period.startsOn || period.startsOn <= day) &&
							(!period.endsOn || day <= period.endsOn),
					),
				},
			];
		})
		.reverse();
	const unclassified = (recapQuery.data?.events ?? []).filter(
		(ev) => ev.scoringMode === null,
	);
	return (
		<RouteGuard title="Poin kehadiran SR">
			<div
				className="@container flex flex-col @min-[720px]:gap-6 gap-4"
				data-testid="screen-ABS-12"
			>
				<div className="k-dua-kepala">
					<HeroPanel
						art="/assets/tile-penilaian.svg"
						eyebrow={periods.find((p) => p.periodId === activePeriodId)?.name}
						title="Poin kehadiran SR"
						stats={
							recapQuery.data && [
								{ label: "SR", value: peringkat.length },
								{
									label: "Kegiatan",
									value: recapQuery.data.events.filter(
										(ev) => ev.scoringMode === "INCLUDED",
									).length,
								},
								{
									label: "Rata-rata",
									value: peringkat.length
										? Math.round(
												peringkat.reduce((n, r) => n + r.totalPoints, 0) /
													peringkat.length,
											)
										: 0,
								},
							]
						}
						menuLabel="Aksi poin kehadiran"
						menu={
							activePeriodId
								? [
										{
											label: "Unduh CSV",
											icon: <DownloadSimple size={18} />,
											disabled: exporting,
											testId: "points-export-csv",
											onSelect: () => void handleExport(),
										},
									]
								: []
						}
					/>
				</div>
				<div className="k-situs-meja">
					<aside className="k-situs-samping k-samping-dulu @container">
						{unclassified.length > 0 && (
							<Card
								as="section"
								aria-label="Kegiatan belum diklasifikasi"
								data-testid="unclassified-events"
							>
								<CardHeader
									eyebrow="PERLU TINDAKAN"
									title={`${unclassified.length} kegiatan belum diklasifikasi`}
									action={
										<Warning
											size={20}
											weight="fill"
											className="text-[var(--rs-warning-ink)]"
											aria-hidden="true"
										/>
									}
								/>
								<CardBody className="grid gap-1">
									<p className="rs-text-support mb-2 text-[var(--rs-ink-muted)]">
										{canClassify
											? "Poinnya belum dihitung."
											: "Menunggu klasifikasi KADEP HCO atau Superadmin."}
									</p>
									{unclassified.map((ev) => (
										<Link
											key={ev.eventId}
											href={`/kegiatan/${ev.eventId}`}
											className="rs-text-item k-tautan-baris inline-flex items-center rounded-rs-md px-2 py-2 text-[var(--rs-brand-ink)] hover:bg-[var(--rs-row-hover-bg)]"
										>
											{ev.title}
										</Link>
									))}
								</CardBody>
							</Card>
						)}
						{podium.length === 3 && (
							<ol className="k-podium" aria-label="Tiga poin tertinggi">
								{[podium[1], podium[0], podium[2]].map((row, i) => (
									<li key={row.userId} data-juara={[2, 1, 3][i]}>
										<button
											type="button"
											className="k-kaca"
											onClick={() => setSelectedUserId(row.userId)}
										>
											<span className="k-podium-lencana">{row.rank}</span>
											<span className="k-podium-nama">{row.name}</span>
											<span className="k-podium-poin">
												{row.totalPoints} <small>poin</small>
											</span>
										</button>
									</li>
								))}
							</ol>
						)}
					</aside>
					<div className="k-daftar">
						{periods.length > 0 && (
							<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
								{periods.length > 1 ? (
									<div className="w-full md:max-w-xs">
										<SelectField
											id="points-period"
											label="Periode"
											value={activePeriodId}
											onChange={(e) => setSelectedPeriodId(e.target.value)}
											options={periods.map((p) => ({
												value: p.periodId,
												label: p.name,
											}))}
										/>
									</div>
								) : (
									<p className="rs-text-item text-[var(--rs-ink)]">
										{"Periode "}
										{periods[0]?.name}
									</p>
								)}
								<div className="md:w-96">
									<SearchFilterBar
										value={search}
										onValueChange={setSearch}
										ariaLabel="Cari SR"
										placeholder="Cari nama atau gedung"
									/>
								</div>
							</div>
						)}
						{periodsQuery.isLoading || recapQuery.isLoading ? (
							<Card padding="none" className="flex flex-col gap-3 p-4">
								<LoadingBar label="Memuat poin kehadiran SR" />
								<SkeletonRow />
								<SkeletonRow />
							</Card>
						) : (recapQuery.data?.participants.length ?? 0) === 0 ? (
							<EmptyState
								illustration={<ChartBar size={44} weight="duotone" />}
								title="Belum ada poin kehadiran"
								description="Poinnya muncul setelah ada kegiatan yang dinilai."
							/>
						) : rows.length === 0 ? (
							<EmptyState
								illustration={<MagnifyingGlass size={40} />}
								title="Tidak ada SR yang cocok"
								description="Ubah kata kunci pencarian."
							/>
						) : (
							<>
								<div className="k-tabel-lapang">
									<Table caption="Poin kehadiran Senior Resident">
										<TableHeader>
											<TableRow>
												<TableHead>Nama</TableHead>
												<TableHead>Gedung</TableHead>
												<TableHead className="text-right">Hadir</TableHead>
												<TableHead className="text-right">Total poin</TableHead>
												{unclassified.length > 0 && (
													<TableHead className="text-right">
														Belum diklasifikasi
													</TableHead>
												)}
											</TableRow>
										</TableHeader>
										<TableBody>
											{rows.map((row) => (
												<TableRow
													key={row.userId}
													className="cursor-pointer"
													onClick={() => setSelectedUserId(row.userId)}
												>
													<TableCell>
														<button
															type="button"
															className="cursor-pointer text-left"
															data-testid={`points-row-${row.userId}`}
														>
															{row.name}
														</button>
													</TableCell>
													<TableCell>
														{row.currentBuildingName ?? "—"}
													</TableCell>
													<TableCell numeric>{row.attendedCount}</TableCell>
													<TableCell numeric>{row.totalPoints}</TableCell>
													{unclassified.length > 0 && (
														<TableCell numeric>
															{row.unclassifiedCount}
														</TableCell>
													)}
												</TableRow>
											))}
										</TableBody>
									</Table>
								</div>
								<Card padding="none" className="k-tabel-sempit">
									<div className="flex flex-col divide-y divide-[var(--rs-line)]">
										{rows.map((row) => (
											<ListRow
												key={row.userId}
												leading={
													<span className="rs-text-title rs-tabular">
														{row.rank}
													</span>
												}
												title={row.name}
												onPress={() => setSelectedUserId(row.userId)}
												data-testid={`points-row-hp-${row.userId}`}
												meta={`${row.currentBuildingName ?? "—"} · hadir ${row.attendedCount}`}
												trailing={
													<span className="rs-text-item rs-tabular text-[var(--rs-ink)]">
														{row.totalPoints}
													</span>
												}
											/>
										))}
									</div>
								</Card>
							</>
						)}
					</div>
				</div>
				{selected && (
					<PointsSheet
						key={selected.userId}
						periodId={activePeriodId}
						member={{ ...selected, activities }}
						canCorrect={canCorrect}
						isSelf={access.session?.userId === selected.userId}
						onClose={() => setSelectedUserId(null)}
					/>
				)}
			</div>
		</RouteGuard>
	);
}
