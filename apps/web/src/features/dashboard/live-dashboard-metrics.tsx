"use client";

import { Card, CardContent } from "@resora/ui/components/card";
import { useQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import {
	Award,
	ChartNoAxesColumn,
	ClipboardCheck,
	Download,
	Hourglass,
	type LucideIcon,
	Scale,
	ShieldAlert,
	UserCheck,
	Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { IconAction } from "@/components/ui/icon-action";
import { Skeleton } from "@/components/ui/skeleton";
import { triggerCsvDownload } from "@/features/penilaian/public";
import { trpc, trpcClient } from "@/utils/trpc";
import {
	ApexChart,
	baseOptions,
	type ChartTokens,
	useChartTokens,
} from "./apex-chart";
import type { DashboardMetric } from "./dashboard.contracts";
import { DashboardHero, type DashboardHeroStat } from "./dashboard-hero";
import { DashboardMetrics } from "./dashboard-metrics";
import { DashboardModeTabs } from "./dashboard-mode-tabs";
import { useDashboardPreview } from "./dashboard-preview-context";

const scoreNumberFormat = new Intl.NumberFormat("id-ID", {
	maximumFractionDigits: 2,
});

function currentJakartaMonthRange() {
	const parts = new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Jakarta",
		year: "numeric",
		month: "2-digit",
	}).formatToParts(new Date());
	const values = Object.fromEntries(
		parts.map(({ type, value }) => [type, value]),
	);
	const year = Number(values.year);
	const month = Number(values.month);
	const ym = `${values.year}-${values.month}`;
	const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
	const label = new Intl.DateTimeFormat("id-ID", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(Date.UTC(year, month - 1, 1)));
	return {
		dateFrom: `${ym}-01`,
		dateTo: `${ym}-${String(lastDay).padStart(2, "0")}`,
		label,
	};
}

export function LiveDashboardMetrics({
	hero,
	showCleanliness = true,
	canAccessPenilaian = false,
	canReadPenilaian = true,
	canReadViolations = false,
}: {
	hero: { name: string; subtitle: string; badge: string };
	showCleanliness?: boolean;
	canAccessPenilaian?: boolean;
	canReadPenilaian?: boolean;
	canReadViolations?: boolean;
}) {
	const { fixture, previewMode } = useDashboardPreview();
	const [personalCsvDownloading, setPersonalCsvDownloading] = useState(false);
	const [personalCsvError, setPersonalCsvError] = useState<string | null>(null);
	const [violationRange, setViolationRange] = useState({
		dateFrom: "",
		dateTo: "",
		label: "Bulan ini",
	});

	useEffect(() => {
		setViolationRange(currentJakartaMonthRange());
	}, []);

	const liveAssessment = useQuery({
		...trpc.penilaian.dashboardSummary.queryOptions({ mode: previewMode }),
		enabled: fixture === null && canReadPenilaian,
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const liveViolations = useQuery({
		...trpc.violations.statistics.queryOptions({
			dateFrom: violationRange.dateFrom,
			dateTo: violationRange.dateTo,
		}),
		enabled:
			fixture === null &&
			canReadViolations &&
			Boolean(violationRange.dateFrom && violationRange.dateTo),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const liveCommittee = useQuery({
		...trpc.committee.ownMemberships.queryOptions(),
		enabled: fixture === null && previewMode === "personal",
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const liveAttendance = useQuery({
		...trpc.attendance.ownDashboardSummary.queryOptions(),
		enabled: fixture === null && previewMode === "personal",
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const personalSummaryReady =
		liveAssessment.data?.mode === "personal" &&
		liveAssessment.data.state === "ready" &&
		liveAssessment.data.finalScore !== null
			? liveAssessment.data
			: null;

	const handleDownloadPersonalAssessmentCsv = personalSummaryReady
		? async () => {
				try {
					setPersonalCsvError(null);
					setPersonalCsvDownloading(true);
					const result = await trpcClient.penilaian.exportRecapCsv.query({
						evaluationPeriodId: personalSummaryReady.periodId,
						aggregateOnly: false,
					});
					triggerCsvDownload(result.filename, result.content);
				} catch (error) {
					setPersonalCsvError(
						error instanceof Error
							? error.message
							: "Rekap pribadi belum dapat diunduh saat ini.",
					);
				} finally {
					setPersonalCsvDownloading(false);
				}
			}
		: null;

	const liveAssessmentMetric: DashboardMetric = (() => {
		const scope = previewMode === "management" ? "organization" : "individual";
		if (liveAssessment.isPending) {
			return {
				id: "assessment",
				title: "Penilaian",
				period: {
					label: "Memuat periode…",
					startsAt: null,
					endsAt: null,
				},
				scope,
				state: { kind: "loading", message: "Memuat penilaian…" },
				export: null,
			};
		}
		if (liveAssessment.error) {
			const isForbidden =
				liveAssessment.error instanceof TRPCClientError &&
				liveAssessment.error.data?.code === "FORBIDDEN";
			return {
				id: "assessment",
				title: "Penilaian",
				period: {
					label: "Periode evaluasi",
					startsAt: null,
					endsAt: null,
				},
				scope,
				state: isForbidden
					? {
							kind: "forbidden",
							message: "Kamu belum memiliki izin melihat ringkasan penilaian.",
						}
					: {
							kind: "error",
							message: "Data penilaian belum dapat dimuat.",
						},
				export: null,
			};
		}
		const summary = liveAssessment.data;
		if (!summary) {
			return {
				id: "assessment",
				title: "Penilaian",
				period: {
					label: "Periode evaluasi belum tersedia",
					startsAt: null,
					endsAt: null,
				},
				scope,
				state: { kind: "unavailable", message: "Data belum tersedia." },
				export: null,
			};
		}
		const period = {
			label: summary.periodName ?? "Periode evaluasi belum tersedia",
			startsAt: null,
			endsAt: null,
		};
		if (summary.state === "missing_period") {
			return {
				id: "assessment",
				title: "Penilaian",
				period,
				scope,
				state: { kind: "missing_period", message: summary.message },
				export: null,
			};
		}
		if (summary.state === "unavailable") {
			return {
				id: "assessment",
				title: "Penilaian",
				period,
				scope,
				state: { kind: "unavailable", message: summary.message },
				export: null,
			};
		}
		if (summary.state === "not_assessed") {
			return {
				id: "assessment",
				title: "Penilaian",
				period,
				scope,
				state: { kind: "not_assessed", message: summary.message },
				export: null,
			};
		}
		if (summary.state === "ready") {
			if (summary.finalScore === null) {
				return {
					id: "assessment",
					title: "Penilaian",
					period,
					scope: "individual",
					state: {
						kind: "not_assessed",
						message: "Data penilaian pribadi belum tersedia pada periode ini.",
					},
					export: null,
				};
			}
			const componentValues: Array<{
				label: string;
				value: number;
				unit: string | null;
			}> = [
				{
					label: "Nilai Akhir",
					value: summary.finalScore,
					unit: null,
				},
				{
					label: "Kelengkapan evaluasi",
					value: summary.completionPercentage,
					unit: "%",
				},
				...(summary.components.annualWeighted !== null
					? [
							{
								label: "Event Tahunan",
								value: summary.components.annualWeighted,
								unit: null,
							},
						]
					: []),
				...(summary.components.monthlyWeighted !== null
					? [
							{
								label: "Event Bulanan",
								value: summary.components.monthlyWeighted,
								unit: null,
							},
						]
					: []),
				...(summary.components.weeklyWeighted !== null
					? [
							{
								label: "Event Mingguan",
								value: summary.components.weeklyWeighted,
								unit: null,
							},
						]
					: []),
				...(summary.components.departmentWeighted !== null
					? [
							{
								label: "Penilaian Departemen",
								value: summary.components.departmentWeighted,
								unit: null,
							},
						]
					: []),
				...(summary.components.gformWeighted !== null
					? [
							{
								label: "Evaluasi GForm",
								value: summary.components.gformWeighted,
								unit: null,
							},
						]
					: []),
				...(summary.components.externalScoreAverage !== null
					? [
							{
								label: "Kegiatan Eksternal",
								value: summary.components.externalScoreAverage,
								unit: "/50",
							},
						]
					: []),
				{
					label: "Poin Kehadiran",
					value: summary.attendancePointsTotal,
					unit: "poin",
				},
				{
					label: "Penyesuaian Poin (+/-)",
					value: summary.netAdjustmentPoints,
					unit: "poin",
				},
			];
			return {
				id: "assessment",
				title: "Penilaian",
				period,
				scope: "individual",
				state: {
					kind: "ready_summary",
					values: componentValues,
					note:
						summary.thresholdStatus === "MEMENUHI_STANDAR"
							? "Memenuhi standar kinerja"
							: summary.thresholdStatus === "PERLU_PENINGKATAN"
								? "Perlu peningkatan"
								: "Nilai berbobot final",
				},
				export: null,
			};
		}
		return {
			id: "assessment",
			title: "Penilaian",
			period,
			scope: "organization",
			state: {
				kind: "ready_summary",
				values: [
					...(summary.averageScore !== null
						? [
								{
									label: "Rata-rata nilai SR",
									value: summary.averageScore,
									unit: null,
								},
							]
						: []),
					{
						label: "Kelengkapan",
						value: summary.completionPercentage,
						unit: "%",
					},
					{
						label: "Sudah dinilai",
						value: summary.assessedCount,
						unit: "SR",
					},
					{
						label: "Belum dinilai",
						value: summary.unassessedCount,
						unit: "SR",
					},
				],
				note: summary.isFinalized ? "Periode final" : "Berjalan (pra-final)",
			},
			export: null,
		};
	})();

	const liveAttendanceMetric: DashboardMetric | undefined = (() => {
		if (previewMode !== "personal" || fixture !== null) return undefined;
		if (liveAttendance.isPending) {
			return {
				id: "attendance",
				title: "Kehadiran",
				period: {
					label: "Memuat periode…",
					startsAt: null,
					endsAt: null,
				},
				scope: "individual",
				state: { kind: "loading", message: "Memuat kehadiran pribadi…" },
				export: null,
			};
		}
		if (liveAttendance.error) {
			return {
				id: "attendance",
				title: "Kehadiran",
				period: {
					label: "Periode menjabat",
					startsAt: null,
					endsAt: null,
				},
				scope: "individual",
				state: {
					kind: "error",
					message: "Ringkasan kehadiran pribadi belum dapat dimuat.",
				},
				export: null,
			};
		}
		const att = liveAttendance.data;
		if (!att) return undefined;
		const period = {
			label: att.periodName ?? "Periode menjabat belum tersedia",
			startsAt: att.state === "ready" ? att.startsOn : null,
			endsAt: att.state === "ready" ? att.endsOn : null,
		};
		if (att.state !== "ready") {
			return {
				id: "attendance",
				title: "Kehadiran",
				period,
				scope: "individual",
				state: { kind: att.state, message: att.message },
				export: null,
			};
		}
		return {
			id: "attendance",
			title: "Kehadiran",
			period,
			scope: "individual",
			state: {
				kind: "ready_summary",
				values: [
					{
						label: "Total kegiatan relevan",
						value: att.eventCount,
						unit: null,
					},
					{
						label: "Hadir",
						value: att.attendedCount,
						unit: null,
					},
					{
						label: "Tidak hadir",
						value: att.absentCount,
						unit: null,
					},
					{
						label: "Total poin kehadiran",
						value: att.totalPoints,
						unit: "poin",
					},
				],
				note: `${att.attendedCount} dari ${att.eventCount} kegiatan`,
			},
			export: null,
		};
	})();

	const liveViolationsMetric: DashboardMetric | undefined = (() => {
		if (!canReadViolations || fixture !== null) return undefined;
		const period = {
			label: violationRange.label,
			startsAt: violationRange.dateFrom || null,
			endsAt: violationRange.dateTo || null,
		};
		if (liveViolations.isPending || !violationRange.dateFrom) {
			return {
				id: "violations",
				title: "Pelanggaran",
				period,
				scope: "organization",
				state: { kind: "loading", message: "Memuat ringkasan pelanggaran…" },
				export: null,
			};
		}
		if (liveViolations.error) {
			const isForbidden =
				liveViolations.error instanceof TRPCClientError &&
				liveViolations.error.data?.code === "FORBIDDEN";
			return {
				id: "violations",
				title: "Pelanggaran",
				period,
				scope: "organization",
				state: isForbidden
					? {
							kind: "forbidden",
							message: "Akun ini belum memiliki akses ringkasan pelanggaran.",
						}
					: {
							kind: "error",
							message: "Ringkasan pelanggaran belum dapat dimuat.",
						},
				export: null,
			};
		}
		const data = liveViolations.data;
		if (!data) return undefined;
		const affectedBuildings = data.byBuilding.filter((b) => b.count > 0).length;
		const topBuilding = data.byBuilding[0] ?? null;
		return {
			id: "violations",
			title: "Pelanggaran",
			period,
			scope: "organization",
			state: {
				kind: "ready_summary",
				values: [
					{
						label: "Laporan aktif bulan ini",
						value: data.totalActive,
						unit: "kasus",
					},
					{
						label: "Gedung terdampak",
						value: affectedBuildings,
						unit: "gedung",
					},
					...(topBuilding
						? [
								{
									label: `Terbanyak (${topBuilding.buildingName})`,
									value: topBuilding.count,
									unit: "kasus",
								},
							]
						: []),
				],
				note: topBuilding
					? `${topBuilding.buildingName} terbanyak (${topBuilding.count} kasus)`
					: "Belum ada laporan pelanggaran aktif bulan ini",
			},
			export: null,
		};
	})();

	const attendanceReady =
		liveAttendance.data?.state === "ready" ? liveAttendance.data : null;
	const managementSummary =
		previewMode === "management" &&
		liveAssessment.data?.mode === "management" &&
		liveAssessment.data.state === "ready_summary"
			? liveAssessment.data
			: null;
	const showLive = fixture === null;
	const attendancePct =
		attendanceReady && attendanceReady.eventCount > 0
			? Math.round(
					(attendanceReady.attendedCount / attendanceReady.eventCount) * 100,
				)
			: null;
	const openDetail = (id: DashboardMetric["id"]) =>
		window.dispatchEvent(
			new CustomEvent("resora:metric-detail-open", { detail: id }),
		);

	const heroStats: DashboardHeroStat[] =
		previewMode === "management"
			? managementSummary
				? [
						{
							label: "SR dinilai",
							value: String(managementSummary.assessedCount),
						},
						{
							label: "Kelengkapan",
							value: `${scoreNumberFormat.format(managementSummary.completionPercentage)}%`,
						},
					]
				: []
			: [
					...(attendanceReady
						? [
								{
									label: "Poin kehadiran",
									value: scoreNumberFormat.format(attendanceReady.totalPoints),
								},
							]
						: []),
					...(attendancePct !== null
						? [{ label: "Kehadiran", value: `${attendancePct}%` }]
						: []),
				];

	const thresholdLabel =
		personalSummaryReady?.thresholdStatus === "MEMENUHI_STANDAR"
			? "Memenuhi standar"
			: personalSummaryReady?.thresholdStatus === "PERLU_PENINGKATAN"
				? "Perlu peningkatan"
				: "Periode final";
	const topViolationBuilding = liveViolations.data?.byBuilding[0] ?? null;
	const violationsTile: StatTileProps | null = canReadViolations
		? {
				tone: "warning",
				icon: ShieldAlert,
				label: "Pelanggaran bulan ini",
				value:
					liveViolations.data != null
						? String(liveViolations.data.totalActive)
						: null,
				chip: topViolationBuilding
					? topViolationBuilding.buildingName
					: liveViolations.data != null
						? "Aktif"
						: null,
				loading: liveViolations.isPending || !violationRange.dateFrom,
				onSelect: () => openDetail("violations"),
			}
		: null;

	const tiles: StatTileProps[] =
		previewMode === "management"
			? [
					{
						tone: "primary",
						icon: ClipboardCheck,
						label: "Rata-rata nilai SR",
						value:
							managementSummary?.averageScore != null
								? scoreNumberFormat.format(managementSummary.averageScore)
								: null,
						chip: managementSummary
							? managementSummary.isFinalized
								? "Final"
								: "Pra-final"
							: null,
						loading: liveAssessment.isPending,
						onSelect: () => openDetail("assessment"),
					},
					{
						tone: "accent",
						icon: UserCheck,
						label: "SR sudah dinilai",
						value: managementSummary
							? String(managementSummary.assessedCount)
							: null,
						chip: managementSummary
							? `${scoreNumberFormat.format(managementSummary.completionPercentage)}%`
							: null,
						loading: liveAssessment.isPending,
					},
					{
						tone: "success",
						icon: Hourglass,
						label: "SR belum dinilai",
						value: managementSummary
							? String(managementSummary.unassessedCount)
							: null,
						chip: null,
						loading: liveAssessment.isPending,
					},
					...(violationsTile ? [violationsTile] : []),
				]
			: [
					...(canReadPenilaian
						? [
								{
									tone: "primary" as const,
									icon: ClipboardCheck,
									label: "Nilai akhir",
									value:
										personalSummaryReady?.finalScore != null
											? scoreNumberFormat.format(
													personalSummaryReady.finalScore,
												)
											: null,
									chip: personalSummaryReady ? thresholdLabel : null,
									loading: liveAssessment.isPending,
									onSelect: () => openDetail("assessment"),
								},
							]
						: []),
					{
						tone: "accent",
						icon: UserCheck,
						label: "Kegiatan dihadiri",
						value: attendanceReady
							? `${attendanceReady.attendedCount}/${attendanceReady.eventCount}`
							: null,
						chip: attendancePct !== null ? `${attendancePct}%` : null,
						loading: liveAttendance.isPending,
						onSelect: attendanceReady
							? () => openDetail("attendance")
							: undefined,
					},
					{
						tone: "success",
						icon: Users,
						label: "Kepanitiaan aktif",
						value:
							liveCommittee.data != null
								? String(liveCommittee.data.totalCommittees)
								: null,
						chip: null,
						loading: liveCommittee.isPending,
					},
					...(violationsTile ? [violationsTile] : []),
				];

	const components = personalSummaryReady
		? [
				["Tahunan", personalSummaryReady.components.annualWeighted],
				["Bulanan", personalSummaryReady.components.monthlyWeighted],
				["Mingguan", personalSummaryReady.components.weeklyWeighted],
				["Departemen", personalSummaryReady.components.departmentWeighted],
				["GForm", personalSummaryReady.components.gformWeighted],
			].filter((item): item is [string, number] => item[1] !== null)
		: [];

	return (
		<div className="resora-dashboard-kpis-group">
			<DashboardModeTabs />
			<div className="resora-mm-row resora-mm-row-top">
				<DashboardHero
					name={hero.name}
					subtitle={hero.subtitle}
					badge={hero.badge}
					stats={heroStats}
				/>
				{showLive && (
					<div className="resora-mm-tiles" data-count={tiles.length}>
						{tiles.map((tile) => (
							<StatTile key={tile.label} {...tile} />
						))}
					</div>
				)}
			</div>

			<DashboardMetrics
				tilesHidden={showLive}
				showCleanliness={showCleanliness}
				canAccessPenilaian={canAccessPenilaian}
				liveAssessmentMetric={
					canReadPenilaian ? liveAssessmentMetric : undefined
				}
				liveAttendanceMetric={liveAttendanceMetric}
				liveViolationsMetric={liveViolationsMetric}
				onDownloadPersonalAssessmentCsv={handleDownloadPersonalAssessmentCsv}
				personalCsvDownloading={personalCsvDownloading}
				personalCsvError={personalCsvError}
			/>

			{showLive && previewMode === "personal" && (
				<div className="resora-mm-row resora-mm-row-charts">
					{canReadPenilaian && (
						<Card className="resora-mm-card">
							<CardContent className="resora-mm-card-body">
								<div className="resora-mm-card-head">
									<div className="min-w-0">
										<h2 className="resora-mm-card-title">
											Statistik Penilaian
										</h2>
										<p className="resora-mm-card-subtitle">
											{liveAssessment.data?.periodName ??
												"Komponen nilai berbobot periode final"}
										</p>
									</div>
									{handleDownloadPersonalAssessmentCsv && (
										<IconAction
											icon={Download}
											size="sm"
											label="Unduh Rekap Penilaian Pribadi (CSV)"
											tooltip={
												personalCsvDownloading
													? "Mengunduh…"
													: "Unduh Rekap (CSV)"
											}
											loading={personalCsvDownloading}
											disabled={personalCsvDownloading}
											onClick={() => void handleDownloadPersonalAssessmentCsv()}
										/>
									)}
								</div>
								{personalCsvError && (
									<p role="alert" className="text-danger text-xs">
										{personalCsvError}
									</p>
								)}
								{personalSummaryReady &&
								personalSummaryReady.finalScore !== null &&
								components.length > 0 ? (
									<>
										<ComponentBarChart components={components} />
										<div className="resora-mm-footer-stats">
											<FooterStat
												tone="primary"
												icon={ClipboardCheck}
												value={scoreNumberFormat.format(
													personalSummaryReady.finalScore,
												)}
												chip={thresholdLabel}
												label="Nilai akhir berbobot"
											/>
											{personalSummaryReady.components.externalScoreAverage !==
												null && (
												<FooterStat
													tone="accent"
													icon={Award}
													value={`${scoreNumberFormat.format(personalSummaryReady.components.externalScoreAverage)}/50`}
													label="Kegiatan eksternal"
												/>
											)}
											<FooterStat
												tone="success"
												icon={Scale}
												value={`${personalSummaryReady.netAdjustmentPoints > 0 ? "+" : ""}${scoreNumberFormat.format(personalSummaryReady.netAdjustmentPoints)}`}
												label="Penyesuaian poin"
											/>
											<button
												type="button"
												className="resora-mm-button"
												onClick={() => openDetail("assessment")}
											>
												Lihat detail
											</button>
										</div>
									</>
								) : (
									<ChartEmpty
										message={
											liveAssessment.isPending
												? "Memuat statistik penilaian pribadi…"
												: liveAssessment.data &&
														"message" in liveAssessment.data
													? liveAssessment.data.message
													: "Nilai final pribadi tersedia setelah periode difinalisasi."
										}
									/>
								)}
							</CardContent>
						</Card>
					)}

					<Card className="resora-mm-card">
						<CardContent className="resora-mm-card-body">
							<div className="resora-mm-card-head">
								<div className="min-w-0">
									<h2 className="resora-mm-card-title">Kehadiran</h2>
									<p className="resora-mm-card-subtitle">
										{liveAttendance.data?.periodName ?? "Periode menjabat"}
									</p>
								</div>
							</div>
							{attendanceReady ? (
								<>
									<SemiDonut
										label="Kegiatan"
										total={attendanceReady.eventCount}
										segments={[
											{
												name: "Hadir",
												value: attendanceReady.attendedCount,
												token: "--chart-2",
											},
											{
												name: "Tidak hadir",
												value: attendanceReady.absentCount,
												token: "--chart-1",
											},
										]}
									/>
									{attendancePct !== null && (
										<p className="resora-mm-center-chip">
											<span className="resora-mm-chip" data-tone="success">
												{attendancePct}% hadir
											</span>
										</p>
									)}
									<ul className="resora-mm-legend">
										<li>
											<span data-token="chart-2" aria-hidden="true" />
											Hadir · <strong>{attendanceReady.attendedCount}</strong>
										</li>
										<li>
											<span data-token="chart-1" aria-hidden="true" />
											Tidak hadir ·{" "}
											<strong>{attendanceReady.absentCount}</strong>
										</li>
									</ul>
									<p className="resora-mm-note">
										Total poin kehadiran{" "}
										<strong>
											{scoreNumberFormat.format(attendanceReady.totalPoints)}{" "}
											poin
										</strong>
									</p>
								</>
							) : (
								<ChartEmpty
									message={
										liveAttendance.isPending
											? "Memuat kehadiran pribadi…"
											: liveAttendance.error
												? "Ringkasan kehadiran pribadi belum dapat dimuat."
												: liveAttendance.data &&
														"message" in liveAttendance.data
													? liveAttendance.data.message
													: "Ringkasan kehadiran belum tersedia."
									}
								/>
							)}
						</CardContent>
					</Card>
				</div>
			)}

			{showLive && previewMode === "management" && (
				<div className="resora-mm-row resora-mm-row-charts">
					<Card className="resora-mm-card">
						<CardContent className="resora-mm-card-body">
							<div className="resora-mm-card-head">
								<div className="min-w-0">
									<h2 className="resora-mm-card-title">Progres Penilaian SR</h2>
									<p className="resora-mm-card-subtitle">
										{liveAssessment.data?.periodName ?? "Periode evaluasi"}
									</p>
								</div>
								{managementSummary && (
									<span className="resora-mm-chip" data-tone="neutral">
										{managementSummary.isFinalized
											? "Periode final"
											: "Berjalan (pra-final)"}
									</span>
								)}
							</div>
							{managementSummary ? (
								<>
									<SemiDonut
										label="SR"
										total={
											managementSummary.assessedCount +
											managementSummary.unassessedCount
										}
										segments={[
											{
												name: "Sudah dinilai",
												value: managementSummary.assessedCount,
												token: "--chart-2",
											},
											{
												name: "Belum dinilai",
												value: managementSummary.unassessedCount,
												token: "--chart-1",
											},
										]}
									/>
									<ul className="resora-mm-legend">
										<li>
											<span data-token="chart-2" aria-hidden="true" />
											Sudah dinilai ·{" "}
											<strong>{managementSummary.assessedCount}</strong>
										</li>
										<li>
											<span data-token="chart-1" aria-hidden="true" />
											Belum dinilai ·{" "}
											<strong>{managementSummary.unassessedCount}</strong>
										</li>
									</ul>
								</>
							) : (
								<ChartEmpty
									message={
										liveAssessment.isPending
											? "Memuat progres penilaian…"
											: liveAssessment.error
												? "Data penilaian belum dapat dimuat."
												: liveAssessment.data &&
														"message" in liveAssessment.data
													? liveAssessment.data.message
													: "Ringkasan penilaian belum tersedia."
									}
								/>
							)}
						</CardContent>
					</Card>
					<Card className="resora-mm-card">
						<CardContent className="resora-mm-card-body">
							<div className="resora-mm-card-head">
								<div className="min-w-0">
									<h2 className="resora-mm-card-title">
										Kelengkapan Penilaian
									</h2>
									<p className="resora-mm-card-subtitle">
										Persentase SR yang sudah dinilai lengkap
									</p>
								</div>
							</div>
							{managementSummary ? (
								<>
									<RadialProgress
										percent={managementSummary.completionPercentage}
										label="Kelengkapan"
									/>
									{managementSummary.averageScore !== null && (
										<div className="resora-mm-footer-stats">
											<FooterStat
												tone="primary"
												icon={ClipboardCheck}
												value={scoreNumberFormat.format(
													managementSummary.averageScore,
												)}
												label="Rata-rata nilai SR"
											/>
										</div>
									)}
								</>
							) : (
								<ChartEmpty
									message={
										liveAssessment.isPending
											? "Memuat kelengkapan…"
											: "Ringkasan penilaian belum tersedia."
									}
								/>
							)}
						</CardContent>
					</Card>
				</div>
			)}
		</div>
	);
}

type Tone = "primary" | "accent" | "success" | "warning";
type StatTileProps = {
	tone: Tone;
	icon: LucideIcon;
	label: string;
	value: string | null;
	chip: string | null;
	loading: boolean;
	onSelect?: () => void;
};

function StatTile({
	tone,
	icon: Icon,
	label,
	value,
	chip,
	loading,
	onSelect,
}: StatTileProps) {
	const body = (
		<>
			<span className="resora-mm-tile-icon" aria-hidden="true">
				<Icon size={22} strokeWidth={1.75} />
			</span>
			<span className="resora-mm-tile-value">
				{loading ? (
					<Skeleton className="h-6 w-14" />
				) : (
					<span>{value ?? "—"}</span>
				)}
				{!loading && chip && (
					<span className="resora-mm-tile-chip">{chip}</span>
				)}
			</span>
			<span className="resora-mm-tile-label">{label}</span>
		</>
	);
	return onSelect ? (
		<button
			type="button"
			className="resora-mm-tile focus-ring"
			data-tone={tone}
			onClick={onSelect}
			aria-label={`${label}: ${value ?? "belum tersedia"}. Lihat detail`}
		>
			{body}
		</button>
	) : (
		<div className="resora-mm-tile" data-tone={tone}>
			{body}
		</div>
	);
}

function FooterStat({
	tone,
	icon: Icon,
	value,
	label,
	chip,
}: {
	tone: Tone;
	icon: LucideIcon;
	value: string;
	label: string;
	chip?: string;
}) {
	return (
		<div className="resora-mm-footer-stat" data-tone={tone}>
			<span className="resora-mm-footer-icon" aria-hidden="true">
				<Icon size={20} strokeWidth={1.75} />
			</span>
			<span className="min-w-0">
				<span className="resora-mm-footer-value">
					{value}
					{chip && <span className="resora-mm-chip">{chip}</span>}
				</span>
				<span className="resora-mm-footer-label">{label}</span>
			</span>
		</div>
	);
}

function ComponentBarChart({ components }: { components: [string, number][] }) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="bar"
			height={300}
			label={`Komponen nilai berbobot: ${components
				.map(([name, value]) => `${name} ${scoreNumberFormat.format(value)}`)
				.join(", ")}`}
			series={[{ name: "Nilai berbobot", data: components.map((c) => c[1]) }]}
			options={{
				...base,
				colors: [tokens["--chart-1"]],
				plotOptions: {
					bar: {
						columnWidth: "32%",
						borderRadius: 6,
						borderRadiusApplication: "end",
						distributed: false,
					},
				},
				xaxis: {
					categories: components.map((c) => c[0]),
					axisBorder: { show: false },
					axisTicks: { show: false },
				},
				yaxis: {
					labels: {
						formatter: (value) => scoreNumberFormat.format(value),
					},
				},
				tooltip: {
					...base.tooltip,
					y: { formatter: (value) => scoreNumberFormat.format(value) },
				},
			}}
		/>
	);
}

function SemiDonut({
	segments,
	total,
	label,
}: {
	segments: { name: string; value: number; token: keyof ChartTokens }[];
	total: number;
	label: string;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<div className="resora-mm-semidonut">
			<ApexChart
				themeKey={tokens["--heading"]}
				type="donut"
				height={240}
				label={segments.map((s) => `${s.name} ${s.value}`).join(", ")}
				series={segments.map((s) => s.value)}
				options={{
					...base,
					labels: segments.map((s) => s.name),
					colors: segments.map((s) => tokens[s.token]),
					stroke: { width: 3, colors: [tokens["--surface"]] },
					plotOptions: {
						pie: {
							startAngle: -90,
							endAngle: 90,
							offsetY: 10,
							donut: { size: "80%" },
						},
					},
					grid: { padding: { bottom: -90 } },
				}}
			/>
			<div className="resora-mm-semidonut-center">
				<strong>{total}</strong>
				<span>{label}</span>
			</div>
		</div>
	);
}

function RadialProgress({
	percent,
	label,
}: {
	percent: number;
	label: string;
}) {
	const tokens = useChartTokens();
	if (!tokens) return <div className="resora-chart-placeholder" />;
	const base = baseOptions(tokens);
	return (
		<ApexChart
			themeKey={tokens["--heading"]}
			type="radialBar"
			height={260}
			label={`${label} ${scoreNumberFormat.format(percent)}%`}
			series={[Math.round(percent * 10) / 10]}
			options={{
				...base,
				colors: [tokens["--chart-1"]],
				labels: [label],
				plotOptions: {
					radialBar: {
						hollow: { size: "62%" },
						track: { background: tokens["--chart-track"] },
						dataLabels: {
							name: { color: tokens["--text-secondary"], fontSize: "13px" },
							value: {
								color: tokens["--heading"],
								fontSize: "26px",
								fontWeight: 600,
								formatter: (value) => `${scoreNumberFormat.format(value)}%`,
							},
						},
					},
				},
				stroke: { lineCap: "round" },
			}}
		/>
	);
}

function ChartEmpty({ message }: { message: string }) {
	return (
		<div className="resora-chart-empty">
			<ChartNoAxesColumn size={20} aria-hidden="true" />
			<p>{message}</p>
		</div>
	);
}
