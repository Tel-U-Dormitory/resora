"use client";

import { DAILY_LOG_ACTIVITY_LABELS } from "@resora/api/modules/daily-log/daily-log.contracts";
import {
	VIOLATION_TYPE_LABELS,
	type ViolationType,
} from "@resora/api/modules/violations/violations.contracts";
import { Card, CardContent } from "@resora/ui/components/card";
import { useQuery } from "@tanstack/react-query";
import {
	BookOpenCheck,
	CalendarClock,
	CalendarDays,
	ClipboardCheck,
	House,
	type LucideIcon,
	MessageSquareWarning,
	ShieldAlert,
	UserCheck,
	Users,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { trpc } from "@/utils/trpc";
import { ApexChart, baseOptions, useChartTokens } from "./apex-chart";
import { DashboardHero } from "./dashboard-hero";

const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const dateFormat = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeZone: "Asia/Jakarta",
});
const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
	dateStyle: "medium",
	timeStyle: "short",
	timeZone: "Asia/Jakarta",
});

type Tone = "primary" | "accent" | "success" | "warning";

function readyData<T extends { state: string }>(
	section: T | undefined,
): (T extends { state: "ready"; data: infer D } ? D : never) | null {
	return section?.state === "ready"
		? ((section as { data?: unknown }).data as never)
		: null;
}

// Non-ready sections explain themselves; they never render as zero or sample data.
function SectionNotice({
	section,
	loading,
}: {
	section: { state: string; message?: string } | undefined;
	loading: boolean;
}) {
	if (loading || !section) return <Skeleton className="h-24 w-full" />;
	const label: Record<string, string> = {
		empty: "Belum ada data",
		unavailable: "Tidak tersedia",
		coming_soon: "Segera hadir",
		error: "Gagal memuat",
	};
	return (
		<div
			className="resora-mm-card-subtitle"
			role={section.state === "error" ? "alert" : "status"}
		>
			<strong>{label[section.state] ?? section.state}</strong>
			{section.message ? ` — ${section.message}` : null}
		</div>
	);
}

function Panel({
	title,
	subtitle,
	children,
}: {
	title: string;
	subtitle?: string;
	children: ReactNode;
}) {
	return (
		<Card className="resora-mm-card">
			<CardContent className="resora-mm-card-body">
				<div className="resora-mm-card-head">
					<div>
						<h2 className="resora-mm-card-title">{title}</h2>
						{subtitle ? (
							<p className="resora-mm-card-subtitle">{subtitle}</p>
						) : null}
					</div>
				</div>
				{children}
			</CardContent>
		</Card>
	);
}

function StatTile({
	tone,
	icon: Icon,
	label,
	value,
	chip,
	loading,
}: {
	tone: Tone;
	icon: LucideIcon;
	label: string;
	value: string | null;
	chip?: string;
	loading: boolean;
}) {
	return (
		<div className="resora-mm-tile" data-tone={tone}>
			<span className="resora-mm-tile-icon" aria-hidden="true">
				<Icon size={22} strokeWidth={1.75} />
			</span>
			<span className="resora-mm-tile-value">
				{loading ? (
					<Skeleton className="h-6 w-14" />
				) : (
					<span>{value ?? "—"}</span>
				)}
				{!loading && chip ? (
					<span className="resora-mm-tile-chip">{chip}</span>
				) : null}
			</span>
			<span className="resora-mm-tile-label">{label}</span>
		</div>
	);
}

function BarChart({
	label,
	categories,
	series,
	horizontal = false,
}: {
	label: string;
	categories: string[];
	series: { name: string; data: number[] }[];
	horizontal?: boolean;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="bar"
			height={Math.max(260, horizontal ? categories.length * 44 : 280)}
			label={`${label}: ${categories
				.map(
					(c, i) =>
						`${c} ${series.map((s) => number.format(s.data[i] ?? 0)).join("/")}`,
				)
				.join(", ")}`}
			series={series}
			options={{
				...base,
				colors: [tokens["--chart-1"], tokens["--chart-2"]],
				legend: { ...base.legend, show: series.length > 1, position: "top" },
				plotOptions: {
					bar: {
						horizontal,
						columnWidth: "36%",
						borderRadius: 6,
						borderRadiusApplication: "end",
					},
				},
				xaxis: {
					categories,
					axisBorder: { show: false },
					axisTicks: { show: false },
					// Horizontal bars: categories are on y, so format the value axis instead.
					...(horizontal
						? { labels: { formatter: (v: string) => number.format(Number(v)) } }
						: {}),
				},
				yaxis: horizontal
					? {}
					: { labels: { formatter: (v) => number.format(v) } },
			}}
		/>
	);
}

function DonutChart({
	label,
	segments,
}: {
	label: string;
	segments: { name: string; value: number }[];
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	const palette = [
		tokens["--chart-1"],
		tokens["--chart-2"],
		tokens["--chart-3"],
		tokens["--chart-4"],
		tokens["--chart-5"],
	];
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="donut"
			height={280}
			label={`${label}: ${segments.map((s) => `${s.name} ${s.value}`).join(", ")}`}
			series={segments.map((s) => s.value)}
			options={{
				...base,
				labels: segments.map((s) => s.name),
				colors: segments.map((_, i) => palette[i % palette.length] ?? "#888"),
				legend: { ...base.legend, show: true, position: "bottom" },
				stroke: { width: 3, colors: [tokens["--surface"]] },
				plotOptions: { pie: { donut: { size: "72%" } } },
			}}
		/>
	);
}

function pct(value: number | null | undefined) {
	return value == null ? null : `${number.format(value)}%`;
}

export function DitmawaDashboard({ name }: { name: string }) {
	const [periodId, setPeriodId] = useState<string | undefined>(undefined);
	const query = useQuery({
		...trpc.dashboard.ditmawa.overview.queryOptions({ periodId }),
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const data = query.data;
	const loading = query.isLoading;
	const s = data?.sections;
	const org = readyData(s?.organization);
	const activities = readyData(s?.activities);
	const attendance = readyData(s?.attendance);
	const performance = readyData(s?.performance);
	const violations = readyData(s?.violations);
	const cleanliness = readyData(s?.cleanliness);
	const minutes = readyData(s?.dailyMinutes);
	const latestCleanliness = cleanliness?.periods[0];

	return (
		<section className="resora-page resora-dashboard resora-mm-dashboard grid gap-[1.875rem]">
			<DashboardHero
				name={name}
				badge="Ditmawa · Pengawas Institusi"
				subtitle="Ringkasan agregat kinerja organisasi SR, kegiatan, kedisiplinan MABA, dan kebersihan kamar. Hanya baca."
				stats={[]}
			>
				{data && data.availablePeriods.length > 0 ? (
					<label className="resora-mm-card-subtitle">
						Periode{" "}
						<select
							className="focus-ring"
							value={data.period?.id ?? ""}
							onChange={(event) => setPeriodId(event.target.value || undefined)}
						>
							{data.availablePeriods.map((period) => (
								<option key={period.id} value={period.id}>
									{period.name}
								</option>
							))}
						</select>
					</label>
				) : null}
			</DashboardHero>

			{query.isError ? (
				<p role="alert" className="resora-mm-card-subtitle">
					Dashboard tidak dapat dimuat. Coba muat ulang halaman.
				</p>
			) : null}

			<div className="resora-mm-tiles">
				<StatTile
					tone="primary"
					icon={Users}
					label="SR aktif"
					value={org ? number.format(org.totalActiveSr) : null}
					chip={org ? `${org.departments.length} departemen` : undefined}
					loading={loading}
				/>
				<StatTile
					tone="accent"
					icon={CalendarDays}
					label="Kegiatan pada periode"
					value={activities ? number.format(activities.total) : null}
					chip={activities ? `${activities.closed} selesai` : undefined}
					loading={loading}
				/>
				<StatTile
					tone="success"
					icon={UserCheck}
					label="Kehadiran (rasio hitungan)"
					value={pct(attendance?.attendancePercentage)}
					loading={loading}
				/>
				<StatTile
					tone="warning"
					icon={ShieldAlert}
					label="Pelanggaran MABA aktif"
					value={violations ? number.format(violations.totalActive) : null}
					loading={loading}
				/>
				<StatTile
					tone="success"
					icon={ClipboardCheck}
					label="Rata-rata nilai final SR"
					value={
						performance?.averageScore != null
							? number.format(performance.averageScore)
							: null
					}
					chip={
						performance ? `${performance.assessedCount} dinilai` : undefined
					}
					loading={loading}
				/>
				<StatTile
					tone="primary"
					icon={House}
					label="Skor kebersihan terbaru"
					value={
						latestCleanliness?.averageScore != null
							? number.format(latestCleanliness.averageScore)
							: null
					}
					chip={latestCleanliness ? "skala 1–5" : undefined}
					loading={loading}
				/>
			</div>

			<div className="resora-mm-row resora-mm-row-charts">
				<Panel
					title="Kehadiran per departemen"
					subtitle="Jumlah kehadiran dan ketidakhadiran pada kegiatan berpoin."
				>
					{attendance ? (
						<BarChart
							label="Kehadiran per departemen"
							categories={attendance.byDepartment.map((d) => d.code)}
							series={[
								{
									name: "Hadir",
									data: attendance.byDepartment.map((d) => d.attended),
								},
								{
									name: "Tidak hadir",
									data: attendance.byDepartment.map((d) => d.absent),
								},
							]}
						/>
					) : (
						<SectionNotice section={s?.attendance} loading={loading} />
					)}
				</Panel>
				<Panel
					title="Pelanggaran MABA per jenis"
					subtitle="Laporan aktif pada periode."
				>
					{violations ? (
						<DonutChart
							label="Pelanggaran per jenis"
							segments={violations.byType.map((row) => ({
								name:
									VIOLATION_TYPE_LABELS[row.violationType as ViolationType] ??
									row.violationType,
								value: row.count,
							}))}
						/>
					) : (
						<SectionNotice section={s?.violations} loading={loading} />
					)}
				</Panel>
			</div>

			<div className="resora-mm-row resora-mm-row-charts">
				<Panel
					title="Nilai kinerja final per departemen"
					subtitle={
						performance
							? `Periode evaluasi ${performance.periodName}`
							: "Hanya hasil yang sudah difinalisasi."
					}
				>
					{performance ? (
						<BarChart
							label="Rata-rata nilai per departemen"
							categories={performance.byDepartment.map((d) => d.departmentCode)}
							series={[
								{
									name: "Rata-rata nilai",
									data: performance.byDepartment.map((d) => d.averageScore),
								},
							]}
						/>
					) : (
						<SectionNotice section={s?.performance} loading={loading} />
					)}
				</Panel>
				<Panel
					title="Kebersihan kamar per gedung"
					subtitle={
						latestCleanliness
							? `Periode inspeksi ${latestCleanliness.name} (skor 1–5)`
							: "Inspeksi final per periode."
					}
				>
					{latestCleanliness ? (
						<BarChart
							label="Skor kebersihan per gedung"
							horizontal
							categories={latestCleanliness.buildings.map(
								(b) => b.buildingName,
							)}
							series={[
								{
									name: "Skor rata-rata",
									data: latestCleanliness.buildings.map(
										(b) => b.averageScore ?? 0,
									),
								},
							]}
						/>
					) : (
						<SectionNotice section={s?.cleanliness} loading={loading} />
					)}
				</Panel>
			</div>

			<div className="resora-mm-row resora-mm-row-lists">
				<Panel
					title="Departemen"
					subtitle="Jumlah SR aktif; nama anggota tidak ditampilkan."
				>
					{org ? (
						<ul className="resora-mm-legend" aria-label="Departemen">
							{org.departments.map((d) => (
								<li key={d.code}>
									<span data-token="chart-1" aria-hidden="true" />
									{d.name}: <strong>{d.activeMembers}</strong>
								</li>
							))}
						</ul>
					) : (
						<SectionNotice section={s?.organization} loading={loading} />
					)}
				</Panel>
				<Panel
					title="Kegiatan SR"
					subtitle="Kegiatan terbaru pada periode terpilih."
				>
					{activities ? (
						<ul className="grid gap-3">
							{activities.items.map((item) => (
								<li key={item.eventId}>
									<strong>{item.title}</strong>
									<div className="resora-mm-card-subtitle">
										{dateTimeFormat.format(new Date(item.startsAt))} ·{" "}
										{item.status === "CLOSED"
											? "Selesai"
											: "Berjalan/terjadwal"}
										{item.organizerName ? ` · ${item.organizerName}` : ""}
									</div>
								</li>
							))}
						</ul>
					) : (
						<SectionNotice section={s?.activities} loading={loading} />
					)}
				</Panel>
				<Panel
					title="Berita acara harian"
					subtitle="Arsip yang sudah dikirim (ringkasan)."
				>
					{minutes ? (
						<ul className="grid gap-3">
							{minutes.items.map((item) => (
								<li key={item.id}>
									<strong>
										{dateFormat.format(
											new Date(`${item.activityDate}T00:00:00+07:00`),
										)}{" "}
										· {item.contextLabel}
									</strong>
									<div className="resora-mm-card-subtitle">
										{DAILY_LOG_ACTIVITY_LABELS[
											item.activityType as keyof typeof DAILY_LOG_ACTIVITY_LABELS
										] ?? item.activityType}
										{" — "}
										{item.summary}
									</div>
								</li>
							))}
						</ul>
					) : (
						<SectionNotice section={s?.dailyMinutes} loading={loading} />
					)}
				</Panel>
			</div>

			<div className="resora-mm-row resora-mm-row-lists">
				{(
					[
						["Isu sosial MABA", MessageSquareWarning, s?.socialIssues],
						["Timeline kegiatan (Google Calendar)", CalendarClock, s?.timeline],
						["Evaluasi eksternal", BookOpenCheck, s?.externalEvaluation],
					] as const
				).map(([title, , section]) => (
					<Panel key={title} title={title}>
						<SectionNotice section={section} loading={loading} />
					</Panel>
				))}
			</div>
		</section>
	);
}
