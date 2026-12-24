"use client";

import {
	CaretDown,
	CaretLeft,
	CaretRight,
	ClockCounterClockwise,
	DownloadSimple,
	Eye,
	Printer,
	Users,
	Warning,
	X,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody } from "@resora/ui/components/card";
import { Chip } from "@resora/ui/components/chip";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import { ListRow } from "@resora/ui/components/list-row";
import { LoadingBar } from "@resora/ui/components/loading-bar";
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
import { cn } from "@resora/ui/lib/utils";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { kelolaErrorMessage } from "@/features/penilaian-kelola/kelola-errors";
import { MemberDetail } from "@/features/penilaian-kelola/member-detail";
import { MonitoringPanel } from "@/features/penilaian-kelola/monitoring-panel";
import { downloadCsv } from "@/lib/download";
import { notify } from "@/lib/notify";
import { positionBonusLabel } from "@/lib/position-bonus";
import { trpc } from "@/utils/trpc";

export interface RecapAllPanelProps {
	evaluationPeriodId: string;
	/** Pemilih periode, ditaruh di dalam kartu rekap (bukan di atas halaman). */
	periodControl?: React.ReactNode;
	/** Tampilkan badge status di ringkasan (header halaman biasanya sudah memuatnya). */
	showStatus?: boolean;
	/** Gabungkan progres pengisian semua SR ke ringkasan (izin pantauan pra-final). */
	showMonitoring?: boolean;
}

type SortKey = "name" | "completion" | "score" | "points";

type SortDir = "asc" | "desc";

interface PersistedState {
	search: string;
	department: string;
	building: string;
	sort: { key: SortKey; dir: SortDir } | null;
	page: number;
	selectedUserId: string | null;
}

const PAGE_SIZE = 25;

const SORT_OPTIONS: readonly { key: SortKey; dir: SortDir; label: string }[] = [
	{ key: "name", dir: "asc", label: "Nama A–Z" },
	{ key: "score", dir: "desc", label: "Nilai tertinggi" },
	{ key: "score", dir: "asc", label: "Nilai terendah" },
	{ key: "completion", dir: "asc", label: "Kelengkapan terendah" },
	{ key: "points", dir: "desc", label: "Poin hadir terbanyak" },
];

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

const EMPTY_STATE: PersistedState = {
	search: "",
	department: "ALL",
	building: "ALL",
	sort: null,
	page: 1,
	selectedUserId: null,
};

/** Pencarian, filter, urutan, halaman, dan detail terbuka bertahan saat pindah tab. */
function loadPersisted(key: string): PersistedState {
	if (typeof window === "undefined") return EMPTY_STATE;
	try {
		const raw = window.sessionStorage.getItem(key);
		if (!raw) return EMPTY_STATE;
		return { ...EMPTY_STATE, ...(JSON.parse(raw) as Partial<PersistedState>) };
	} catch {
		return EMPTY_STATE;
	}
}

export function RecapAllPanel({
	evaluationPeriodId,
	periodControl,
	showStatus = true,
	showMonitoring = false,
}: RecapAllPanelProps) {
	const queryClient = useQueryClient();
	const storageKey = `resora:rekap-sr:${evaluationPeriodId}`;
	const [initial] = React.useState(() => loadPersisted(storageKey));
	const [search, setSearch] = React.useState(initial.search);
	const [departmentFilter, setDepartmentFilter] = React.useState(
		initial.department,
	);
	const [buildingFilter, setBuildingFilter] = React.useState(initial.building);
	const [sort, setSort] = React.useState(initial.sort);
	const [page, setPage] = React.useState(initial.page);
	const [selectedUserId, setSelectedUserId] = React.useState<string | null>(
		initial.selectedUserId,
	);
	const [historyOpen, setHistoryOpen] = React.useState(false);
	const [monitoringOpen, setMonitoringOpen] = React.useState(false);
	const [notesOpen, setNotesOpen] = React.useState(false);
	const [exporting, setExporting] = React.useState(false);
	const [printing, setPrinting] = React.useState(false);

	React.useEffect(() => {
		const state: PersistedState = {
			search,
			department: departmentFilter,
			building: buildingFilter,
			sort,
			page,
			selectedUserId,
		};
		try {
			window.sessionStorage.setItem(storageKey, JSON.stringify(state));
		} catch {
			// Penyimpanan penuh/dilarang: abaikan, fitur ini hanya kenyamanan.
		}
	}, [
		buildingFilter,
		departmentFilter,
		page,
		search,
		selectedUserId,
		sort,
		storageKey,
	]);

	const recapQuery = useQuery({
		...trpc.penilaian.recapList.queryOptions({
			evaluationPeriodId,
			aggregateOnly: false,
		}),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	const monitoringQuery = useQuery({
		...trpc.penilaian.monitoring.queryOptions({ evaluationPeriodId }),
		enabled: showMonitoring && Boolean(evaluationPeriodId),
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

	/** Cetak semua baris, bukan hanya halaman yang sedang tampil. */
	function handlePrint() {
		setPrinting(true);
		window.setTimeout(() => {
			window.print();
			setPrinting(false);
		}, 80);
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
	const scoreOf = (row: (typeof rows)[number]) =>
		row.totalWeightedScore ?? row.knownWeightedPartial;
	const isLocked = data?.period.status === "FINAL";
	const scoreText = (row: (typeof rows)[number]) =>
		isLocked && row.totalWeightedScore === null
			? "Belum lengkap"
			: fmt(scoreOf(row));

	const filteredRows = React.useMemo(() => {
		const matched = rows.filter((row) => {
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
		if (!sort) return matched;
		const dir = sort.dir === "asc" ? 1 : -1;
		const value = (row: (typeof rows)[number]): number | string => {
			if (sort.key === "name") return row.name.toLowerCase();
			if (sort.key === "completion") return row.completionPercentage;
			if (sort.key === "points") return row.attendancePointsTotal;
			return scoreOf(row);
		};
		return [...matched].sort((a, b) => {
			const av = value(a);
			const bv = value(b);
			if (typeof av === "string" && typeof bv === "string")
				return av.localeCompare(bv, "id") * dir;
			return ((av as number) - (bv as number)) * dir;
		});
	}, [buildingFilter, departmentFilter, q, rows, sort]);

	const activeFilterCount =
		(departmentFilter !== "ALL" ? 1 : 0) + (buildingFilter !== "ALL" ? 1 : 0);
	const hasActiveQuery = activeFilterCount > 0 || q !== "";

	const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
	const currentPage = Math.min(page, pageCount);
	const pagedRows = printing
		? filteredRows
		: filteredRows.slice(
				(currentPage - 1) * PAGE_SIZE,
				currentPage * PAGE_SIZE,
			);
	const rangeStart =
		filteredRows.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
	const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredRows.length);

	function resetFilters() {
		setSearch("");
		setDepartmentFilter("ALL");
		setBuildingFilter("ALL");
		setPage(1);
	}

	function toggleSort(key: SortKey) {
		setPage(1);
		setSort((prev) => {
			if (!prev || prev.key !== key)
				return { key, dir: key === "name" ? "asc" : "desc" };
			if (prev.dir === "desc" && key !== "name") return { key, dir: "asc" };
			if (prev.dir === "asc" && key === "name") return { key, dir: "desc" };
			return null;
		});
	}
	const sortDirection = (key: SortKey): "asc" | "desc" | "none" =>
		sort?.key === key ? sort.dir : "none";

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

	if (recapQuery.isError) {
		return (
			<ErrorState
				title="Rekap semua SR gagal dimuat"
				retrying={recapQuery.isFetching}
				onRetry={() => void recapQuery.refetch()}
			/>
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
	const mon = monitoringQuery.data;
	const monPct =
		mon && mon.totalRosterCount > 0
			? Math.round((mon.assessedCount / mon.totalRosterCount) * 100)
			: 0;
	const noteCount =
		data.warnings.length + (data.uncategorizedEvents.length > 0 ? 1 : 0);

	const pagination =
		filteredRows.length > PAGE_SIZE && !printing ? (
			<>
				<span className="rs-tabular">
					{rangeStart}–{rangeEnd} dari {filteredRows.length} SR
				</span>
				<div className="flex items-center gap-1 print:hidden">
					<Button
						type="button"
						variant="secondary"
						size="sm"
						leadingIcon={<CaretLeft size={16} />}
						disabled={currentPage <= 1}
						onClick={() => setPage(currentPage - 1)}
					>
						Sebelumnya
					</Button>
					<span className="rs-text-meta rs-tabular px-2">
						{currentPage}/{pageCount}
					</span>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						trailingIcon={<CaretRight size={16} />}
						disabled={currentPage >= pageCount}
						onClick={() => setPage(currentPage + 1)}
					>
						Berikutnya
					</Button>
				</div>
			</>
		) : undefined;

	return (
		<div className="flex flex-col gap-4" data-testid="kelola-recap-panel">
			{/* Ringkasan ringkas: kondisi pengisian + aksi utama di satu strip. */}
			<Card as="section" aria-label="Ringkasan rekap semua SR">
				<CardBody className="flex flex-col gap-3">
					<div className="flex items-start justify-between gap-3">
						<div className="min-w-0">
							<h2 className="rs-text-card-title text-[var(--rs-ink)]">
								Rekap semua SR
							</h2>
							<p
								className="rs-text-meta rs-tabular mt-0.5 text-[var(--rs-ink-muted)]"
								data-testid="kelola-config-version-text"
							>
								{filteredRows.length < rows.length
									? `${filteredRows.length} dari ${rows.length} SR`
									: `${rows.length} SR`}{" "}
								· konfigurasi v{data.configVersion}
							</p>
						</div>
						<div className="flex shrink-0 items-center gap-1 print:hidden">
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
										label: "Unduh CSV",
										icon: <DownloadSimple size={18} />,
										testId: "kelola-export-csv-menu",
										disabled: exporting,
										onSelect: () => void handleExportCsv(),
									},
									{
										label: "Cetak atau simpan PDF",
										icon: <Printer size={18} />,
										onSelect: handlePrint,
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
					</div>

					{periodControl && <div className="print:hidden">{periodControl}</div>}

					{showMonitoring && mon && (
						<button
							type="button"
							data-testid="rekap-monitoring-open"
							onClick={() => setMonitoringOpen(true)}
							aria-label={`Rincian progres pengisian: ${mon.assessedCount} dari ${mon.totalRosterCount} SR lengkap`}
							className="flex w-full cursor-pointer items-center gap-4 rounded-rs-md bg-[var(--rs-brand-tint)] p-3 text-left transition-colors duration-[var(--rs-dur-fast)] hover:bg-[var(--rs-brand-tint-2)] md:px-5 print:hidden"
						>
							<CircularGauge
								value={monPct}
								ariaLabel="Progres pengisian semua SR"
								on="tint"
							/>
							<span className="flex min-w-0 flex-1 flex-col gap-4 md:flex-row md:items-center md:justify-between">
								<span className="flex flex-col">
									<span className="rs-text-section rs-tabular text-[var(--rs-ink)]">
										{mon.assessedCount}/{mon.totalRosterCount}
									</span>
									<span className="rs-text-support text-[var(--rs-ink-muted)]">
										SR lengkap
									</span>
								</span>
								<span className="hidden gap-10 md:flex lg:gap-16">
									{(
										[
											[
												"Departemen",
												mon.department.evaluatedCount,
												mon.department.targetCount,
											],
											[
												"GForm SR & Maba",
												mon.gform.evaluatedCount,
												mon.gform.targetCount,
											],
											[
												"Kegiatan selesai dinilai",
												mon.events.filter(
													(evt) =>
														evt.expectedPairs > 0 &&
														evt.submittedPairs >= evt.expectedPairs,
												).length,
												mon.events.length,
											],
										] as const
									).map(([label, done, total]) => (
										<span key={label} className="flex flex-col">
											<span className="rs-text-card-title rs-tabular text-[var(--rs-ink)]">
												{total > 0 ? `${done}/${total}` : "—"}
											</span>
											<span className="rs-text-meta text-[var(--rs-ink-muted)]">
												{label}
											</span>
										</span>
									))}
								</span>
							</span>
							<CaretRight
								size={18}
								className="shrink-0 text-[var(--rs-ink-muted)]"
								aria-hidden="true"
							/>
						</button>
					)}

					{noteCount > 0 && (
						<div className="flex flex-col gap-2 print:hidden">
							<button
								type="button"
								aria-expanded={notesOpen}
								onClick={() => setNotesOpen((open) => !open)}
								className="rs-text-support flex min-h-11 items-center gap-2 self-start text-[var(--rs-warning-ink)]"
							>
								<Warning size={18} weight="fill" aria-hidden="true" />
								<span>{noteCount} catatan kelengkapan</span>
								<CaretDown
									size={16}
									aria-hidden="true"
									className={cn(
										"transition-transform duration-[var(--rs-dur-fast)]",
										notesOpen && "rotate-180",
									)}
								/>
							</button>
							{notesOpen && (
								<div className="flex flex-col gap-1.5 pl-1">
									{data.warnings.map((w) => (
										<p
											key={w}
											className="rs-text-support text-[var(--rs-ink-muted)]"
										>
											• {w}
										</p>
									))}
									{data.uncategorizedEvents.length > 0 && (
										<p className="rs-text-support text-[var(--rs-ink-muted)]">
											• {data.uncategorizedEvents.length} kegiatan belum
											berkategori sehingga belum dihitung.
										</p>
									)}
								</div>
							)}
						</div>
					)}
				</CardBody>
			</Card>

			{/* Cari, filter, urutan. */}
			<div className="flex flex-col gap-2 print:hidden">
				<SearchFilterBar
					value={search}
					onValueChange={(value) => {
						setSearch(value);
						setPage(1);
					}}
					ariaLabel="Cari SR pada rekap"
					placeholder="Cari nama SR, NIM, departemen, atau gedung..."
					filter={{
						title: "Filter dan urutan",
						activeCount: activeFilterCount,
						onReset: resetFilters,
						content: (
							<div className="flex flex-col gap-4">
								<div className="flex flex-col gap-2">
									<p className="rs-text-label text-[var(--rs-ink)]">Urutkan</p>
									<div className="flex flex-wrap gap-2">
										{SORT_OPTIONS.map((option) => (
											<Chip
												key={option.label}
												selected={
													sort?.key === option.key && sort.dir === option.dir
												}
												onClick={() => {
													setPage(1);
													setSort({ key: option.key, dir: option.dir });
												}}
											>
												{option.label}
											</Chip>
										))}
									</div>
								</div>
								<div className="flex flex-col gap-2">
									<p className="rs-text-label text-[var(--rs-ink)]">
										Departemen
									</p>
									<div className="flex flex-wrap gap-2">
										<Chip
											selected={departmentFilter === "ALL"}
											onClick={() => {
												setDepartmentFilter("ALL");
												setPage(1);
											}}
										>
											Semua
										</Chip>
										{departments.map((dept) => (
											<Chip
												key={dept}
												selected={departmentFilter === dept}
												onClick={() => {
													setDepartmentFilter(dept);
													setPage(1);
												}}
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
												onClick={() => {
													setBuildingFilter("ALL");
													setPage(1);
												}}
											>
												Semua
											</Chip>
											{buildings.map(([code, name]) => (
												<Chip
													key={code}
													selected={buildingFilter === code}
													onClick={() => {
														setBuildingFilter(code);
														setPage(1);
													}}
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
				{hasActiveQuery && (
					<div
						className="flex flex-wrap items-center gap-2"
						data-testid="kelola-recap-active-filters"
					>
						{departmentFilter !== "ALL" && (
							<Chip
								selected
								aria-label={`Hapus filter departemen ${departmentFilter}`}
								onClick={() => setDepartmentFilter("ALL")}
							>
								Dept {departmentFilter}
								<X size={14} weight="bold" aria-hidden="true" />
							</Chip>
						)}
						{buildingFilter !== "ALL" && (
							<Chip
								selected
								aria-label="Hapus filter gedung"
								onClick={() => setBuildingFilter("ALL")}
							>
								Gedung{" "}
								{buildings.find(([code]) => code === buildingFilter)?.[1] ??
									buildingFilter}
								<X size={14} weight="bold" aria-hidden="true" />
							</Chip>
						)}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={resetFilters}
						>
							Reset
						</Button>
					</div>
				)}
			</div>

			{filteredRows.length === 0 ? (
				<EmptyState
					illustration={<Users size={40} />}
					title="Tidak ada SR yang cocok"
					description="Ubah kata kunci pencarian atau reset filter departemen dan gedung."
					action={
						hasActiveQuery ? (
							<Button type="button" variant="secondary" onClick={resetFilters}>
								Reset pencarian dan filter
							</Button>
						) : undefined
					}
				/>
			) : (
				<>
					{/* Tabel desktop: kepala lengket, angka tabular, urut per kolom. */}
					<div className="hidden md:block">
						<Table
							caption="Rekap nilai semua SR"
							scrollClassName={printing ? undefined : "max-h-[68vh]"}
							footer={pagination}
						>
							<TableHeader>
								<TableRow>
									<TableHead
										sortDirection={sortDirection("name")}
										onSort={() => toggleSort("name")}
									>
										SR
									</TableHead>
									<TableHead>Dept · Jabatan</TableHead>
									<TableHead>Gedung</TableHead>
									<TableHead
										className="text-right"
										sortDirection={sortDirection("completion")}
										onSort={() => toggleSort("completion")}
									>
										Kelengkapan
									</TableHead>
									<TableHead className="text-right">Bonus jabatan</TableHead>
									<TableHead
										className="text-right"
										sortDirection={sortDirection("score")}
										onSort={() => toggleSort("score")}
									>
										Total berbobot
									</TableHead>
									<TableHead
										className="text-right"
										sortDirection={sortDirection("points")}
										onSort={() => toggleSort("points")}
									>
										Poin hadir
									</TableHead>
									<TableHead className="w-12">
										<span className="sr-only">Aksi</span>
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{pagedRows.map((row) => (
									<TableRow
										key={row.userId}
										data-testid={`kelola-recap-row-${row.userId}`}
										className={cn(
											"cursor-pointer",
											selectedUserId === row.userId &&
												"bg-[var(--rs-table-row-hover)]",
										)}
										onClick={() => setSelectedUserId(row.userId)}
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
											<span className="rs-text-meta text-[var(--rs-ink)]">
												{row.departmentCode} · {row.positionCode}
											</span>
										</TableCell>
										<TableCell>
											<span className="rs-text-meta text-[var(--rs-ink-muted)]">
												{row.buildingName || row.buildingCode || "—"}
											</span>
										</TableCell>
										<TableCell numeric>
											<div className="ml-auto flex w-24 flex-col items-end gap-1">
												<span className="rs-text-meta">
													{Math.round(row.completionPercentage)}%
												</span>
												<ProgressBar
													value={row.completionPercentage}
													ariaLabel={`Kelengkapan ${row.name}`}
												/>
											</div>
										</TableCell>
										<TableCell numeric>
											<span className="rs-text-meta">
												{row.positionBonus > 0 ? `+${row.positionBonus}` : "—"}
											</span>
											{printing &&
												row.positionBonuses.map((item) => (
													<p
														key={item.committeeId}
														className="rs-text-caption text-[var(--rs-ink-muted)]"
													>
														{positionBonusLabel(item)}
													</p>
												))}
										</TableCell>
										<TableCell numeric>
											<span
												className="rs-text-item"
												data-testid={`kelola-recap-score-${row.userId}`}
											>
												{scoreText(row)}
											</span>
										</TableCell>
										<TableCell numeric>
											<span className="rs-text-meta">
												{row.attendancePointsTotal}
											</span>
										</TableCell>
										<TableCell
											className="text-right"
											onClick={(event) => event.stopPropagation()}
										>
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
								))}
							</TableBody>
						</Table>
					</div>

					{/* Daftar ringkas mobile: satu ketukan membuka detail. */}
					<div className="flex flex-col gap-2 md:hidden">
						<Card padding="none">
							<div className="flex flex-col divide-y divide-[var(--rs-line)]">
								{pagedRows.map((row) => (
									<ListRow
										key={row.userId}
										title={row.name}
										meta={`${row.departmentCode} · ${row.buildingName || row.buildingCode || "—"} · ${Math.round(row.completionPercentage)}% lengkap`}
										onPress={() => setSelectedUserId(row.userId)}
										trailing={
											<span className="rs-text-item rs-tabular text-[var(--rs-ink)]">
												{scoreText(row)}
											</span>
										}
									/>
								))}
							</div>
						</Card>
						{pagination && (
							<div className="rs-text-meta flex flex-wrap items-center justify-between gap-2 text-[var(--rs-ink-muted)]">
								{pagination}
							</div>
						)}
					</div>
				</>
			)}

			{/* Drawer detail: konteks tabel tetap terlihat di belakangnya. */}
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
				) : detailQuery.isError || !detail ? (
					<p className="rs-text-support text-[var(--rs-ink-muted)]">
						Detail penilaian SR tidak tersedia.
					</p>
				) : (
					<MemberDetail
						isLocked={isLocked}
						key={detail.member.userId}
						member={detail.member}
						formatScore={fmt}
					/>
				)}
			</Sheet>

			<Sheet
				open={monitoringOpen}
				onOpenChange={setMonitoringOpen}
				side="right"
				title="Progres pengisian"
			>
				{monitoringOpen && (
					<MonitoringPanel evaluationPeriodId={evaluationPeriodId} />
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
