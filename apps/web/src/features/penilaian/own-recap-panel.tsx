"use client";

import {
	CaretDown,
	ChartBar,
	ClockCounterClockwise,
	DownloadSimple,
	Info,
	Printer,
	Warning,
} from "@phosphor-icons/react";
import { ActionMenu } from "@resora/ui/components/action-menu";
import { Badge } from "@resora/ui/components/badge";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ProgressBar } from "@resora/ui/components/gauge";
import { LoadingBar } from "@resora/ui/components/loading-bar";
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
import { downloadCsv } from "@/lib/download";
import { notify } from "@/lib/notify";
import { positionBonusLabel } from "@/lib/position-bonus";
import { trpc } from "@/utils/trpc";
import {
	FeedbackGroupSection,
	groupFeedback,
	PeerFeedbackList,
} from "./peer-feedback";
import { penilaianErrorMessage } from "./penilaian-errors";

export interface OwnRecapPanelProps {
	evaluationPeriodId: string;
	/** Pemilih periode, ditaruh di dalam kartu rekap (bukan di atas halaman). */
	periodControl?: React.ReactNode;
	/** Tampilkan badge status di kepala kartu (header halaman biasanya sudah memuatnya). */
	showStatus?: boolean;
}

type EventCategory = "ANNUAL" | "MONTHLY" | "WEEKLY";

const CATEGORY_LABEL: Record<EventCategory, string> = {
	ANNUAL: "Tahunan",
	MONTHLY: "Bulanan",
	WEEKLY: "Mingguan",
};

const EVENT_PREVIEW_LIMIT = 6;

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

function Disclosure({
	title,
	summary,
	open,
	onToggle,
	testId,
	children,
}: {
	title: string;
	summary: string;
	open: boolean;
	onToggle: () => void;
	testId: string;
	children: React.ReactNode;
}) {
	return (
		<div className="border-[var(--rs-line)] border-t first:border-t-0">
			<button
				type="button"
				className="rs-row-bleed flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left"
				aria-expanded={open}
				onClick={onToggle}
			>
				<span className="rs-text-item min-w-0 flex-1 text-[var(--rs-ink)]">
					{title}
				</span>
				<span className="rs-text-meta rs-tabular shrink-0 text-[var(--rs-ink-muted)]">
					{summary}
				</span>
				<CaretDown
					size={16}
					className={cn(
						"shrink-0 text-[var(--rs-ink-muted)] transition-transform duration-[var(--rs-dur-fast)]",
						open && "rotate-180",
					)}
					aria-hidden="true"
				/>
			</button>
			{open && (
				<div className="pb-4" data-testid={testId}>
					{children}
				</div>
			)}
		</div>
	);
}

export function OwnRecapPanel({
	evaluationPeriodId,
	periodControl,
	showStatus = true,
}: OwnRecapPanelProps) {
	const queryClient = useQueryClient();
	const [exporting, setExporting] = React.useState(false);
	const [historyOpen, setHistoryOpen] = React.useState(false);
	const [feedbackOpen, setFeedbackOpen] = React.useState(false);
	const [methodOpen, setMethodOpen] = React.useState(false);
	const [allEvents, setAllEvents] = React.useState(false);
	const [notesOpen, setNotesOpen] = React.useState(false);
	const [detail, setDetail] = React.useState<
		"events" | "dept" | "feedback" | null
	>(null);
	const toggleDetail = (key: "events" | "dept" | "feedback") =>
		setDetail((current) => (current === key ? null : key));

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
					<LoadingBar label="Memuat rekap nilaimu" />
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
	const isFinalTotal = recap.totalWeightedScore !== null;
	// Terkunci tanpa data lengkap: tidak ada total resmi (Pedoman §10.3).
	const isLockedIncomplete = !isProvisional && !isFinalTotal;
	const headlineScore = isFinalTotal
		? recap.totalWeightedScore
		: recap.knownWeightedPartial;
	const pctOf = (w: number) => Math.round(w * 100);

	const events = recap.detailed.eventHistory;
	const eventCount = (category: EventCategory) =>
		events.filter((evt) => evt.category === category).length;
	const quarterCount = recap.detailed.departmentQuarters.length;

	// Bobot = pengali per kegiatan / triwulan, bukan porsi dari 100 (PRD §5.2–5.4).
	// Total sengaja tidak dibatasi 100, jadi batang menunjukkan kontribusi
	// terhadap total, bukan kemajuan menuju batas maksimum.
	const components = [
		{
			key: "annual",
			label: "Event Tahunan",
			basis: `${eventCount("ANNUAL")} kegiatan × ${pctOf(weights.annual)}%`,
			weighted: recap.annualWeighted,
		},
		{
			key: "monthly",
			label: "Event Bulanan",
			basis: `${eventCount("MONTHLY")} kegiatan × ${pctOf(weights.monthly)}%`,
			weighted: recap.monthlyWeighted,
		},
		{
			key: "weekly",
			label: "Event Mingguan",
			basis: `${eventCount("WEEKLY")} kegiatan × ${pctOf(weights.weekly)}%`,
			weighted: recap.weeklyWeighted,
		},
		{
			key: "department",
			label: "Penilaian Departemen",
			basis: `${quarterCount} triwulan × ${pctOf(weights.department)}%`,
			weighted: recap.departmentWeighted,
		},
		{
			key: "gform",
			label: "GForm SR & Maba",
			basis: `rata-rata siklus × ${pctOf(weights.gform)}%`,
			weighted: recap.gformWeighted,
		},
		{
			key: "bonus",
			label: "Bonus jabatan",
			basis: recap.positionBonuses.length
				? recap.positionBonuses.map(positionBonusLabel).join(" · ")
				: "PIC dan Kadiv setelah event utama selesai",
			weighted: recap.positionBonus,
		},
	];
	const knownTotal = components.reduce((sum, c) => sum + (c.weighted ?? 0), 0);
	const COMPONENT_COLORS: Record<string, string> = {
		annual: "var(--rs-nav-active-fg)",
		monthly: "var(--rs-accent)",
		weekly: "var(--rs-raw-indigo-500)",
		department: "var(--rs-raw-mint-500)",
		gform: "var(--rs-ink-muted)",
		bonus: "var(--rs-raw-amber-300)",
	};
	const componentRows = components.map((item) => ({
		...item,
		color: COMPONENT_COLORS[item.key] ?? "var(--rs-ink-muted)",
		share:
			item.weighted !== null && knownTotal > 0
				? Math.round((item.weighted / knownTotal) * 100)
				: 0,
	}));
	const topComponent =
		knownTotal > 0
			? componentRows.reduce((best, c) =>
					(c.weighted ?? 0) > (best.weighted ?? 0) ? c : best,
				)
			: null;

	const notes = [
		...data.warnings,
		...(data.uncategorizedEvents.length > 0
			? [
					`${data.uncategorizedEvents.length} kegiatan belum berkategori sehingga belum masuk hitungan.`,
				]
			: []),
	];

	const comments = commentsQuery.data ?? [];
	const feedbackGroups = groupFeedback(comments);

	const visibleEvents = allEvents
		? events
		: events.slice(0, EVENT_PREVIEW_LIMIT);
	const quarters = recap.detailed.departmentQuarters;
	const aspects = [
		{ label: "Komitmen", pick: (q: (typeof quarters)[number]) => q.commitment },
		{ label: "Teamwork", pick: (q: (typeof quarters)[number]) => q.teamwork },
		{
			label: "Komunikasi",
			pick: (q: (typeof quarters)[number]) => q.communication,
		},
		{
			label: "Kontribusi",
			pick: (q: (typeof quarters)[number]) => q.contribution,
		},
	];

	return (
		<div
			className="flex flex-col @min-[720px]:gap-5 gap-4"
			data-testid="penilaian-recap-panel"
		>
			{/* 1. Hero: angka → proporsi → asal tiap komponen; nilai terpisah di samping. */}
			<div className="grid @min-[900px]:grid-cols-[minmax(0,1fr)_20rem] grid-cols-[minmax(0,1fr)] items-start @min-[720px]:gap-5 gap-4">
				<Card as="section" aria-label="Ringkasan nilai pribadi" wash="amber">
					<CardBody className="flex flex-col gap-5">
						{periodControl && (
							<div className="print:hidden">{periodControl}</div>
						)}
						<div className="flex items-center justify-between gap-2">
							<div className="flex min-w-0 flex-wrap items-center gap-2">
								<h2 className="rs-text-label text-[var(--rs-ink-muted)]">
									Nilai saya
								</h2>
								<Badge
									tone={data.completionPercentage < 100 ? "warning" : "success"}
									data-testid="recap-completion-text"
								>
									Data {Math.round(data.completionPercentage)}% lengkap
								</Badge>
								{showStatus && (
									<Badge
										tone={isProvisional ? "warning" : "success"}
										data-testid="recap-status-badge"
									>
										{isProvisional ? "Sementara" : "Terkunci"}
									</Badge>
								)}
							</div>
							<div className="print:hidden">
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
						</div>

						<div className="flex flex-col gap-1">
							<p className="rs-text-caption text-[var(--rs-ink-muted)]">
								{isFinalTotal || isLockedIncomplete
									? "Total nilai berbobot"
									: "Nilai berbobot sementara"}
							</p>
							<p
								className="rs-text-stat rs-tabular text-[var(--rs-ink)]"
								data-testid="recap-headline-score"
							>
								{isLockedIncomplete
									? "Belum lengkap"
									: formatScore(headlineScore)}
							</p>
							{isLockedIncomplete && (
								<p className="rs-text-support text-[var(--rs-ink-muted)]">
									Periode dikunci sebelum semua nilaimu masuk, jadi belum ada
									total resmi. Hubungi HCO bila perlu revisi.
								</p>
							)}
							{topComponent && !isLockedIncomplete && (
								<p className="rs-text-support text-[var(--rs-ink-muted)]">
									Terbesar:{" "}
									<strong className="text-[var(--rs-ink)]">
										{topComponent.label}
									</strong>{" "}
									· {formatScore(topComponent.weighted)} poin (
									{topComponent.share}%)
								</p>
							)}
						</div>

						{knownTotal > 0 && (
							<div
								className="flex h-3 w-full gap-0.5 overflow-hidden rounded-rs-full"
								role="img"
								aria-label={`Proporsi kontribusi: ${componentRows
									.map((c) => `${c.label} ${c.share}%`)
									.join(", ")}`}
							>
								{componentRows
									.filter((c) => c.share > 0)
									.map((c) => (
										<span
											key={c.key}
											className="h-full min-w-1"
											style={{ width: `${c.share}%`, background: c.color }}
										/>
									))}
							</div>
						)}

						<div className="flex flex-col border-[var(--rs-line)] border-t pt-1">
							<ul className="flex flex-col">
								{componentRows.map((item) => (
									<li
										key={item.key}
										className="flex min-h-14 items-center gap-3 border-[var(--rs-line)] border-t py-2 first:border-t-0"
										data-testid={`recap-component-${item.key}`}
									>
										<span
											aria-hidden="true"
											className="size-2.5 shrink-0 rounded-rs-full"
											style={{ background: item.color }}
										/>
										<div className="min-w-0 flex-1">
											<p className="rs-text-item text-[var(--rs-ink)]">
												{item.label}
											</p>
											<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
												{item.weighted === null
													? "Belum ada nilai"
													: item.basis}
											</p>
										</div>
										<div className="shrink-0 text-right">
											<p className="rs-text-card-title rs-tabular text-[var(--rs-ink)]">
												{formatScore(item.weighted)}
											</p>
											{item.weighted !== null && (
												<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
													{item.share}%
												</p>
											)}
										</div>
									</li>
								))}
							</ul>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="mt-1 self-start"
								trailingIcon={
									<CaretDown
										size={16}
										className={cn(
											"transition-transform duration-[var(--rs-dur-fast)]",
											methodOpen && "rotate-180",
										)}
									/>
								}
								aria-expanded={methodOpen}
								onClick={() => setMethodOpen((open) => !open)}
								data-testid="recap-method-toggle"
							>
								Cara menghitung
							</Button>
							{methodOpen && (
								<div
									className="flex gap-3 rounded-rs-md bg-[var(--rs-glass-bg-thick)] p-3.5 shadow-[var(--rs-glass-highlight),var(--rs-shadow-1)]"
									data-testid="recap-method"
								>
									<Info
										size={20}
										className="mt-0.5 shrink-0 text-[var(--rs-brand-ink)]"
										aria-hidden="true"
									/>
									<div className="flex min-w-0 flex-col gap-1.5">
										<p className="rs-text-support text-[var(--rs-ink)]">
											Setiap kegiatan dinilai dari rata-rata empat indikator
											(Komitmen, Teamwork, Komunikasi, Kontribusi), lalu
											dikalikan pengalinya. Nilai berbobot semua kegiatan
											dijumlahkan, bukan dirata-rata.
										</p>
										<p className="rs-text-support text-[var(--rs-ink)]">
											Bonus jabatan ditambahkan apa adanya, sekali per
											kepanitiaan.
										</p>
										<p className="rs-text-meta text-[var(--rs-ink-muted)]">
											Pengali (25%, 10%, 10%, 25%, 50%) berlaku{" "}
											<strong>per kegiatan atau per triwulan</strong>, bukan
											bagian dari 100%. Karena itu jumlah pengali bisa melewati
											100% dan total nilai tidak dibatasi 100. Konfigurasi
											periode ini v{data.configVersion ?? period.configVersion}.
										</p>
									</div>
								</div>
							)}
						</div>
					</CardBody>
				</Card>

				<Card as="section" aria-label="Nilai di luar nilai berbobot">
					<CardHeader title="Di luar nilai berbobot" />
					<CardBody className="pt-0">
						<dl className="flex flex-col">
							{[
								{
									label: "Poin kehadiran",
									value: String(recap.attendancePointsTotal),
									testId: "recap-attendance-points",
								},
								{
									label: "Evaluasi eksternal",
									value: formatScore(recap.externalScoreAverage),
								},
							].map((row) => (
								<div
									key={row.label}
									className="flex min-h-14 items-center justify-between gap-3 border-[var(--rs-line)] border-t py-2 first:border-t-0"
								>
									<dt className="rs-text-body text-[var(--rs-ink-muted)]">
										{row.label}
									</dt>
									<dd
										className="rs-text-section rs-tabular text-[var(--rs-ink)]"
										data-testid={row.testId}
									>
										{row.value}
									</dd>
								</div>
							))}
						</dl>
					</CardBody>
				</Card>
			</div>

			{/* 2. Catatan kelengkapan: satu baris, rincian dibuka bila perlu. */}
			{notes.length > 0 && (
				<Card
					as="section"
					aria-label="Catatan kelengkapan periode"
					data-testid="recap-warnings-card"
				>
					<CardBody className="flex flex-col gap-2">
						<button
							type="button"
							className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
							aria-expanded={notesOpen}
							onClick={() => setNotesOpen((open) => !open)}
						>
							<Warning
								size={20}
								weight="fill"
								className="shrink-0 text-[var(--rs-warning-ink)]"
								aria-hidden="true"
							/>
							<span className="rs-text-item min-w-0 flex-1 text-[var(--rs-ink)]">
								{notes.length} catatan kelengkapan
							</span>
							<CaretDown
								size={16}
								className={cn(
									"shrink-0 text-[var(--rs-ink-muted)] transition-transform duration-[var(--rs-dur-fast)]",
									notesOpen && "rotate-180",
								)}
								aria-hidden="true"
							/>
						</button>
						{notesOpen && (
							<ul className="flex flex-col gap-1.5">
								{notes.map((note) => (
									<li
										key={note}
										className="rs-text-support text-[var(--rs-ink-muted)]"
									>
										• {note}
									</li>
								))}
							</ul>
						)}
					</CardBody>
				</Card>
			)}

			{/* 3. Rincian: tertutup dulu agar halaman tidak penuh angka. */}
			<Card as="section" aria-label="Rincian nilai">
				<CardBody className="flex flex-col py-1">
					{events.length > 0 && (
						<Disclosure
							title="Nilai per kegiatan"
							summary={`${events.length} kegiatan`}
							open={detail === "events"}
							onToggle={() => toggleDetail("events")}
							testId="recap-event-cards"
						>
							<div className="flex flex-col gap-2">
								<div className="@min-[720px]:block hidden">
									<Table bare>
										<TableHeader>
											<TableRow>
												<TableHead>Kegiatan</TableHead>
												<TableHead>Kategori</TableHead>
												<TableHead className="text-right">Penilai</TableHead>
												<TableHead className="text-right">Rata-rata</TableHead>
												<TableHead className="text-right">Berbobot</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{visibleEvents.map((evt) => (
												<TableRow key={evt.periodEventId}>
													<TableCell>
														<span className="rs-text-item">{evt.title}</span>
													</TableCell>
													<TableCell>
														<span className="rs-text-meta text-[var(--rs-ink-muted)]">
															{CATEGORY_LABEL[evt.category]} · ×
															{pctOf(evt.weight)}%
														</span>
													</TableCell>
													<TableCell numeric>
														<span
															className={cn(
																"rs-text-meta",
																!evt.isComplete &&
																	"text-[var(--rs-warning-ink)]",
															)}
														>
															{evt.submittedEvaluators}/{evt.expectedEvaluators}
															{evt.isComplete ? "" : " · berjalan"}
														</span>
													</TableCell>
													<TableCell numeric>
														{formatScore(evt.rawAverage)}
													</TableCell>
													<TableCell numeric>
														<strong>{formatScore(evt.weightedScore)}</strong>
													</TableCell>
												</TableRow>
											))}
										</TableBody>
									</Table>
								</div>
								<ul className="flex @min-[720px]:hidden flex-col">
									{visibleEvents.map((evt) => (
										<li
											key={evt.periodEventId}
											className="rs-row-bleed flex min-h-14 items-center gap-3 border-[var(--rs-line)] border-t py-2 first:border-t-0"
										>
											<div className="min-w-0 flex-1">
												<p className="rs-text-item truncate text-[var(--rs-ink)]">
													{evt.title}
												</p>
												<p
													className={cn(
														"rs-text-meta rs-tabular truncate",
														evt.isComplete
															? "text-[var(--rs-ink-muted)]"
															: "text-[var(--rs-warning-ink)]",
													)}
												>
													{CATEGORY_LABEL[evt.category]} · penilai{" "}
													{evt.submittedEvaluators}/{evt.expectedEvaluators}
													{evt.isComplete ? "" : " · berjalan"}
												</p>
											</div>
											<div className="shrink-0 text-right">
												<p className="rs-text-item rs-tabular text-[var(--rs-ink)]">
													{formatScore(evt.weightedScore)}
												</p>
												<p className="rs-text-caption rs-tabular text-[var(--rs-ink-muted)]">
													rata-rata {formatScore(evt.rawAverage)}
												</p>
											</div>
										</li>
									))}
								</ul>
								{events.length > EVENT_PREVIEW_LIMIT && (
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="self-start"
										onClick={() => setAllEvents((open) => !open)}
									>
										{allEvents
											? "Ringkas daftar"
											: `Lihat ${events.length - EVENT_PREVIEW_LIMIT} kegiatan lainnya`}
									</Button>
								)}
							</div>
						</Disclosure>
					)}
					{quarters.length > 0 && (
						<Disclosure
							title="Penilaian departemen per triwulan"
							summary={`${quarters.length} triwulan`}
							open={detail === "dept"}
							onToggle={() => toggleDetail("dept")}
							testId="recap-department-cards"
						>
							<Table bare>
								<TableHeader>
									<TableRow>
										<TableHead>Aspek</TableHead>
										{quarters.map((q) => (
											<TableHead key={q.quarterNumber} className="text-right">
												TW {q.quarterNumber}
											</TableHead>
										))}
									</TableRow>
								</TableHeader>
								<TableBody>
									{aspects.map((aspect) => (
										<TableRow key={aspect.label}>
											<TableCell>
												<span className="rs-text-item">{aspect.label}</span>
											</TableCell>
											{quarters.map((q) => {
												const value = aspect.pick(q);
												return (
													<TableCell key={q.quarterNumber} numeric>
														<div className="ml-auto flex w-24 flex-col items-end gap-1">
															<span>{formatScore(value)}</span>
															<ProgressBar
																value={value ?? 0}
																ariaLabel={`${aspect.label} triwulan ${q.quarterNumber}`}
															/>
														</div>
													</TableCell>
												);
											})}
										</TableRow>
									))}
									<TableRow>
										<TableCell>
											<span className="rs-text-item">Rata-rata</span>
										</TableCell>
										{quarters.map((q) => (
											<TableCell key={q.quarterNumber} numeric>
												<strong>{formatScore(q.rawAverage)}</strong>
											</TableCell>
										))}
									</TableRow>
								</TableBody>
							</Table>
						</Disclosure>
					)}
					<Disclosure
						title="Masukan untukku"
						summary={
							comments.length > 0
								? `${comments.length} masukan · anonim`
								: "Belum ada"
						}
						open={detail === "feedback"}
						onToggle={() => toggleDetail("feedback")}
						testId="recap-feedback"
					>
						{commentsQuery.isLoading ? (
							<div className="flex flex-col gap-3">
								<LoadingBar label="Memuat masukan untukmu" />
								<SkeletonRow />
							</div>
						) : commentsQuery.isError ? (
							<p
								className="rs-text-support text-[var(--rs-danger-ink)]"
								role="alert"
							>
								Masukan belum bisa dimuat. Muat ulang halaman untuk mencoba
								lagi.
							</p>
						) : comments.length === 0 ? (
							<p className="rs-text-support text-[var(--rs-ink-muted)]">
								Belum ada masukan tertulis. Masukan anonim dari penilai akan
								tampil di sini.
							</p>
						) : (
							<div className="flex flex-col gap-4">
								{feedbackGroups.slice(0, 2).map((group) => (
									<FeedbackGroupSection key={group.key} group={group} />
								))}
								{(feedbackGroups.length > 2 ||
									feedbackGroups.some((g) => g.items.length > 2)) && (
									<Button
										type="button"
										variant="ghost"
										size="sm"
										className="self-start"
										data-testid="peer-feedback-open"
										onClick={() => setFeedbackOpen(true)}
									>
										Lihat semua masukan ({comments.length})
									</Button>
								)}
							</div>
						)}
					</Disclosure>
				</CardBody>
			</Card>

			<Sheet
				open={feedbackOpen}
				onOpenChange={setFeedbackOpen}
				side="right"
				title="Masukan untukku"
				description={period.name}
			>
				<PeerFeedbackList items={comments} />
			</Sheet>

			<Sheet
				open={historyOpen}
				onOpenChange={setHistoryOpen}
				side="compact"
				title="Riwayat versi konfigurasi"
				description={`Periode ${period.name} saat ini menggunakan konfigurasi v${data.configVersion ?? period.configVersion}.`}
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
