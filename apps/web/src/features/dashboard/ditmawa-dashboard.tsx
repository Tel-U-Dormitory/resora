"use client";

import { DAILY_LOG_ACTIVITY_LABELS } from "@resora/api/modules/daily-log/daily-log.contracts";
import {
	VIOLATION_TYPE_LABELS,
	type ViolationType,
} from "@resora/api/modules/violations/violations.contracts";
import { useQuery } from "@tanstack/react-query";
import {
	CalendarDays,
	ClipboardCheck,
	House,
	ShieldAlert,
	UserCheck,
	Users,
} from "lucide-react";
import { DITMAWA_PAGES } from "@/config/navigation";
import { violationTypeChartToken } from "@/features/violations/public";
import { trpc } from "@/utils/trpc";
import { DashboardHero } from "./dashboard-hero";
import {
	BarChart,
	DonutChart,
	dateFormat,
	dateTimeFormat,
	number,
	Panel,
	PeriodSelect,
	pct,
	readyData,
	SectionNotice,
	StatTile,
	useDitmawaPeriod,
} from "./ditmawa-ui";

// Beranda: a summary that routes the reviewer to each detail page.
export function DitmawaDashboard({ name }: { name: string }) {
	const { periodId, ready } = useDitmawaPeriod();
	const query = useQuery({
		...trpc.dashboard.ditmawa.overview.queryOptions({ periodId }),
		enabled: ready,
		retry: false,
		meta: { errorHandledLocally: true },
	});
	const data = query.data;
	const loading = query.isLoading || !ready;
	const s = data?.sections;
	const org = readyData(s?.organization);
	const activities = readyData(s?.activities);
	const attendance = readyData(s?.attendance);
	const performance = readyData(s?.performance);
	const violations = readyData(s?.violations);
	const cleanliness = readyData(s?.cleanliness);
	const minutes = readyData(s?.dailyMinutes);
	const latestCleanliness = cleanliness?.periods[0];
	const scoredBuildings =
		latestCleanliness?.buildings.filter((b) => b.averageScore != null) ?? [];

	return (
		<section className="resora-page resora-dashboard resora-mm-dashboard grid gap-[1.875rem]">
			<DashboardHero
				name={name}
				badge="Ditmawa · Pengawas Institusi"
				subtitle="Ringkasan kinerja organisasi SR, kegiatan, kedisiplinan MABA, dan kebersihan kamar. Pilih kartu atau menu di samping untuk melihat rinciannya."
				stats={[]}
			>
				<PeriodSelect />
			</DashboardHero>

			{query.isError ? (
				<p role="alert" className="resora-ditmawa-notice">
					<strong>Ringkasan tidak dapat dimuat.</strong>
					<span>Coba muat ulang halaman.</span>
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
					href={DITMAWA_PAGES.organisasi}
				/>
				<StatTile
					tone="accent"
					icon={CalendarDays}
					label="Kegiatan pada periode"
					value={activities ? number.format(activities.total) : null}
					chip={activities ? `${activities.closed} selesai` : undefined}
					loading={loading}
					href={DITMAWA_PAGES.kegiatan}
				/>
				<StatTile
					tone="success"
					icon={UserCheck}
					label="Rasio kehadiran"
					value={pct(attendance?.attendancePercentage)}
					loading={loading}
					href={DITMAWA_PAGES.kehadiran}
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
					href={DITMAWA_PAGES.kinerja}
				/>
				<StatTile
					tone="warning"
					icon={ShieldAlert}
					label="Pelanggaran MABA aktif"
					value={violations ? number.format(violations.totalActive) : null}
					loading={loading}
					href={DITMAWA_PAGES.pelanggaran}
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
					href={DITMAWA_PAGES.kebersihan}
				/>
			</div>

			<div className="resora-mm-row resora-mm-row-charts">
				<Panel
					title="Kehadiran per departemen"
					subtitle="Hadir dan tidak hadir pada kegiatan berpoin."
					href={DITMAWA_PAGES.kehadiran}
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
					href={DITMAWA_PAGES.pelanggaran}
				>
					{violations ? (
						<DonutChart
							label="Pelanggaran per jenis"
							segments={violations.byType.map((row) => ({
								name:
									VIOLATION_TYPE_LABELS[row.violationType as ViolationType] ??
									row.violationType,
								value: row.count,
								token: violationTypeChartToken(row.violationType),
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
					href={DITMAWA_PAGES.kinerja}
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
							? `${latestCleanliness.name} · ${scoredBuildings.length} dari ${latestCleanliness.buildings.length} gedung dinilai (skor 1–5)`
							: "Inspeksi final per periode."
					}
					href={DITMAWA_PAGES.kebersihan}
				>
					{latestCleanliness && scoredBuildings.length > 0 ? (
						<BarChart
							label="Skor kebersihan per gedung"
							horizontal
							max={5}
							categories={scoredBuildings.map((b) => b.buildingName)}
							series={[
								{
									name: "Skor rata-rata",
									data: scoredBuildings.map((b) => b.averageScore ?? 0),
								},
							]}
						/>
					) : latestCleanliness ? (
						<p className="resora-ditmawa-notice" role="status">
							<strong>Belum ada gedung yang dinilai</strong>
							<span>Skor muncul setelah inspeksi kamar difinalisasi.</span>
						</p>
					) : (
						<SectionNotice section={s?.cleanliness} loading={loading} />
					)}
				</Panel>
			</div>

			<div className="resora-mm-row resora-mm-row-charts">
				<Panel
					title="Kegiatan terbaru"
					href={DITMAWA_PAGES.kegiatan}
					actionLabel="Lihat semua"
				>
					{activities ? (
						<ul className="resora-ditmawa-list">
							{activities.items.map((item) => (
								<li key={item.eventId}>
									<p className="font-medium">{item.title}</p>
									<div className="resora-ditmawa-list-meta">
										<span>
											{dateTimeFormat.format(new Date(item.startsAt))}
										</span>
										<span>
											{item.status === "CLOSED"
												? "Selesai"
												: "Berjalan/terjadwal"}
										</span>
									</div>
								</li>
							))}
						</ul>
					) : (
						<SectionNotice section={s?.activities} loading={loading} />
					)}
				</Panel>
				<Panel
					title="Berita acara terbaru"
					href={DITMAWA_PAGES["berita-acara"]}
					actionLabel="Lihat semua"
				>
					{minutes ? (
						<ul className="resora-ditmawa-list">
							{minutes.items.map((item) => (
								<li key={item.id}>
									<div className="resora-ditmawa-list-meta">
										<span>
											{dateFormat.format(
												new Date(`${item.activityDate}T00:00:00+07:00`),
											)}
										</span>
										<span>{item.contextLabel}</span>
										<span>
											{DAILY_LOG_ACTIVITY_LABELS[
												item.activityType as keyof typeof DAILY_LOG_ACTIVITY_LABELS
											] ?? item.activityType}
										</span>
									</div>
									<p>{item.summary}</p>
								</li>
							))}
						</ul>
					) : (
						<SectionNotice section={s?.dailyMinutes} loading={loading} />
					)}
				</Panel>
			</div>

			<Panel
				title="Segera hadir"
				subtitle="Fitur berikut belum tersedia dan tidak menampilkan data contoh."
			>
				<ul className="resora-ditmawa-upcoming">
					{(
						[
							["Timeline kegiatan (Google Calendar)", s?.timeline],
							["Isu sosial MABA", s?.socialIssues],
							["Evaluasi eksternal", s?.externalEvaluation],
						] as const
					).map(([title, section]) => (
						<li key={title}>
							<strong>{title}</strong>
							{section && "message" in section ? (
								<span>{section.message}</span>
							) : null}
						</li>
					))}
				</ul>
			</Panel>
		</section>
	);
}
