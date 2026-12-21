"use client";

import {
	ClockCounterClockwise,
	DownloadSimple,
	Eye,
	Printer,
	Users,
	Warning,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ProgressBar } from "@resora/ui/components/gauge";
import { ListRow } from "@resora/ui/components/list-row";
import { SearchFilterBar } from "@resora/ui/components/search-filter-bar";
import { Sheet } from "@resora/ui/components/sheet";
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
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { downloadCsv } from "@/lib/download";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { kelolaErrorMessage } from "./kelola-errors";

export interface RecapAllPanelProps {
	evaluationPeriodId: string;
	/** Pemilih periode, ditaruh di dalam kartu rekap (bukan di atas halaman). */
	periodControl?: React.ReactNode;
	/** Sembunyikan badge status bila header halaman sudah menampilkannya. */
	showStatus?: boolean;
}

function fmt(value: number | null | undefined): string {
	if (typeof value !== "number" || !Number.isFinite(value)) return "—";
	return value.toFixed(2);
}

function formatDateTime(value?: string | Date | null): string {
	if (!value) return "—";
	const d = value instanceof Date ? value : new Date(value);
	if (Number.isNaN(d.getTime())) return String(value);
	return new Intl.DateTimeFormat("id-ID", {
		day: "numeric",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
		timeZone: "Asia/Jakarta",
	}).format(d);
}

export function RecapAllPanel({
	evaluationPeriodId,
	periodControl,
	showStatus = true,
}: RecapAllPanelProps) {
	const queryClient = useQueryClient();
	const [search, setSearch] = React.useState("");
	const [departmentFilter, setDepartmentFilter] = React.useState<string>("ALL");
	const [buildingFilter, setBuildingFilter] = React.useState<string>("ALL");
	const [selectedUserId, setSelectedUserId] = React.useState<string | null>(
		null,
	);
	const [historyOpen, setHistoryOpen] = React.useState(false);
	const [exporting, setExporting] = React.useState(false);

	const recapQuery = useQuery({
		...trpc.penilaian.recapList.queryOptions({
			evaluationPeriodId,
			aggregateOnly: false,
		}),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	const detailQuery = useQuery({
		...trpc.penilaian.memberDetail.queryOptions({
			evaluationPeriodId,
			targetUserId: selectedUserId ?? "",
		}),
		enabled: Boolean(evaluationPeriodId && selectedUserId),
		retry: false,
	});

	async function handleExportCsv() {
		setExporting(true);
		try {
			const file = await queryClient.fetchQuery({
				...trpc.penilaian.exportRecapCsv.queryOptions({
					evaluationPeriodId,
					aggregateOnly: false,
					...(departmentFilter !== "ALL"
						? { departmentCode: departmentFilter }
						: {}),
					...(buildingFilter !== "ALL" ? { buildingCode: buildingFilter } : {}),
				}),
				staleTime: 0,
			});
			downloadCsv(file.filename, file.content);
			notify.success("Rekap CSV semua SR berhasil diunduh.");
		} catch (error) {
			notify.error(kelolaErrorMessage(error, "Gagal mengunduh CSV rekap."));
		} finally {
			setExporting(false);
		}
	}

	const data = recapQuery.data;
	const rows = data?.rows ?? [];

	const departments = React.useMemo(
		() =>
			[...new Set(rows.map((r) => r.departmentCode).filter(Boolean))].sort(),
		[rows],
	);
	const buildings = React.useMemo(
		() =>
			[
				...new Map(
					rows
						.filter((r) => r.buildingCode)
						.map((r) => [r.buildingCode, r.buildingName || r.buildingCode]),
				).entries(),
			].sort(([a], [b]) => a.localeCompare(b)),
		[rows],
	);

	const q = search.trim().toLowerCase();
	const filteredRows = React.useMemo(() => {
		return rows.filter((row) => {
			if (departmentFilter !== "ALL" && row.departmentCode !== departmentFilter)
				return false;
			if (buildingFilter !== "ALL" && row.buildingCode !== buildingFilter)
				return false;
			if (!q) return true;
			return [
				row.name,
				row.nim,
				row.departmentCode,
				row.positionCode,
				row.buildingName,
			]
				.join(" ")
				.toLowerCase()
				.includes(q);
		});
	}, [buildingFilter, departmentFilter, q, rows]);

	const activeFilterCount =
		(departmentFilter !== "ALL" ? 1 : 0) + (buildingFilter !== "ALL" ? 1 : 0);

	if (recapQuery.isLoading) {
		return (
			<Card>
				<CardBody className="flex flex-col gap-3">
					{periodControl}
					<LoadingBar label="Memuat rekap semua SR" />
					<SkeletonRow />
					<SkeletonRow />
					<SkeletonRow />
				</CardBody>
			</Card>
		);
	}

	if (!data) {
		return (
			<div className="flex flex-col gap-4">
				{periodControl}
				<EmptyState
					illustration={<Users size={40} />}
					title="Rekap belum tersedia"
					description="Data rekap penilaian SR akan tampil saat periode aktif tersedia."
				/>
			</div>
		);
	}

	const detail = detailQuery.data;

	return (
		<div className="flex flex-col gap-5" data-testid="kelola-recap-panel">
			<Card>
				<CardHeader
					title="Rekap semua SR"
					action={
						<div className="flex items-center gap-1 print:hidden">
							{showStatus && (
								<Badge
									tone={data.provisional ? "warning" : "success"}
									data-testid="kelola-recap-status-badge"
								>
									{data.provisional ? "Sementara" : "Terkunci"}
								</Badge>
							)}
							<ActionMenu
								label="Aksi rekap semua SR"
								testId="kelola-recap-menu"
								items={[
									{
										label: "Cetak atau simpan PDF",
										icon: <Printer size={18} />,
										onSelect: () => window.print(),
									},
									{
										label: "Unduh CSV",
										icon: <DownloadSimple size={18} />,
										testId: "kelola-export-csv-btn",
										disabled: exporting,
										onSelect: () => void handleExportCsv(),
									},
									...(data.configHistory.length > 0
										? [
												{
													label: "Riwayat versi",
													icon: <ClockCounterClockwise size={18} />,
													testId: "kelola-config-history-btn",
													onSelect: () => setHistoryOpen(true),
												},
											]
										: []),
								]}
							/>
						</div>
					}
				>
					<p
						className="rs-text-meta rs-tabular mt-1 text-[var(--rs-ink-muted)]"
						data-testid="kelola-config-version-text"
					>
						{filteredRows.length} dari {rows.length} SR · konfigurasi v
						{data.configVersion}
					</p>
				</CardHeader>
				{periodControl && (
					<CardBody className="pt-0 print:hidden">{periodControl}</CardBody>
				)}
			</Card>

			{(data.warnings.length > 0 || data.uncategorizedEvents.length > 0) && (
				<Card>
					<CardHeader
						title="Catatan kelengkapan (tidak memblokir rekap)"
						action={
							<Warning
								size={20}
								weight="fill"
								className="text-[var(--rs-warning-ink)]"
								aria-hidden="true"
							/>
						}
					/>
					<CardBody className="flex flex-col gap-1.5 pt-0">
						{data.warnings.map((w) => (
							<p key={w} className="rs-text-support text-[var(--rs-ink-muted)]">
								• {w}
							</p>
						))}
						{data.uncategorizedEvents.length > 0 && (
							<p className="rs-text-meta text-[var(--rs-ink-subtle)]">
								{data.uncategorizedEvents.length} kegiatan belum berkategori
								sehingga belum dihitung.
							</p>
						)}
					</CardBody>
				</Card>
			)}

			<div className="print:hidden">
				<SearchFilterBar
					value={search}
					onValueChange={setSearch}
					ariaLabel="Cari SR pada rekap"
					placeholder="Cari nama SR, NIM, departemen, atau gedung..."
					filter={{
						title: "Filter rekap SR",
						activeCount: activeFilterCount,
						onReset: () => {
							setDepartmentFilter("ALL");
							setBuildingFilter("ALL");
						},
						content: (
							<div className="flex flex-col gap-4">
								<div className="flex flex-col gap-2">
									<p className="rs-text-label text-[var(--rs-ink)]">
										Departemen
									</p>
									<div className="flex flex-wrap gap-2">
										<Chip
											selected={departmentFilter === "ALL"}
											onClick={() => setDepartmentFilter("ALL")}
										>
											Semua
										</Chip>
										{departments.map((dept) => (
											<Chip
												key={dept}
												selected={departmentFilter === dept}
												onClick={() => setDepartmentFilter(dept)}
											>
												{dept}
											</Chip>
										))}
									</div>
								</div>
								{buildings.length > 0 && (
									<div className="flex flex-col gap-2">
										<p className="rs-text-label text-[var(--rs-ink)]">Gedung</p>
										<div className="flex flex-wrap gap-2">
											<Chip
												selected={buildingFilter === "ALL"}
												onClick={() => setBuildingFilter("ALL")}
											>
												Semua
											</Chip>
											{buildings.map(([code, name]) => (
												<Chip
													key={code}
													selected={buildingFilter === code}
													onClick={() => setBuildingFilter(code)}
												>
													{name}
												</Chip>
											))}
										</div>
									</div>
								)}
							</div>
						),
					}}
				/>
			</div>

			{filteredRows.length === 0 ? (
				<EmptyState
					illustration={<Users size={40} />}
					title="Tidak ada SR yang cocok"
					description="Ubah kata kunci pencarian atau reset filter departemen dan gedung."
				/>
			) : (
				<>
					{/* Tabel desktop */}
					<div className="hidden md:block">
						<Card padding="none">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead>SR</TableHead>
										<TableHead>Dept / Gedung</TableHead>
										<TableHead className="text-right">Kelengkapan</TableHead>
										<TableHead className="text-right">Total berbobot</TableHead>
										<TableHead className="text-right">Poin hadir</TableHead>
										<TableHead className="w-12">
											<span className="sr-only">Aksi</span>
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{filteredRows.map((row) => {
										const score =
											row.totalWeightedScore ?? row.knownWeightedPartial;
										return (
											<TableRow
												key={row.userId}
												data-testid={`kelola-recap-row-${row.userId}`}
											>
												<TableCell>
													<p className="rs-text-item text-[var(--rs-ink)]">
														{row.name}
													</p>
													<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
														{row.nim}
													</p>
												</TableCell>
												<TableCell>
													<p className="rs-text-meta text-[var(--rs-ink)]">
														{row.departmentCode} · {row.positionCode}
													</p>
													<p className="rs-text-caption text-[var(--rs-ink-muted)]">
														{row.buildingName || row.buildingCode || "—"}
													</p>
												</TableCell>
												<TableCell className="text-right">
													<span className="rs-text-meta rs-tabular text-[var(--rs-ink)]">
														{Math.round(row.completionPercentage)}%
													</span>
												</TableCell>
												<TableCell className="text-right">
													<span
														className="rs-text-item rs-tabular text-[var(--rs-ink)]"
														data-testid={`kelola-recap-score-${row.userId}`}
													>
														{fmt(score)}
													</span>
												</TableCell>
												<TableCell className="text-right">
													<span className="rs-text-meta rs-tabular text-[var(--rs-ink)]">
														{row.attendancePointsTotal}
													</span>
												</TableCell>
												<TableCell className="text-right">
													<ActionMenu
														label={`Aksi untuk ${row.name}`}
														testId={`kelola-recap-menu-${row.userId}`}
														items={[
															{
																label: "Lihat detail",
																icon: <Eye size={18} />,
																testId: `kelola-recap-detail-btn-${row.userId}`,
																onSelect: () => setSelectedUserId(row.userId),
															},
														]}
													/>
												</TableCell>
											</TableRow>
										);
									})}
								</TableBody>
							</Table>
						</Card>
					</div>

					{/* Daftar ringkas mobile */}
					<div className="md:hidden">
						<Card padding="none">
							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{filteredRows.map((row) => {
									const score =
										row.totalWeightedScore ?? row.knownWeightedPartial;
									return (
										<ListRow
											key={row.userId}
											title={row.name}
											meta={`${row.departmentCode} · ${row.buildingName || row.buildingCode || "—"} · ${Math.round(row.completionPercentage)}%`}
											onPress={() => setSelectedUserId(row.userId)}
											trailing={
												<span className="rs-text-item rs-tabular text-[var(--rs-ink)]">
													{fmt(score)}
												</span>
											}
										/>
									);
								})}
							</div>
						</Card>
					</div>
				</>
			)}

			{/* Sheet detail SR dengan privasi sesuai peran */}
			<Sheet
				open={Boolean(selectedUserId)}
				onOpenChange={(open) => {
					if (!open) setSelectedUserId(null);
				}}
				side="right"
				title={detail?.member.name ?? "Detail penilaian SR"}
				description={
					detail
						? `${detail.member.nim} · ${detail.member.departmentCode} · ${detail.member.buildingName || detail.member.buildingCode}`
						: undefined
				}
			>
				{detailQuery.isLoading ? (
					<div className="flex flex-col gap-3">
						<LoadingBar label="Memuat rincian nilai" />
						<SkeletonRow />
						<SkeletonRow />
					</div>
				) : !detail ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Detail penilaian SR tidak tersedia.
					</p>
				) : (
					<div
						className="flex flex-col gap-4"
						data-testid="kelola-member-detail-sheet"
					>
						<div className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]">
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								{detail.member.totalWeightedScore !== null
									? "Total nilai berbobot"
									: "Nilai berbobot sementara"}
							</p>
							<p className="rs-text-stat rs-tabular text-[var(--rs-ink)]">
								{fmt(
									detail.member.totalWeightedScore ??
										detail.member.knownWeightedPartial,
								)}
							</p>
							<div className="mt-2">
								<ProgressBar
									value={detail.member.completionPercentage}
									ariaLabel="Kelengkapan komponen SR"
								/>
							</div>
							<p className="rs-text-caption rs-tabular mt-1.5 text-[var(--rs-ink-muted)]">
								Kelengkapan {Math.round(detail.member.completionPercentage)}% ·
								Poin hadir {detail.member.attendancePointsTotal} · Penyesuaian{" "}
								{detail.member.netAdjustmentPoints}
							</p>
						</div>

						<div className="grid grid-cols-2 gap-2.5">
							{[
								["Event Tahunan", detail.member.annualWeighted],
								["Event Bulanan", detail.member.monthlyWeighted],
								["Event Mingguan", detail.member.weeklyWeighted],
								["Departemen", detail.member.departmentWeighted],
								["GForm SR/Maba", detail.member.gformWeighted],
								["Eksternal", detail.member.externalScoreAverage],
							].map(([label, val]) => (
								<div
									key={String(label)}
									className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
								>
									<p className="rs-text-caption text-[var(--rs-ink-muted)]">
										{label}
									</p>
									<p className="rs-text-title rs-tabular mt-0.5 text-[var(--rs-ink)]">
										{fmt(val as number | null)}
									</p>
								</div>
							))}
						</div>

						{/* Privasi A-9/D07: evaluatorDetails HANYA dikirim backend untuk HCO/Superadmin pada SR lain */}
						{detail.member.detailed.evaluatorDetails ? (
							<div
								className="flex flex-col gap-3"
								data-testid="kelola-sensitive-evaluator-details"
							>
								<h3 className="rs-text-title text-[var(--rs-ink)]">
									Identitas penilai & komentar (HCO / Superadmin)
								</h3>
								{detail.member.detailed.evaluatorDetails.departmentScores.map(
									(item) => (
										<div
											key={item.id}
											className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
										>
											<p className="rs-text-item text-[var(--rs-ink)]">
												{item.evaluatorName} · Departemen TW{" "}
												{item.quarterNumber}
											</p>
											<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
												Rata {fmt(item.averageScore)} ({item.commitment}/
												{item.teamwork}/{item.attitude}/{item.contribution})
											</p>
											{item.comment && (
												<p className="rs-text-support mt-1.5 text-[var(--rs-ink)]">
													{item.comment}
												</p>
											)}
										</div>
									),
								)}
								{detail.member.detailed.evaluatorDetails.eventScores.map(
									(item) => (
										<div
											key={item.id}
											className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
										>
											<p className="rs-text-item text-[var(--rs-ink)]">
												{item.evaluatorName} · {item.eventTitle}
											</p>
											<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
												Rata {fmt(item.averageScore)}
											</p>
											{item.comment && (
												<p className="rs-text-support mt-1.5 text-[var(--rs-ink)]">
													{item.comment}
												</p>
											)}
										</div>
									),
								)}
								{detail.member.detailed.evaluatorDetails.departmentScores
									.length === 0 &&
									detail.member.detailed.evaluatorDetails.eventScores.length ===
										0 && (
										<p className="rs-text-support text-[var(--rs-ink-muted)]">
											Belum ada penilaian masuk untuk SR ini.
										</p>
									)}
							</div>
						) : (
							<div
								className="rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
								data-testid="kelola-privacy-notice"
							>
								<p className="rs-text-meta text-[var(--rs-ink-muted)]">
									Identitas penilai dan komentar mentah disembunyikan sesuai
									kebijakan privasi peran.
								</p>
							</div>
						)}
					</div>
				)}
			</Sheet>

			<Sheet
				open={historyOpen}
				onOpenChange={setHistoryOpen}
				side="compact"
				title="Riwayat versi konfigurasi"
				description={`Periode ${data.period.name} saat ini menggunakan konfigurasi v${data.configVersion}.`}
				footer={
					<Button
						type="button"
						variant="secondary"
						onClick={() => setHistoryOpen(false)}
					>
						Tutup
					</Button>
				}
			>
				<div
					className="flex flex-col divide-y divide-[var(--rs-line)]"
					data-testid="kelola-config-history-list"
				>
					{data.configHistory.map((entry) => (
						<div key={entry.id} className="py-2.5 first:pt-0 last:pb-0">
							<div className="flex items-center justify-between gap-2">
								<p className="rs-text-item text-[var(--rs-ink)]">
									{entry.reason || entry.action}
								</p>
								{entry.configVersion !== null && (
									<Badge tone="neutral">
										<span className="rs-tabular">v{entry.configVersion}</span>
									</Badge>
								)}
							</div>
							<p className="rs-text-caption rs-tabular mt-0.5 text-[var(--rs-ink-muted)]">
								{entry.actorName} · {formatDateTime(entry.createdAt)}
							</p>
						</div>
					))}
				</div>
			</Sheet>
		</div>
	);
}
