"use client";

import { DAILY_LOG_ACTIVITY_LABELS } from "@resora/api/modules/daily-log/daily-log.contracts";
import {
	VIOLATION_TYPE_LABELS,
	type ViolationType,
} from "@resora/api/modules/violations/violations.contracts";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	Building2,
	CalendarCheck,
	CalendarDays,
	ChartNoAxesColumn,
	CircleCheck,
	ClipboardCheck,
	FileText,
	House,
	ShieldAlert,
	Sparkles,
	TrendingDown,
	TrendingUp,
	UserCheck,
	Users,
} from "lucide-react";
import { useState } from "react";
import type { DitmawaPage as DitmawaPageKey } from "@/config/navigation";
import { violationTypeChartToken } from "@/features/violations/public";
import { trpc } from "@/utils/trpc";
import {
	BarChart,
	DataTable,
	DitmawaPage,
	DonutChart,
	dateFormat,
	dateTimeFormat,
	number,
	Pager,
	Panel,
	pct,
	ratio,
	readyData,
	SectionNotice,
	StatTile,
	useDitmawaPeriod,
} from "./ditmawa-ui";

const queryMeta = {
	meta: { errorHandledLocally: true },
	retry: false,
} as const;
const PAGE_SIZE = 10;

function Tiles({ count, children }: { count?: 4; children: React.ReactNode }) {
	return (
		<div className="resora-mm-tiles" data-count={count}>
			{children}
		</div>
	);
}

/* ---------------- Organisasi ---------------- */

function OrganizationPage() {
	const query = useQuery({
		...trpc.dashboard.ditmawa.organization.queryOptions(),
		...queryMeta,
	});
	const loading = query.isLoading;
	const data = readyData(query.data);
	const leaders = data?.departments.reduce((s, d) => s + d.leaderCount, 0);
	return (
		<DitmawaPage
			title="Struktur organisasi"
			description="Komposisi Senior Resident aktif per departemen. Nama dan identitas anggota tidak ditampilkan."
			periodic={false}
			scopeNote="Data keanggotaan saat ini."
		>
			<Tiles>
				<StatTile
					tone="primary"
					icon={Users}
					label="SR aktif"
					value={data ? number.format(data.totalActiveSr) : null}
					loading={loading}
				/>
				<StatTile
					tone="accent"
					icon={Building2}
					label="Departemen"
					value={data ? number.format(data.departments.length) : null}
					loading={loading}
				/>
				<StatTile
					tone="success"
					icon={UserCheck}
					label="Ketua departemen tercatat"
					value={leaders != null ? number.format(leaders) : null}
					loading={loading}
				/>
			</Tiles>
			{data ? (
				<div className="resora-ditmawa-stack">
					<Panel title="SR aktif per departemen">
						<BarChart
							label="SR aktif per departemen"
							categories={data.departments.map((d) => d.name)}
							series={[
								{
									name: "SR aktif",
									data: data.departments.map((d) => d.activeMembers),
								},
							]}
						/>
					</Panel>
					<Panel title="Rincian departemen">
						<DataTable
							caption="Rincian departemen"
							rows={data.departments}
							rowKey={(d) => d.code}
							columns={[
								{ header: "Departemen", cell: (d) => d.name },
								{
									header: "SR aktif",
									align: "right",
									cell: (d) => number.format(d.activeMembers),
								},
								{
									header: "Ketua",
									align: "right",
									cell: (d) => number.format(d.leaderCount),
								},
							]}
						/>
					</Panel>
				</div>
			) : (
				<Panel title="Departemen">
					<SectionNotice section={query.data} loading={loading} />
				</Panel>
			)}
		</DitmawaPage>
	);
}

/* ---------------- Kegiatan ---------------- */

function ActivitiesPage() {
	const { periodId, ready } = useDitmawaPeriod();
	const [paging, setPaging] = useState({ periodId, page: 1 });
	// Changing the period starts again from the first page.
	const page = paging.periodId === periodId ? paging.page : 1;
	const query = useQuery({
		...trpc.dashboard.ditmawa.activities.queryOptions({
			periodId,
			page,
			pageSize: PAGE_SIZE,
		}),
		...queryMeta,
		enabled: ready,
		placeholderData: (previous) => previous,
	});
	const loading = query.isLoading || !ready;
	const data = readyData(query.data);
	return (
		<DitmawaPage
			title="Kegiatan SR"
			description="Kegiatan yang dipublikasikan atau sudah selesai pada periode terpilih. Daftar peserta tidak ditampilkan."
			periodic
		>
			<Tiles>
				<StatTile
					tone="accent"
					icon={CalendarDays}
					label="Total kegiatan"
					value={data ? number.format(data.total) : null}
					loading={loading}
				/>
				<StatTile
					tone="success"
					icon={CircleCheck}
					label="Selesai"
					value={data ? number.format(data.closed) : null}
					loading={loading}
				/>
				<StatTile
					tone="primary"
					icon={CalendarCheck}
					label="Berjalan atau terjadwal"
					value={data ? number.format(data.published) : null}
					loading={loading}
				/>
			</Tiles>
			<Panel
				title="Daftar kegiatan"
				subtitle={
					data
						? `${number.format(data.total)} kegiatan, diurutkan dari yang terbaru.`
						: undefined
				}
			>
				{data ? (
					<>
						<DataTable
							caption="Daftar kegiatan"
							rows={data.items}
							rowKey={(item) => item.eventId}
							columns={[
								{
									header: "Kegiatan",
									cell: (item) => (
										<span className="font-medium">{item.title}</span>
									),
								},
								{
									header: "Waktu",
									cell: (item) =>
										dateTimeFormat.format(new Date(item.startsAt)),
								},
								{
									header: "Status",
									cell: (item) => (
										<span
											className="resora-mm-chip"
											data-tone={
												item.status === "CLOSED" ? "success" : "accent"
											}
										>
											{item.status === "CLOSED"
												? "Selesai"
												: "Berjalan/terjadwal"}
										</span>
									),
								},
								{
									header: "Penyelenggara",
									cell: (item) => item.organizerName ?? "—",
								},
							]}
						/>
						<Pager
							page={data.page}
							pageSize={data.pageSize}
							total={data.total}
							busy={query.isFetching}
							onPage={(next) => setPaging({ periodId, page: next })}
						/>
					</>
				) : (
					<SectionNotice section={query.data} loading={loading} />
				)}
			</Panel>
		</DitmawaPage>
	);
}

/* ---------------- Kehadiran & poin ---------------- */

function AttendancePage() {
	const { periodId, ready } = useDitmawaPeriod();
	const query = useQuery({
		...trpc.dashboard.ditmawa.attendance.queryOptions({ periodId }),
		...queryMeta,
		enabled: ready,
	});
	const loading = query.isLoading || !ready;
	const data = readyData(query.data);
	return (
		<DitmawaPage
			title="Kehadiran & poin"
			description="Rekap kehadiran SR pada kegiatan berpoin. Rasio dihitung dari jumlah hadir dibanding seluruh kewajiban hadir."
			periodic
		>
			<Tiles count={4}>
				<StatTile
					tone="accent"
					icon={CalendarDays}
					label="Kegiatan berpoin"
					value={data ? number.format(data.scoredEventCount) : null}
					loading={loading}
				/>
				<StatTile
					tone="primary"
					icon={Users}
					label="Peserta"
					value={data ? number.format(data.participantCount) : null}
					loading={loading}
				/>
				<StatTile
					tone="success"
					icon={UserCheck}
					label="Rasio kehadiran"
					value={pct(data?.attendancePercentage)}
					chip={
						data
							? `${number.format(data.attendedCount)} hadir · ${number.format(data.absentCount)} tidak`
							: undefined
					}
					loading={loading}
				/>
				<StatTile
					tone="warning"
					icon={ChartNoAxesColumn}
					label="Poin kehadiran terkumpul"
					value={data ? number.format(data.totalPoints) : null}
					chip={
						data
							? `dari ${number.format(data.maximumPossiblePoints)} maks`
							: undefined
					}
					loading={loading}
				/>
			</Tiles>
			{data ? (
				<div className="resora-ditmawa-stack">
					<Panel title="Hadir dan tidak hadir per departemen">
						<BarChart
							label="Kehadiran per departemen"
							categories={data.byDepartment.map((d) => d.code)}
							series={[
								{
									name: "Hadir",
									data: data.byDepartment.map((d) => d.attended),
								},
								{
									name: "Tidak hadir",
									data: data.byDepartment.map((d) => d.absent),
								},
							]}
						/>
					</Panel>
					<Panel title="Rincian per departemen">
						<DataTable
							caption="Kehadiran per departemen"
							rows={data.byDepartment}
							rowKey={(d) => d.code}
							columns={[
								{ header: "Departemen", cell: (d) => d.name ?? d.code },
								{
									header: "Hadir",
									align: "right",
									cell: (d) => number.format(d.attended),
								},
								{
									header: "Tidak hadir",
									align: "right",
									cell: (d) => number.format(d.absent),
								},
								{
									header: "Rasio",
									align: "right",
									cell: (d) =>
										pct(ratio(d.attended, d.attended + d.absent)) ?? "—",
								},
								{
									header: "Poin",
									align: "right",
									cell: (d) => number.format(d.points),
								},
							]}
						/>
					</Panel>
				</div>
			) : (
				<Panel title="Kehadiran">
					<SectionNotice section={query.data} loading={loading} />
				</Panel>
			)}
		</DitmawaPage>
	);
}

/* ---------------- Kinerja ---------------- */

function PerformancePage() {
	const query = useQuery({
		...trpc.dashboard.ditmawa.performance.queryOptions(),
		...queryMeta,
	});
	const loading = query.isLoading;
	const data = readyData(query.data);
	return (
		<DitmawaPage
			title="Kinerja SR"
			description="Hasil penilaian kinerja SR yang sudah difinalisasi. Nilai per orang, draf, dan komentar rahasia tidak ditampilkan."
			periodic={false}
			scopeNote={
				data
					? `Periode evaluasi ${data.periodName}${data.finalizedAt ? ` · difinalisasi ${dateFormat.format(new Date(data.finalizedAt))}` : ""}`
					: "Mengikuti periode evaluasi aktif, bukan pilihan periode SR."
			}
		>
			<Tiles count={4}>
				<StatTile
					tone="success"
					icon={ClipboardCheck}
					label="Rata-rata nilai final"
					value={
						data?.averageScore != null ? number.format(data.averageScore) : null
					}
					loading={loading}
				/>
				<StatTile
					tone="primary"
					icon={Users}
					label="SR dinilai"
					value={data ? number.format(data.assessedCount) : null}
					chip={data ? `dari ${number.format(data.memberCount)}` : undefined}
					loading={loading}
				/>
				<StatTile
					tone="accent"
					icon={TrendingUp}
					label="Memenuhi standar"
					value={data ? number.format(data.meetsThresholdCount) : null}
					loading={loading}
				/>
				<StatTile
					tone="warning"
					icon={TrendingDown}
					label="Perlu peningkatan"
					value={data ? number.format(data.needsImprovementCount) : null}
					loading={loading}
				/>
			</Tiles>
			{data ? (
				<div className="resora-ditmawa-stack">
					<Panel title="Rata-rata nilai per departemen">
						<BarChart
							label="Rata-rata nilai per departemen"
							categories={data.byDepartment.map((d) => d.departmentCode)}
							series={[
								{
									name: "Rata-rata nilai",
									data: data.byDepartment.map((d) => d.averageScore),
								},
							]}
						/>
					</Panel>
					<Panel title="Rincian per departemen">
						<DataTable
							caption="Nilai per departemen"
							rows={data.byDepartment}
							rowKey={(d) => d.departmentCode}
							columns={[
								{ header: "Departemen", cell: (d) => d.departmentCode },
								{
									header: "SR dinilai",
									align: "right",
									cell: (d) => number.format(d.assessedCount),
								},
								{
									header: "Rata-rata",
									align: "right",
									cell: (d) => number.format(d.averageScore),
								},
							]}
						/>
					</Panel>
				</div>
			) : (
				<Panel title="Hasil penilaian">
					<SectionNotice section={query.data} loading={loading} />
				</Panel>
			)}
		</DitmawaPage>
	);
}

/* ---------------- Pelanggaran ---------------- */

function ViolationsPage() {
	const { periodId, ready } = useDitmawaPeriod();
	const query = useQuery({
		...trpc.dashboard.ditmawa.violations.queryOptions({ periodId }),
		...queryMeta,
		enabled: ready,
	});
	const loading = query.isLoading || !ready;
	const data = readyData(query.data);
	const typeLabel = (type: string) =>
		VIOLATION_TYPE_LABELS[type as ViolationType] ?? type;
	const byType = data ? [...data.byType].sort((a, b) => b.count - a.count) : [];
	const byBuilding = data
		? [...data.byBuilding].sort((a, b) => b.count - a.count)
		: [];
	return (
		<DitmawaPage
			title="Pelanggaran MABA"
			description="Laporan pelanggaran aktif pada periode terpilih, per jenis dan per gedung. Identitas pelanggar, pelapor, dan kronologi tidak ditampilkan."
			periodic
		>
			<Tiles>
				<StatTile
					tone="warning"
					icon={ShieldAlert}
					label="Laporan aktif"
					value={data ? number.format(data.totalActive) : null}
					loading={loading}
				/>
				<StatTile
					tone="primary"
					icon={FileText}
					label="Jenis terbanyak"
					value={byType[0] ? typeLabel(byType[0].violationType) : null}
					chip={byType[0] ? `${byType[0].count} laporan` : undefined}
					loading={loading}
				/>
				<StatTile
					tone="accent"
					icon={Building2}
					label="Gedung terbanyak"
					value={byBuilding[0]?.buildingName ?? null}
					chip={byBuilding[0] ? `${byBuilding[0].count} laporan` : undefined}
					loading={loading}
				/>
			</Tiles>
			{data ? (
				<>
					<div className="resora-ditmawa-pair">
						<Panel title="Per jenis pelanggaran">
							<DonutChart
								label="Pelanggaran per jenis"
								segments={byType.map((row) => ({
									name: typeLabel(row.violationType),
									value: row.count,
									token: violationTypeChartToken(row.violationType),
								}))}
							/>
						</Panel>
						<Panel title="Per gedung">
							<BarChart
								label="Pelanggaran per gedung"
								horizontal
								integer
								categories={byBuilding.map((row) => row.buildingName)}
								series={[
									{ name: "Laporan", data: byBuilding.map((row) => row.count) },
								]}
							/>
						</Panel>
					</div>
					<Panel title="Rincian per jenis">
						<DataTable
							caption="Pelanggaran per jenis"
							rows={byType}
							rowKey={(row) => row.violationType}
							columns={[
								{
									header: "Jenis",
									cell: (row) => typeLabel(row.violationType),
								},
								{
									header: "Laporan",
									align: "right",
									cell: (row) => number.format(row.count),
								},
								{
									header: "Porsi",
									align: "right",
									cell: (row) => pct(ratio(row.count, data.totalActive)) ?? "—",
								},
							]}
						/>
					</Panel>
				</>
			) : (
				<Panel title="Pelanggaran">
					<SectionNotice section={query.data} loading={loading} />
				</Panel>
			)}
		</DitmawaPage>
	);
}

/* ---------------- Kebersihan ---------------- */

function CleanlinessPage() {
	const query = useQuery({
		...trpc.dashboard.ditmawa.cleanliness.queryOptions(),
		...queryMeta,
	});
	const loading = query.isLoading;
	const data = readyData(query.data);
	const [chosen, setChosen] = useState<string | null>(null);
	const period =
		data?.periods.find((p) => p.id === chosen) ?? data?.periods[0] ?? null;
	// The chart shows scored buildings only; the table below lists every target.
	const scored = period?.buildings.filter((b) => b.averageScore != null) ?? [];
	return (
		<DitmawaPage
			title="Kebersihan kamar"
			description="Hasil inspeksi kebersihan kamar yang sudah final, per gedung (skor 1–5). Label kamar dan penghuni tidak ditampilkan."
			periodic={false}
			scopeNote="Mengikuti periode inspeksi kebersihan, bukan pilihan periode SR."
		>
			{data && data.periods.length > 1 ? (
				<div className="resora-ditmawa-period">
					<span>Periode inspeksi</span>
					<Select
						aria-label="Periode inspeksi"
						className="w-auto min-w-48"
						value={period?.id ?? ""}
						onChange={(event) => setChosen(event.target.value)}
					>
						{data.periods.map((p) => (
							<option key={p.id} value={p.id}>
								{p.name}
							</option>
						))}
					</Select>
				</div>
			) : null}
			<Tiles>
				<StatTile
					tone="primary"
					icon={House}
					label="Kamar target"
					value={period ? number.format(period.targetRooms) : null}
					loading={loading}
				/>
				<StatTile
					tone="accent"
					icon={ClipboardCheck}
					label="Kamar terinspeksi"
					value={period ? number.format(period.inspectedRooms) : null}
					chip={
						period
							? `${pct(ratio(period.inspectedRooms, period.targetRooms)) ?? "0%"} cakupan`
							: undefined
					}
					loading={loading}
				/>
				<StatTile
					tone="success"
					icon={Sparkles}
					label="Skor rata-rata"
					value={
						period?.averageScore != null
							? number.format(period.averageScore)
							: null
					}
					chip={period ? "skala 1–5" : undefined}
					loading={loading}
				/>
			</Tiles>
			{period ? (
				<div className="resora-ditmawa-stack">
					<Panel
						title="Skor per gedung"
						subtitle={`${period.name} · ${scored.length} dari ${period.buildings.length} gedung sudah dinilai`}
					>
						{scored.length > 0 ? (
							<BarChart
								label="Skor kebersihan per gedung"
								horizontal
								max={5}
								categories={scored.map((b) => b.buildingName)}
								series={[
									{
										name: "Skor rata-rata",
										data: scored.map((b) => b.averageScore ?? 0),
									},
								]}
							/>
						) : (
							<p className="resora-ditmawa-notice" role="status">
								<strong>Belum ada gedung yang dinilai</strong>
								<span>Skor muncul setelah inspeksi kamar difinalisasi.</span>
							</p>
						)}
					</Panel>
					<Panel title="Rincian per gedung">
						<DataTable
							caption="Kebersihan per gedung"
							rows={period.buildings}
							rowKey={(b) => b.buildingName}
							columns={[
								{ header: "Gedung", cell: (b) => b.buildingName },
								{
									header: "Target",
									align: "right",
									cell: (b) => number.format(b.targetRooms),
								},
								{
									header: "Terinspeksi",
									align: "right",
									cell: (b) => number.format(b.inspectedRooms),
								},
								{
									header: "Cakupan",
									align: "right",
									cell: (b) =>
										pct(ratio(b.inspectedRooms, b.targetRooms)) ?? "—",
								},
								{
									header: "Skor",
									align: "right",
									cell: (b) =>
										b.averageScore != null
											? number.format(b.averageScore)
											: "Belum dinilai",
								},
							]}
						/>
					</Panel>
				</div>
			) : (
				<Panel title="Inspeksi">
					<SectionNotice section={query.data} loading={loading} />
				</Panel>
			)}
		</DitmawaPage>
	);
}

/* ---------------- Berita acara ---------------- */

function DailyMinutesPage() {
	const { periodId, ready } = useDitmawaPeriod();
	const [paging, setPaging] = useState({ periodId, page: 1 });
	const page = paging.periodId === periodId ? paging.page : 1;
	const query = useQuery({
		...trpc.dashboard.ditmawa.dailyMinutes.queryOptions({
			periodId,
			page,
			pageSize: PAGE_SIZE,
		}),
		...queryMeta,
		enabled: ready,
		placeholderData: (previous) => previous,
	});
	const loading = query.isLoading || !ready;
	const data = readyData(query.data);
	return (
		<DitmawaPage
			title="Berita acara harian"
			description="Ringkasan berita acara yang sudah dikirim pada periode terpilih. Isi lengkap dan nama penulis tidak ditampilkan."
			periodic
		>
			<Panel
				title="Arsip berita acara"
				subtitle={
					data ? `${number.format(data.total)} berita acara.` : undefined
				}
			>
				{data ? (
					<>
						<ul className="resora-ditmawa-list">
							{data.items.map((item) => (
								<li key={item.id}>
									<div className="resora-ditmawa-list-meta">
										<span>
											{dateFormat.format(
												new Date(`${item.activityDate}T00:00:00+07:00`),
											)}
										</span>
										<span>{item.contextLabel}</span>
										<span className="resora-mm-chip">
											{DAILY_LOG_ACTIVITY_LABELS[
												item.activityType as keyof typeof DAILY_LOG_ACTIVITY_LABELS
											] ?? item.activityType}
										</span>
									</div>
									<p>{item.summary}</p>
								</li>
							))}
						</ul>
						<Pager
							page={data.page}
							pageSize={data.pageSize}
							total={data.total}
							busy={query.isFetching}
							onPage={(next) => setPaging({ periodId, page: next })}
						/>
					</>
				) : (
					<SectionNotice section={query.data} loading={loading} />
				)}
			</Panel>
		</DitmawaPage>
	);
}

const PAGES: Record<DitmawaPageKey, () => React.JSX.Element> = {
	organisasi: OrganizationPage,
	kegiatan: ActivitiesPage,
	kehadiran: AttendancePage,
	kinerja: PerformancePage,
	pelanggaran: ViolationsPage,
	kebersihan: CleanlinessPage,
	"berita-acara": DailyMinutesPage,
};

export function DitmawaSectionPage({ page }: { page: DitmawaPageKey }) {
	const Page = PAGES[page];
	return <Page />;
}
