"use client";

import {
	ChartBar,
	ChatCenteredText,
	ClockCounterClockwise,
	DownloadSimple,
	Printer,
	Warning,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { CircularGauge, ProgressBar } from "@resora/ui/components/gauge";
import { Sheet } from "@resora/ui/components/sheet";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { downloadCsv } from "@/lib/download";
import { notify } from "@/lib/notify";
import { trpc } from "@/utils/trpc";
import { penilaianErrorMessage } from "./penilaian-errors";

export interface OwnRecapPanelProps {
	evaluationPeriodId: string;
	/** Pemilih periode, ditaruh di dalam kartu rekap (bukan di atas halaman). */
	periodControl?: React.ReactNode;
}

function formatScore(value: number | null | undefined): string {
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

export function OwnRecapPanel({
	evaluationPeriodId,
	periodControl,
}: OwnRecapPanelProps) {
	const queryClient = useQueryClient();
	const [exporting, setExporting] = React.useState(false);
	const [historyOpen, setHistoryOpen] = React.useState(false);

	const recapQuery = useQuery({
		...trpc.penilaian.ownRecap.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	const commentsQuery = useQuery({
		...trpc.penilaian.ownAnonymousComments.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	async function handleDownloadCsv() {
		setExporting(true);
		try {
			const file = await queryClient.fetchQuery({
				...trpc.penilaian.exportRecapCsv.queryOptions({
					evaluationPeriodId,
					aggregateOnly: false,
				}),
				staleTime: 0,
			});
			downloadCsv(file.filename, file.content);
			notify.success("Rekap CSV berhasil diunduh.");
		} catch (error) {
			notify.error(
				penilaianErrorMessage(
					error,
					"Gagal mengunduh CSV rekap. Periksa koneksi lalu coba lagi.",
				),
			);
		} finally {
			setExporting(false);
		}
	}

	if (recapQuery.isLoading) {
		return (
			<Card>
				<CardBody className="flex flex-col gap-3">
					{periodControl}
					<SkeletonRow />
					<SkeletonRow />
					<SkeletonRow />
				</CardBody>
			</Card>
		);
	}

	const data = recapQuery.data;
	if (!data?.period || !data.recap) {
		return (
			<div className="flex flex-col gap-4">
				{periodControl}
				<EmptyState
					illustration={<ChartBar size={40} />}
					title="Rekap pribadi belum tersedia"
					description="Rekap nilai akan muncul otomatis begitu periode penilaian aktif memuat data kamu."
				/>
			</div>
		);
	}

	const { period, recap } = data;
	const weights = period.weightsConfig;
	const isProvisional = data.provisional;
	const headlineScore =
		recap.totalWeightedScore !== null
			? recap.totalWeightedScore
			: recap.knownWeightedPartial;

	const components = [
		{
			key: "annual",
			label: "Event Tahunan",
			weight: weights.annual,
			weighted: recap.annualWeighted,
		},
		{
			key: "monthly",
			label: "Event Bulanan",
			weight: weights.monthly,
			weighted: recap.monthlyWeighted,
		},
		{
			key: "weekly",
			label: "Event Mingguan",
			weight: weights.weekly,
			weighted: recap.weeklyWeighted,
		},
		{
			key: "department",
			label: "Penilaian Departemen",
			weight: weights.department,
			weighted: recap.departmentWeighted,
		},
		{
			key: "gform",
			label: "GForm SR & Maba",
			weight: weights.gform,
			weighted: recap.gformWeighted,
		},
	];

	const comments = commentsQuery.data ?? [];

	return (
		<div
			className="grid @min-[900px]:grid-cols-2 items-start gap-5"
			data-testid="penilaian-recap-panel"
		>
			<Card as="section" aria-label="Ringkasan nilai pribadi" wash="amber">
				<CardHeader
					title="Rekap nilai pribadi"
					action={
						<div className="flex items-center gap-1 print:hidden">
							<Badge
								tone={isProvisional ? "warning" : "success"}
								data-testid="recap-status-badge"
							>
								{isProvisional ? "Sementara" : "Terkunci"}
							</Badge>
							<ActionMenu
								label="Aksi rekap pribadi"
								testId="recap-menu"
								items={[
									{
										label: "Cetak atau simpan PDF",
										icon: <Printer size={18} />,
										testId: "recap-print-btn",
										onSelect: () => window.print(),
									},
									{
										label: "Unduh CSV",
										icon: <DownloadSimple size={18} />,
										testId: "recap-csv-btn",
										disabled: exporting,
										onSelect: () => void handleDownloadCsv(),
									},
									...(data.configHistory.length > 0
										? [
												{
													label: "Riwayat versi",
													icon: <ClockCounterClockwise size={18} />,
													onSelect: () => setHistoryOpen(true),
												},
											]
										: []),
								]}
							/>
						</div>
					}
				>
					<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
						{isProvisional
							? "Angka masih bisa berubah sampai periode dikunci."
							: `Dikunci${period.finalizedAt ? ` ${formatDateTime(period.finalizedAt)}` : ""}.`}
					</p>
				</CardHeader>
				<CardBody className="flex flex-col gap-5 pt-0">
					{periodControl && <div className="print:hidden">{periodControl}</div>}
					<div className="flex items-center justify-between gap-3">
						<div className="min-w-0">
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								{recap.totalWeightedScore !== null
									? "Total nilai berbobot"
									: "Nilai berbobot sementara"}
							</p>
							<p
								className="rs-text-stat rs-tabular text-[var(--rs-ink)]"
								data-testid="recap-headline-score"
							>
								{formatScore(headlineScore)}
							</p>
						</div>
						<div className="flex shrink-0 flex-col items-center gap-1">
							<CircularGauge
								value={Math.round(data.completionPercentage)}
								ariaLabel="Kelengkapan data penilaian"
							/>
							<span
								className="rs-text-caption text-[var(--rs-ink-muted)]"
								data-testid="recap-completion-text"
							>
								Kelengkapan
							</span>
						</div>
					</div>

					<dl className="flex flex-col rounded-rs-md bg-[var(--rs-glass-bg-thick)] px-4 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]">
						{[
							{
								label: "Poin kehadiran",
								value: String(recap.attendancePointsTotal),
								testId: "recap-attendance-points",
							},
							{
								label: "Penyesuaian poin",
								value:
									recap.netAdjustmentPoints > 0
										? `+${recap.netAdjustmentPoints}`
										: String(recap.netAdjustmentPoints),
							},
							{
								label: "Evaluasi eksternal",
								value: formatScore(recap.externalScoreAverage),
							},
						].map((row, index) => (
							<div
								key={row.label}
								className={`flex min-h-11 items-center justify-between gap-3 py-2.5 ${index > 0 ? "border-[var(--rs-line)] border-t" : ""}`}
							>
								<dt className="rs-text-body text-[var(--rs-ink)]">
									{row.label}
								</dt>
								<dd
									className="rs-text-item rs-tabular text-[var(--rs-ink)]"
									data-testid={row.testId}
								>
									{row.value}
								</dd>
							</div>
						))}
					</dl>
				</CardBody>
			</Card>

			{(data.warnings.length > 0 || data.uncategorizedEvents.length > 0) && (
				<Card
					as="section"
					aria-label="Catatan kelengkapan periode"
					data-testid="recap-warnings-card"
				>
					<CardHeader
						title="Informasi kelengkapan data"
						action={
							<Warning
								size={20}
								weight="fill"
								className="text-[var(--rs-warning-ink)]"
								aria-hidden="true"
							/>
						}
					/>
					<CardBody className="flex flex-col gap-2 pt-0">
						{data.warnings.map((warning) => (
							<p
								key={warning}
								className="rs-text-support text-[var(--rs-ink-muted)]"
							>
								• {warning}
							</p>
						))}
						{data.uncategorizedEvents.length > 0 && (
							<p className="rs-text-meta text-[var(--rs-ink-subtle)]">
								{data.uncategorizedEvents.length} kegiatan belum berkategori
								sehingga belum masuk hitungan bobot.
							</p>
						)}
					</CardBody>
				</Card>
			)}

			<Card as="section" aria-label="Lima komponen berbobot">
				<CardHeader title="Lima komponen penilaian berbobot">
					<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
						Skor berbobot dihitung otomatis mengikuti bobot aktif periode ini.
					</p>
				</CardHeader>
				<CardBody className="flex flex-col gap-4 pt-0">
					{components.map((item) => {
						const maxWeighted = Math.round(item.weight * 100);
						const pct =
							item.weighted !== null && maxWeighted > 0
								? Math.min(100, Math.round((item.weighted / maxWeighted) * 100))
								: 0;
						return (
							<div
								key={item.key}
								className="flex flex-col gap-1.5"
								data-testid={`recap-component-${item.key}`}
							>
								<div className="flex items-center justify-between gap-2">
									<div className="flex items-center gap-2">
										<span className="rs-text-item text-[var(--rs-ink)]">
											{item.label}
										</span>
										<span className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
											bobot {maxWeighted}%
										</span>
									</div>
									<span className="rs-text-item rs-tabular text-[var(--rs-ink)]">
										{item.weighted !== null ? item.weighted.toFixed(2) : "—"}
									</span>
								</div>
								<ProgressBar value={pct} ariaLabel={item.label} />
							</div>
						);
					})}
				</CardBody>
			</Card>

			{recap.detailed.eventHistory.length > 0 && (
				<Card
					as="section"
					aria-label="Riwayat penilaian kegiatan"
					className="@min-[900px]:col-span-2"
				>
					<CardHeader title="Rincian nilai per kegiatan" />
					<CardBody className="flex flex-col divide-y divide-[var(--rs-line)] p-0">
						{recap.detailed.eventHistory.map((evt) => (
							<div
								key={evt.periodEventId}
								className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p className="rs-text-item text-[var(--rs-ink)]">
										{evt.title}
									</p>
									<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
										Penilai masuk {evt.submittedEvaluators}/
										{evt.expectedEvaluators} · Bobot{" "}
										{Math.round(evt.weight * 100)}%
									</p>
								</div>
								<div className="flex items-center gap-2">
									<Badge tone={evt.isComplete ? "success" : "warning"}>
										{evt.isComplete ? "Lengkap" : "Berjalan"}
									</Badge>
									<span className="rs-text-title rs-tabular text-[var(--rs-ink)]">
										{formatScore(evt.rawAverage)}
									</span>
								</div>
							</div>
						))}
					</CardBody>
				</Card>
			)}

			{recap.detailed.departmentQuarters.length > 0 && (
				<Card
					as="section"
					aria-label="Rincian penilaian departemen"
					className="@min-[900px]:col-span-2"
				>
					<CardHeader title="Nilai departemen per triwulan" />
					<CardBody className="flex flex-col divide-y divide-[var(--rs-line)] p-0">
						{recap.detailed.departmentQuarters.map((q) => (
							<div
								key={q.quarterNumber}
								className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p className="rs-text-item text-[var(--rs-ink)]">
										Triwulan {q.quarterNumber}
									</p>
									<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
										Komitmen {formatScore(q.commitment)} · Teamwork{" "}
										{formatScore(q.teamwork)} · Sikap {formatScore(q.attitude)}{" "}
										· Kontribusi {formatScore(q.contribution)}
									</p>
								</div>
								<span className="rs-text-title rs-tabular text-[var(--rs-ink)]">
									{formatScore(q.rawAverage)}
								</span>
							</div>
						))}
					</CardBody>
				</Card>
			)}

			<Card
				as="section"
				aria-label="Masukan anonim untuk saya"
				className="@min-[900px]:col-span-2"
			>
				<CardHeader title="Catatan dari rekan dan penilai">
					<p className="rs-text-support mt-1 text-[var(--rs-ink-muted)]">
						Identitas penilai tidak pernah ditampilkan.
					</p>
				</CardHeader>
				<CardBody className="pt-0">
					{commentsQuery.isLoading ? (
						<SkeletonRow />
					) : comments.length === 0 ? (
						<EmptyState
							illustration={<ChatCenteredText size={36} />}
							title="Belum ada masukan tertulis"
							description="Masukan anonim yang telah lolos moderasi akan tampil di sini."
						/>
					) : (
						<div className="flex flex-col divide-y divide-[var(--rs-line)]">
							{comments.map((item) => (
								<div key={item.id} className="py-3 first:pt-0 last:pb-0">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<Badge tone="neutral">{item.sourceLabel}</Badge>
										<span className="rs-text-caption rs-tabular text-[var(--rs-ink-subtle)]">
											{formatDateTime(item.createdAt)}
										</span>
									</div>
									<p className="rs-text-body mt-2 text-[var(--rs-ink)]">
										{item.comment}
									</p>
								</div>
							))}
						</div>
					)}
				</CardBody>
			</Card>

			<Sheet
				open={historyOpen}
				onOpenChange={setHistoryOpen}
				side="compact"
				title="Riwayat versi konfigurasi"
				description={`Periode ${period.name} saat ini menggunakan konfigurasi v$data.configVersion ?? period.configVersion.`}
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
				<div className="flex flex-col divide-y divide-[var(--rs-line)]">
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
