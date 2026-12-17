"use client";

import { useQuery } from "@tanstack/react-query";
import { Clock, MessageSquareQuote, Printer, RefreshCw } from "lucide-react";
import { useState } from "react";
import { ListMessage, ListSkeleton, StatusDot } from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	FilterPills,
	MetricTile,
	MissingComponentsList,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
	StatRows,
} from "./penilaian-shared";
import { formatPenilaianScore, penilaianErrorMessage } from "./penilaian-ui";

type DetailedRecapBreakdown = {
	eventHistory: Array<{
		periodEventId: string;
		title: string;
		category: "ANNUAL" | "MONTHLY" | "WEEKLY";
		weight: number;
		isMandatory: boolean;
		expectedEvaluators: number;
		submittedEvaluators: number;
		rawAverage: number | null;
		weightedScore: number | null;
		isComplete: boolean;
		indicators: {
			commitment: number | null;
			teamwork: number | null;
			attitude: number | null;
			contribution: number | null;
		} | null;
	}>;
	departmentQuarters: Array<{
		quarterNumber: number;
		evaluatorCount: number;
		commitment: number | null;
		teamwork: number | null;
		attitude: number | null;
		contribution: number | null;
		rawAverage: number | null;
		weightedScore: number | null;
	}>;
	departmentScoreAverage: number | null;
	gformScoreAverage: number | null;
	externalResponseCount: number;
	resoraAttendancePoints: number;
	fallbackAttendancePoints: number;
	fallbackEntries: Array<{
		id: string;
		activityType: string;
		activityTitle: string;
		activityDate: string;
		attendanceStatus: string;
		earnedPoints: number;
		maxPoints: number;
	}>;
	approvedAdditionPoints: number;
	approvedDeductionPoints: number;
	pointTransactions: Array<{
		id: string;
		transactionType: "ADDITION" | "DEDUCTION";
		points: number;
		category: string;
		reason: string;
		occurredOn: string;
		status: "PENDING" | "APPROVED" | "REJECTED";
	}>;
};

type OwnRecapData =
	| { status: "BELUM_TERSEDIA"; period: null; recap: null }
	| {
			status: "BELUM_FINAL";
			period: {
				id: string;
				name: string;
				status: "BELUM_FINAL";
				version: number;
			};
			recap: null;
	  }
	| {
			status: "FINAL";
			period: {
				id: string;
				name: string;
				status: "FINAL";
				version: number;
				performanceThreshold: number | null;
				finalizedAt: string | Date | null;
			};
			recap: {
				userId: string;
				nim: string;
				name: string;
				departmentCode: string;
				positionCode: string;
				buildingCode: string;
				buildingName: string;
				annualWeighted: number | null;
				monthlyWeighted: number | null;
				weeklyWeighted: number | null;
				departmentWeighted: number | null;
				gformWeighted: number | null;
				totalWeightedScore: number | null;
				attendancePointsTotal: number;
				netAdjustmentPoints: number;
				externalScoreAverage: number | null;
				isComplete: boolean;
				missingComponents: string[];
				thresholdStatus: "MEMENUHI_STANDAR" | "PERLU_PENINGKATAN" | null;
				detailed?: DetailedRecapBreakdown;
			} | null;
	  };

export function PenilaianRecapPanel({
	evaluationPeriodId,
	data,
	isLoading,
	error,
	onRetry,
}: {
	evaluationPeriodId?: string;
	data: OwnRecapData | undefined;
	isLoading: boolean;
	error: unknown;
	onRetry: () => void;
}) {
	const [detailTab, setDetailTab] = useState<"events" | "dept" | "points">(
		"events",
	);
	const commentsQuery = useQuery({
		...trpc.penilaian.ownAnonymousComments.queryOptions({
			evaluationPeriodId: evaluationPeriodId ?? "",
		}),
		enabled: Boolean(evaluationPeriodId) && data?.status === "FINAL",
		retry: false,
		meta: { errorHandledLocally: true },
	});

	if (isLoading) {
		return <ListSkeleton rows={4} label="Memuat rekap penilaian pribadi…" />;
	}

	if (error) {
		return (
			<ListMessage
				alert
				title="Rekap pribadi gagal dimuat"
				description={penilaianErrorMessage(error)}
				action={
					<Button
						type="button"
						variant="outline"
						size="sm"
						leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
						onClick={onRetry}
					>
						Muat Ulang
					</Button>
				}
			/>
		);
	}

	if (!data || data.status === "BELUM_TERSEDIA") {
		return (
			<ListMessage
				title="Rekap belum tersedia"
				description="Periode evaluasi belum tersedia. Hubungi HCO untuk mengaktifkan periode penilaian."
			/>
		);
	}

	if (data.status === "BELUM_FINAL") {
		return (
			<ListMessage
				icon={<Clock aria-hidden="true" />}
				tone="warning"
				title={`${data.period.name} belum difinalisasi`}
				description="Hasil penilaian pribadimu akan tampil di sini setelah HCO memfinalisasi periode ini."
			/>
		);
	}

	const recap = data.recap;
	if (!recap) {
		return (
			<ListMessage
				title="Belum ada rekap untukmu"
				description={`Data penilaianmu belum tercatat pada snapshot final ${data.period.name}.`}
			/>
		);
	}

	const kpiComponents = [
		{ label: "Event Tahunan", hint: "Bobot 25%", value: recap.annualWeighted },
		{ label: "Event Bulanan", hint: "Bobot 10%", value: recap.monthlyWeighted },
		{ label: "Event Mingguan", hint: "Bobot 10%", value: recap.weeklyWeighted },
		{
			label: "Departemen",
			hint: "Bobot 25%",
			value: recap.departmentWeighted,
		},
		{ label: "GForm SR/Maba", hint: "Bobot 50%", value: recap.gformWeighted },
	];

	return (
		<PenilaianStack>
			{/* Hero Score Summary */}
			<PenilaianSurface className="space-y-3 md:space-y-4">
				<div className="flex items-start justify-between gap-3 md:flex-wrap">
					<div className="min-w-0 space-y-1">
						<div className="flex flex-wrap items-center gap-2">
							<StatusDot tone="success">
								Final · v{data.period.version}
							</StatusDot>
							{recap.thresholdStatus &&
								data.period.performanceThreshold !== null && (
									<StatusDot
										tone={
											recap.thresholdStatus === "MEMENUHI_STANDAR"
												? "success"
												: "danger"
										}
									>
										{recap.thresholdStatus === "MEMENUHI_STANDAR"
											? `Memenuhi Standar (≥ ${formatPenilaianScore(data.period.performanceThreshold)})`
											: `Perlu Peningkatan (< ${formatPenilaianScore(data.period.performanceThreshold)})`}
									</StatusDot>
								)}
						</div>
						<h2 className="text-foreground text-subtitle md:text-title">
							{recap.name} · {recap.nim}
						</h2>
						<p className="font-normal text-caption text-text-secondary">
							{recap.departmentCode} · {recap.positionCode} ·{" "}
							{recap.buildingName}
						</p>
					</div>

					<Button
						type="button"
						variant="outline"
						size="sm"
						className="max-md:min-h-11 print:hidden"
						leftIcon={<Printer className="size-4" aria-hidden="true" />}
						onClick={() => window.print()}
					>
						<span>
							Cetak<span className="max-md:sr-only"> / PDF</span>
						</span>
					</Button>
				</div>

				<div className="grid grid-cols-2 gap-2 md:gap-2.5 lg:grid-cols-4">
					<MetricTile
						label="Total Nilai Berbobot"
						tip="Penjumlahan seluruh komponen berbobot tanpa batas maksimum 100."
						value={formatPenilaianScore(recap.totalWeightedScore)}
						tone="primary"
					/>
					<MetricTile
						label="Poin Kehadiran"
						tip="Akumulasi poin Attendance RESORA dan fallback/sidak; terpisah dari total berbobot."
						value={formatPenilaianScore(recap.attendancePointsTotal)}
					/>
					<MetricTile
						label="Poin +/- Bersih"
						tip="Selisih transaksi penambahan dan pengurangan poin yang disetujui."
						value={
							recap.netAdjustmentPoints > 0
								? `+${formatPenilaianScore(recap.netAdjustmentPoints)}`
								: formatPenilaianScore(recap.netAdjustmentPoints)
						}
						tone={
							recap.netAdjustmentPoints > 0
								? "success"
								: recap.netAdjustmentPoints < 0
									? "danger"
									: "neutral"
						}
					/>
					<MetricTile
						label="Evaluasi Eksternal"
						tip="Rata-rata penilaian ASUS / Ditmawa (10 soal skala 1–5, maks 50); terpisah dari total berbobot."
						value={
							recap.externalScoreAverage !== null
								? `${formatPenilaianScore(recap.externalScoreAverage)} / 50`
								: "—"
						}
					/>
				</div>
			</PenilaianSurface>

			{/* 5 Weighted Components */}
			<PenilaianSection title="Komponen Nilai Berbobot">
				<PenilaianSurface className="space-y-3 max-md:py-1.5">
					<StatRows
						className="md:hidden"
						items={kpiComponents.map((item) => ({
							label: item.label,
							hint: item.hint,
							value: formatPenilaianScore(item.value),
						}))}
					/>
					<div className="hidden gap-2.5 md:grid md:grid-cols-3 lg:grid-cols-5">
						{kpiComponents.map((item) => (
							<MetricTile
								key={item.label}
								label={item.label}
								value={formatPenilaianScore(item.value)}
								hint={item.hint}
							/>
						))}
					</div>
					{!recap.isComplete && recap.missingComponents.length > 0 && (
						<details className="overflow-hidden rounded-xl border border-warning/30 bg-[var(--warning-tint)]">
							<summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3.5 py-2.5 font-semibold text-caption text-warning">
								<span>
									Kurang {recap.missingComponents.length} komponen wajib
								</span>
								<span className="font-normal underline">Lihat rincian</span>
							</summary>
							<div className="border-warning/20 border-t px-3 py-2.5">
								<MissingComponentsList
									items={recap.missingComponents}
									compact
								/>
							</div>
						</details>
					)}
				</PenilaianSurface>
			</PenilaianSection>

			{/* Detailed Breakdown — focused via Segmented control */}
			{recap.detailed && (
				<PenilaianSection title="Rincian Penilaian">
					<div className="print:hidden">
						<FilterPills
							label="Pilih rincian nilai"
							value={detailTab}
							onChange={setDetailTab}
							options={[
								{
									value: "events",
									label: `Event (${recap.detailed.eventHistory.length})`,
								},
								{
									value: "dept",
									label: `Departemen (${recap.detailed.departmentQuarters.length})`,
								},
								{ value: "points", label: "Kehadiran & Poin" },
							]}
						/>
					</div>

					{detailTab === "events" && (
						<PenilaianSurface>
							{recap.detailed.eventHistory.length === 0 ? (
								<ListMessage
									title="Belum ada riwayat event"
									description="Nilai event yang diikuti pada periode ini akan tampil di sini."
								/>
							) : (
								<div className="space-y-2.5">
									{recap.detailed.eventHistory.map((evt) => (
										<div
											key={evt.periodEventId}
											className="space-y-2 rounded-xl bg-surface-subtle p-3 md:space-y-2.5 md:p-3.5"
										>
											<div className="flex items-start justify-between gap-3">
												<div className="min-w-0">
													<p className="text-foreground text-subtitle">
														{evt.title}
													</p>
													<p className="font-normal text-caption text-text-secondary">
														{evt.category === "ANNUAL"
															? "Tahunan (25%)"
															: evt.category === "MONTHLY"
																? "Bulanan (10%)"
																: "Mingguan (10%)"}{" "}
														· {evt.submittedEvaluators}/{evt.expectedEvaluators}{" "}
														penilai
													</p>
												</div>
												<div className="shrink-0 text-right">
													<p className="text-foreground text-title tabular-nums">
														{formatPenilaianScore(evt.weightedScore)}
													</p>
													<p className="font-normal text-caption text-text-secondary">
														berbobot
													</p>
												</div>
											</div>
											<dl className="flex flex-wrap gap-x-3 gap-y-0.5 border-border border-t pt-2 md:grid md:grid-cols-5 md:gap-1 md:pt-2.5 md:text-center">
												{(
													[
														["Komitmen", evt.indicators?.commitment],
														["Teamwork", evt.indicators?.teamwork],
														["Sikap", evt.indicators?.attitude],
														["Kontribusi", evt.indicators?.contribution],
														["Rata-rata", evt.rawAverage],
													] as const
												).map(([label, value]) => (
													<div
														key={label}
														className="flex min-w-0 gap-1 md:block"
													>
														<dt className="truncate font-normal text-caption text-text-secondary">
															{label}
														</dt>
														<dd className="text-caption text-foreground tabular-nums max-md:font-semibold">
															{formatPenilaianScore(value)}
														</dd>
													</div>
												))}
											</dl>
										</div>
									))}
								</div>
							)}
						</PenilaianSurface>
					)}

					{detailTab === "dept" && (
						<PenilaianSurface>
							{recap.detailed.departmentQuarters.length === 0 ? (
								<ListMessage
									title="Belum ada nilai departemen"
									description="Rincian penilaian per triwulan akan tampil di sini."
								/>
							) : (
								<div className="space-y-2.5">
									{recap.detailed.departmentQuarters.map((q) => (
										<div
											key={q.quarterNumber}
											className="space-y-2 rounded-xl bg-surface-subtle p-3.5"
										>
											<div className="flex items-center justify-between gap-2">
												<p className="text-foreground text-subtitle">
													Triwulan {q.quarterNumber}
												</p>
												<p className="text-caption text-foreground tabular-nums">
													Rata-rata {formatPenilaianScore(q.rawAverage)} ·
													Berbobot {formatPenilaianScore(q.weightedScore)}
												</p>
											</div>
											<p className="font-normal text-caption text-text-secondary tabular-nums">
												Komitmen {formatPenilaianScore(q.commitment)} · Teamwork{" "}
												{formatPenilaianScore(q.teamwork)} · Sikap{" "}
												{formatPenilaianScore(q.attitude)} · Kontribusi{" "}
												{formatPenilaianScore(q.contribution)}
											</p>
										</div>
									))}
								</div>
							)}
						</PenilaianSurface>
					)}

					{detailTab === "points" && (
						<PenilaianSurface className="space-y-4">
							<div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
								<MetricTile
									label="Kehadiran RESORA"
									value={formatPenilaianScore(
										recap.detailed.resoraAttendancePoints,
									)}
								/>
								<MetricTile
									label="Fallback / Sidak"
									value={formatPenilaianScore(
										recap.detailed.fallbackAttendancePoints,
									)}
								/>
								<MetricTile
									label="Tambahan"
									value={`+${formatPenilaianScore(recap.detailed.approvedAdditionPoints)}`}
									tone="success"
								/>
								<MetricTile
									label="Pengurangan"
									value={`-${formatPenilaianScore(recap.detailed.approvedDeductionPoints)}`}
									tone="danger"
								/>
							</div>

							{recap.detailed.fallbackEntries.length > 0 && (
								<div className="space-y-2">
									<p className="text-foreground text-label">
										Riwayat Kehadiran Fallback / Sidak
									</p>
									<ul className="space-y-1.5 font-normal text-caption">
										{recap.detailed.fallbackEntries.map((fb) => (
											<li
												key={fb.id}
												className="flex items-center justify-between gap-2 rounded-xl bg-surface-subtle px-3.5 py-2.5"
											>
												<span className="text-foreground">
													{fb.activityTitle} ({fb.activityDate})
												</span>
												<span className="font-semibold text-foreground tabular-nums">
													{formatPenilaianScore(fb.earnedPoints)} /{" "}
													{formatPenilaianScore(fb.maxPoints)}
												</span>
											</li>
										))}
									</ul>
								</div>
							)}

							{recap.detailed.pointTransactions.length > 0 && (
								<div className="space-y-2">
									<p className="text-foreground text-label">
										Riwayat Transaksi Poin
									</p>
									<ul className="space-y-1.5 font-normal text-caption">
										{recap.detailed.pointTransactions.map((pt) => (
											<li
												key={pt.id}
												className="flex items-center justify-between gap-2 rounded-xl bg-surface-subtle px-3.5 py-2.5"
											>
												<span className="truncate text-foreground">
													{pt.category}: {pt.reason} ({pt.occurredOn})
												</span>
												<span className="shrink-0 font-semibold text-foreground tabular-nums">
													{pt.transactionType === "ADDITION" ? "+" : "−"}
													{formatPenilaianScore(pt.points)}
												</span>
											</li>
										))}
									</ul>
								</div>
							)}
						</PenilaianSurface>
					)}
				</PenilaianSection>
			)}

			{(commentsQuery.data?.length ?? 0) > 0 && (
				<PenilaianSection
					mobileCollapsible
					title="Masukan & Komentar Anonim"
					description="Kritik, saran, dan apresiasi terverifikasi untuk Anda. Identitas pemberi komentar tidak ditampilkan (Pedoman §9)."
				>
					<PenilaianSurface className="space-y-2.5">
						{(commentsQuery.data ?? []).map((item) => (
							<div
								key={item.id}
								className="rounded-xl bg-surface-subtle px-3.5 py-2.5"
							>
								<div className="mb-1 flex items-center gap-1.5 text-caption text-muted-foreground">
									<MessageSquareQuote
										className="size-3.5 text-primary"
										aria-hidden="true"
									/>
									<span>{item.sourceLabel}</span>
								</div>
								<p className="text-body text-foreground">“{item.comment}”</p>
							</div>
						))}
					</PenilaianSurface>
				</PenilaianSection>
			)}
		</PenilaianStack>
	);
}
