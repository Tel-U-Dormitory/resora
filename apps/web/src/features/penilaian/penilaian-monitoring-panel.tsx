"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	ArrowLeft,
	CalendarCheck2,
	Check,
	CheckCircle2,
	ChevronDown,
	ChevronRight,
	ClipboardCheck,
	FileText,
	Lock,
	Plus,
	RefreshCw,
	RotateCcw,
	Search,
	Settings2,
	Tag,
	Upload,
	Users,
} from "lucide-react";
import { useState } from "react";
import {
	ListGroup,
	ListMessage,
	ListRow,
	ListSkeleton,
	SectionLabel,
	StatusDot,
	type Tone,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { trpc } from "@/utils/trpc";
import {
	CreatePeriodSheet,
	FinalizeOrRevisionSheet,
	PeriodConfigSheet,
	type PeriodSummary,
} from "./penilaian-admin-panel";
import {
	DataCard,
	InfoTip,
	MissingComponentsList,
	PenilaianCallout,
	PenilaianStack,
	PenilaianSurface,
	StatCard,
} from "./penilaian-shared";
import {
	formatPeriodDisplayName,
	formatPeriodStatusLabel,
	penilaianErrorMessage,
} from "./penilaian-ui";

export type MonitoringTarget = "instruments" | "points" | "analytics";
export type InstrumentSubtab =
	| "event"
	| "forms"
	| "sheets"
	| "import"
	| "setup";

type SheetId = "events" | "department" | "gform" | "incomplete" | null;

const dateFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" });

const categoryShort: Record<string, string> = {
	ANNUAL: "Tahunan",
	MONTHLY: "Bulanan",
	WEEKLY: "Mingguan",
};

function percent(done: number, total: number) {
	return total > 0 ? Math.round((done / total) * 100) : 0;
}

function PersonRow({
	name,
	nim,
	detail,
	meta,
}: {
	name: string;
	nim: string;
	detail: string;
	meta?: string;
}) {
	return (
		<ListRow
			title={name}
			supporting={[nim, detail].filter(Boolean).join(" · ")}
			meta={meta}
		/>
	);
}

export function PenilaianMonitoringPanel({
	period,
	canManageGovernance,
	onOpenSchedule,
	onPeriodCreated,
	onNavigate,
}: {
	period: PeriodSummary;
	canManageGovernance: boolean;
	onOpenSchedule: () => void;
	onPeriodCreated: (periodId: string) => void;
	onNavigate: (target: MonitoringTarget, sub?: InstrumentSubtab) => void;
}) {
	const [sheet, setSheet] = useState<SheetId>(null);
	const [eventId, setEventId] = useState<string | null>(null);
	const [incompleteSearch, setIncompleteSearch] = useState("");
	const [incompleteDept, setIncompleteDept] = useState("");
	const [expandedIncompleteIds, setExpandedIncompleteIds] = useState<
		Record<string, boolean>
	>({});
	const [createOpen, setCreateOpen] = useState(false);
	const [configOpen, setConfigOpen] = useState(false);
	const [finalizeOpen, setFinalizeOpen] = useState(false);

	const query = useQuery({
		...trpc.penilaian.monitoring.queryOptions({
			evaluationPeriodId: period.id,
		}),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const completenessQuery = useQuery({
		...trpc.penilaian.completenessStatus.queryOptions({
			evaluationPeriodId: period.id,
		}),
		enabled: sheet === "incomplete",
		retry: false,
		meta: { errorHandledLocally: true },
	});

	if (query.isLoading) {
		return <ListSkeleton rows={5} label="Memuat pemantauan penilaian…" />;
	}
	if (query.error || !query.data) {
		return (
			<ListMessage
				alert
				title="Pemantauan gagal dimuat"
				description={penilaianErrorMessage(query.error)}
				action={
					<Button
						type="button"
						size="sm"
						variant="outline"
						leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
						onClick={() => void query.refetch()}
					>
						Coba lagi
					</Button>
				}
			/>
		);
	}

	const data = query.data;
	const isFinal = data.period.status === "FINAL";
	const isReady = data.readinessStatus === "SIAP_DIFINALISASI";
	const progressPct = percent(data.assessedCount, data.totalRosterCount);
	const unassessedCount = Math.max(
		0,
		data.totalRosterCount - data.assessedCount,
	);

	const endedEvents = data.events.filter((event) => event.eventEnded);
	const upcomingEvents = data.events.length - endedEvents.length;
	const eventExpected = endedEvents.reduce((n, e) => n + e.expectedPairs, 0);
	const eventSubmitted = endedEvents.reduce((n, e) => n + e.submittedPairs, 0);
	const eventPct = percent(eventSubmitted, eventExpected);
	const eventsDone =
		data.events.length > 0 &&
		upcomingEvents === 0 &&
		eventSubmitted >= eventExpected;
	const dept = data.department;
	const gform = data.gform;
	const selectedEvent = data.events.find((e) => e.periodEventId === eventId);

	const completion = (done: boolean): { tone: Tone; label: string } =>
		done
			? { tone: "success", label: "Lengkap" }
			: isFinal
				? { tone: "neutral", label: "Tidak lengkap" }
				: { tone: "warning", label: "Berjalan" };

	const steps: Array<{
		key: string;
		title: string;
		supporting: string;
		status: { tone: Tone; label: string };
		onClick: () => void;
	}> = [
		{
			key: "period",
			title: "Periode & jadwal",
			supporting: `${formatPeriodDisplayName(data.period.name)} · ${formatPeriodStatusLabel(data.period.status)} v${data.period.version}`,
			status: isFinal
				? { tone: "success", label: "Final" }
				: { tone: "info", label: "Berjalan" },
			onClick: () =>
				canManageGovernance ? setConfigOpen(true) : onOpenSchedule(),
		},
		{
			key: "categorize",
			title: "Kategorikan event SR",
			supporting:
				data.uncategorizedEventCount > 0
					? `${data.uncategorizedEventCount} event belum dikategorikan · ${data.events.length} sudah masuk`
					: `${data.events.length} event sudah masuk penilaian`,
			status: isFinal
				? { tone: "neutral", label: "Terkunci" }
				: data.uncategorizedEventCount > 0
					? { tone: "warning", label: "Perlu tindakan" }
					: { tone: "success", label: "Beres" },
			onClick: () => onNavigate("instruments", "event"),
		},
		{
			key: "events",
			title: "Penilaian rekan event",
			supporting:
				data.events.length === 0
					? "Belum ada event dalam periode ini"
					: `${eventSubmitted}/${eventExpected} penilaian masuk (${eventPct}%)${upcomingEvents ? ` · ${upcomingEvents} event belum selesai` : ""}`,
			status:
				data.events.length === 0
					? { tone: "neutral", label: "Kosong" }
					: completion(eventsDone),
			onClick: () => {
				setEventId(null);
				setSheet("events");
			},
		},
		{
			key: "department",
			title: "Penilaian departemen (25%)",
			supporting: `${dept.evaluatedCount}/${dept.targetCount} SR dinilai · ${dept.pendingEvaluators.length} penilai belum selesai`,
			status: completion(dept.evaluatedCount >= dept.targetCount),
			onClick: () => setSheet("department"),
		},
		{
			key: "gform",
			title: "Formulir / GForm segedung (50%)",
			supporting: `${gform.evaluatedCount}/${gform.targetCount} SR sudah punya nilai formulir`,
			status: completion(gform.evaluatedCount >= gform.targetCount),
			onClick: () => setSheet("gform"),
		},
	];

	const allIncomplete = completenessQuery.data?.incompleteMembers ?? [];
	const incompleteDepartments = Array.from(
		new Set(allIncomplete.map((m) => m.departmentCode).filter(Boolean)),
	).sort();
	const incompleteNeedle = incompleteSearch.trim().toLowerCase();
	const filteredIncomplete = allIncomplete.filter((m) => {
		if (incompleteDept && m.departmentCode !== incompleteDept) return false;
		if (
			incompleteNeedle &&
			!(
				m.name.toLowerCase().includes(incompleteNeedle) ||
				m.nim.toLowerCase().includes(incompleteNeedle) ||
				m.departmentCode.toLowerCase().includes(incompleteNeedle)
			)
		) {
			return false;
		}
		return true;
	});
	const allVisibleExpanded =
		filteredIncomplete.length > 0 &&
		filteredIncomplete.every((m) => Boolean(expandedIncompleteIds[m.userId]));

	const toggleIncompleteMember = (userId: string) => {
		setExpandedIncompleteIds((prev) => ({
			...prev,
			[userId]: !prev[userId],
		}));
	};

	const toggleAllIncomplete = () => {
		if (allVisibleExpanded) {
			setExpandedIncompleteIds({});
			return;
		}
		const next: Record<string, boolean> = {};
		for (const member of filteredIncomplete) next[member.userId] = true;
		setExpandedIncompleteIds(next);
	};

	return (
		<PenilaianStack>
			{!isFinal && (data.periodBlockers?.length ?? 0) > 0 && (
				<PenilaianCallout
					tone="warning"
					title="Periode belum bisa difinalisasi"
				>
					<ul className="list-disc space-y-1 pl-5">
						{data.periodBlockers?.map((blocker) => (
							<li key={blocker}>{blocker}</li>
						))}
					</ul>
				</PenilaianCallout>
			)}
			{/* Top 4 MaterialM pastel KPI cards */}
			{/* Phones skip the KPI grid: the workflow steps below carry the same numbers */}
			<div className="n-stat-grid max-md:hidden!">
				<StatCard
					tone="primary"
					icon={<ClipboardCheck aria-hidden="true" />}
					value={data.assessedCount}
					unit={`/ ${data.totalRosterCount} SR`}
					label="Kelengkapan Periode"
					hint={`${progressPct}% siap difinalisasi`}
				/>
				<StatCard
					tone="info"
					icon={<CalendarCheck2 aria-hidden="true" />}
					value={`${eventPct}%`}
					unit={`${data.events.length} event`}
					label="Penilaian Event"
					hint={
						data.uncategorizedEventCount > 0
							? `${data.uncategorizedEventCount} belum dikategorikan`
							: "Semua event terkategori"
					}
				/>
				<StatCard
					tone="accent"
					icon={<Users aria-hidden="true" />}
					value={dept.evaluatedCount}
					unit={`/ ${dept.targetCount} SR`}
					label="Departemen (25%)"
					hint={`${dept.pendingEvaluators.length} penilai tertunda`}
				/>
				<StatCard
					tone="success"
					icon={<FileText aria-hidden="true" />}
					value={gform.evaluatedCount}
					unit={`/ ${gform.targetCount} SR`}
					label="Formulir (50%)"
					hint={`${gform.missingTargets.length} belum dinilai`}
				/>
			</div>

			{/* 2-column desktop workspace: Left = 5 ordered workflow steps, Right = Readiness & Governance */}
			<div className="grid grid-cols-1 items-start gap-3 md:gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
				<DataCard
					title="Alur Kerja Periode"
					tip="Kerjakan berurutan dari langkah 1 sampai 5. Klik tiap langkah untuk melihat penilai yang belum selesai atau membuka pengaturannya."
				>
					<ol className="divide-y divide-border border-border border-t">
						{steps.map((step, index) => {
							const stepToneClass =
								step.status.tone === "success"
									? "bg-[var(--success-tint)] text-success"
									: step.status.tone === "warning"
										? "bg-[var(--warning-tint)] text-warning"
										: "bg-primary-tint text-primary-text";
							return (
								<li key={step.key}>
									<button
										type="button"
										onClick={step.onClick}
										className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left transition-colors hover:bg-surface-hover active:bg-surface-subtle sm:px-5 md:gap-3.5 md:py-3.5"
									>
										<span
											className={`grid size-8 shrink-0 place-items-center rounded-xl font-bold text-label tabular-nums ${stepToneClass}`}
										>
											{step.status.tone === "success" ? (
												<>
													<Check
														className="size-4 md:hidden"
														aria-hidden="true"
													/>
													<span className="max-md:hidden">{index + 1}</span>
												</>
											) : (
												index + 1
											)}
										</span>
										<div className="min-w-0 flex-1 md:space-y-0.5">
											<p className="font-semibold text-foreground text-label md:text-subtitle">
												{step.title}
											</p>
											<p className="font-normal text-caption text-text-secondary">
												{/* Phones: status reads inline so the text keeps the full row width */}
												<span
													className={cn(
														"font-semibold md:hidden",
														step.status.tone === "success"
															? "sr-only"
															: step.status.tone === "warning"
																? "text-warning"
																: "text-foreground",
													)}
												>
													{step.status.label} ·{" "}
												</span>
												{step.supporting}
											</p>
										</div>
										<div className="flex shrink-0 items-center gap-2">
											<span className="max-md:hidden">
												<StatusDot tone={step.status.tone}>
													{step.status.label}
												</StatusDot>
											</span>
											<ChevronRight
												className="size-4 text-text-secondary opacity-60"
												aria-hidden="true"
											/>
										</div>
									</button>
								</li>
							);
						})}
					</ol>
				</DataCard>

				<PenilaianSurface className="space-y-3 max-md:order-first md:space-y-4">
					<div className="flex items-center justify-between gap-2">
						<div className="flex items-center gap-1.5">
							<h2 className="text-foreground text-subtitle">
								Kesiapan Finalisasi
							</h2>
							<InfoTip
								label="Info kesiapan finalisasi"
								content="Finalisasi dibuka setelah seluruh SR aktif memiliki semua komponen wajib. Penilai yang belum mengisi hanya dicatat untuk tindak lanjut, tidak otomatis bernilai 0."
							/>
						</div>
						<StatusDot
							tone={isFinal ? "success" : isReady ? "success" : "warning"}
						>
							{isFinal ? "Final" : isReady ? "Siap" : "Belum siap"}
						</StatusDot>
					</div>

					<div className="space-y-2 md:rounded-xl md:bg-surface-subtle md:p-3.5">
						<div className="flex items-baseline justify-between gap-2">
							<span className="text-caption text-text-secondary">
								SR lengkap
							</span>
							<span className="font-bold text-foreground text-subtitle tabular-nums">
								{data.assessedCount} / {data.totalRosterCount} ({progressPct}%)
							</span>
						</div>
						<div
							role="progressbar"
							aria-label="Kelengkapan penilaian SR"
							aria-valuemin={0}
							aria-valuemax={data.totalRosterCount}
							aria-valuenow={data.assessedCount}
							className="h-2 overflow-hidden rounded-full bg-[var(--chart-track)]"
						>
							<div
								className="h-full rounded-full bg-primary transition-[width]"
								style={{ width: `${progressPct}%` }}
							/>
						</div>
					</div>

					{/* Primary action */}
					<div className="flex flex-col gap-2">
						{isFinal ? (
							canManageGovernance ? (
								<Button
									type="button"
									variant="outline"
									fullWidth
									leftIcon={<RotateCcw className="size-4" aria-hidden="true" />}
									onClick={() => setFinalizeOpen(true)}
								>
									Buka Revisi (v{data.period.version + 1})
								</Button>
							) : (
								<Button
									type="button"
									variant="outline"
									fullWidth
									leftIcon={<Lock className="size-4" aria-hidden="true" />}
									onClick={() => onNavigate("analytics")}
								>
									Lihat Hasil Final
								</Button>
							)
						) : isReady && canManageGovernance ? (
							<Button
								type="button"
								fullWidth
								leftIcon={
									<CheckCircle2 className="size-4" aria-hidden="true" />
								}
								onClick={() => setFinalizeOpen(true)}
							>
								Finalisasi Periode Ini
							</Button>
						) : unassessedCount > 0 ? (
							<Button
								type="button"
								variant="tonal"
								fullWidth
								leftIcon={<Users className="size-4" aria-hidden="true" />}
								onClick={() => {
									setIncompleteSearch("");
									setIncompleteDept("");
									setExpandedIncompleteIds({});
									setSheet("incomplete");
								}}
							>
								Lihat {unassessedCount} SR Belum Lengkap
							</Button>
						) : null}

						{canManageGovernance && (
							<div className="hidden grid-cols-2 gap-2 pt-1 md:grid">
								<Button
									type="button"
									variant="outline"
									size="sm"
									leftIcon={<Settings2 className="size-4" aria-hidden="true" />}
									onClick={() => setConfigOpen(true)}
								>
									Pengaturan Periode
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									leftIcon={<Plus className="size-4" aria-hidden="true" />}
									onClick={() => setCreateOpen(true)}
								>
									Buat Periode Baru
								</Button>
							</div>
						)}
					</div>
				</PenilaianSurface>
			</div>

			{/* Sheet: Event peer evaluation progress */}
			<BottomSheet
				open={sheet === "events"}
				onOpenChange={(open) => {
					if (!open) setSheet(null);
				}}
				title={selectedEvent ? selectedEvent.title : "Penilaian Rekan Event"}
				description={
					selectedEvent
						? `${selectedEvent.submittedPairs}/${selectedEvent.expectedPairs} penilaian masuk · ${selectedEvent.participantCount} peserta SR`
						: "Pilih event untuk melihat peserta yang belum selesai menilai."
				}
				footer={
					selectedEvent ? (
						<Button
							type="button"
							variant="outline"
							size="lg"
							fullWidth
							leftIcon={<ArrowLeft className="size-4" aria-hidden="true" />}
							onClick={() => setEventId(null)}
						>
							Kembali ke Daftar Event
						</Button>
					) : undefined
				}
			>
				{selectedEvent ? (
					!selectedEvent.eventEnded ? (
						<PenilaianCallout tone="info">
							Event belum selesai. Penilaian dibuka setelah{" "}
							{dateFormatter.format(new Date(selectedEvent.endsAt))}.
						</PenilaianCallout>
					) : selectedEvent.pendingEvaluators.length === 0 ? (
						<ListMessage
							tone="success"
							title="Semua peserta sudah menilai"
							description="Tidak ada penilai yang tertunda pada event ini."
						/>
					) : (
						<ListGroup label="Peserta yang belum selesai menilai">
							{selectedEvent.pendingEvaluators.map((person) => (
								<PersonRow
									key={person.userId}
									name={person.name}
									nim={person.nim}
									detail={person.departmentCode}
									meta={`sisa ${person.remaining}`}
								/>
							))}
						</ListGroup>
					)
				) : data.events.length === 0 ? (
					<ListMessage
						title="Belum ada event"
						description="Kategorikan event SR agar masuk ke penilaian periode ini."
						action={
							<Button
								size="sm"
								leftIcon={<Tag className="size-3.5" aria-hidden="true" />}
								onClick={() => {
									setSheet(null);
									onNavigate("instruments", "event");
								}}
							>
								Kategorikan Event
							</Button>
						}
					/>
				) : (
					<ListGroup label="Event dalam periode">
						{data.events.map((event) => (
							<ListRow
								key={event.periodEventId}
								title={event.title}
								supporting={`${categoryShort[event.category] ?? event.category}${event.isMandatory ? " · Wajib" : ""} · ${event.eventEnded ? `${event.submittedPairs}/${event.expectedPairs} masuk` : `selesai ${dateFormatter.format(new Date(event.endsAt))}`}`}
								trailing={
									!event.eventEnded ? (
										<StatusDot tone="neutral">Belum dibuka</StatusDot>
									) : event.pendingEvaluators.length === 0 ? (
										<StatusDot tone="success">Lengkap</StatusDot>
									) : (
										<StatusDot tone="warning">
											{`${event.pendingEvaluators.length} belum`}
										</StatusDot>
									)
								}
								chevron
								onClick={() => setEventId(event.periodEventId)}
							/>
						))}
					</ListGroup>
				)}
			</BottomSheet>

			{/* Sheet: Department evaluation progress */}
			<BottomSheet
				open={sheet === "department"}
				onOpenChange={(open) => {
					if (!open) setSheet(null);
				}}
				title="Penilaian Departemen (25%)"
				description="Anggota dinilai Kadep-nya, Kadep dinilai Inti, anggota HCO dinilai Kadep HCO."
			>
				<div className="space-y-4">
					{dept.pendingEvaluators.length === 0 ? (
						<ListMessage
							tone="success"
							title="Tidak ada penilai tertunda"
							description="Semua Kadep dan Inti yang bertugas telah menyelesaikan penilaian."
						/>
					) : (
						<div className="space-y-2">
							<SectionLabel>
								Penilai belum selesai ({dept.pendingEvaluators.length})
							</SectionLabel>
							<ListGroup label="Penilai yang belum selesai">
								{dept.pendingEvaluators.map((person) => (
									<PersonRow
										key={person.userId}
										name={person.name}
										nim={person.nim}
										detail={`${person.departmentCode} · ${person.positionCode}`}
										meta={`sisa ${person.remaining}`}
									/>
								))}
							</ListGroup>
						</div>
					)}

					{dept.unassignedTargets.length > 0 && (
						<div className="space-y-2">
							<SectionLabel>
								Belum punya penilai aktif ({dept.unassignedTargets.length})
							</SectionLabel>
							<p className="px-1 font-normal text-caption text-text-secondary">
								Tidak ada Kadep atau Inti aktif yang berwenang menilai SR ini.
							</p>
							<ListGroup label="SR tanpa penilai departemen">
								{dept.unassignedTargets.map((person) => (
									<PersonRow
										key={person.userId}
										name={person.name}
										nim={person.nim}
										detail={`${person.departmentCode} · ${person.positionCode}`}
									/>
								))}
							</ListGroup>
						</div>
					)}
				</div>
			</BottomSheet>

			{/* Sheet: GForm / Formulir 50% progress */}
			<BottomSheet
				open={sheet === "gform"}
				onOpenChange={(open) => {
					if (!open) setSheet(null);
				}}
				title="Formulir / GForm Segedung (50%)"
				description="SR aktif yang belum memiliki nilai dari formulir atau impor CSV."
				footer={
					<div className="grid grid-cols-2 gap-2">
						<Button
							type="button"
							variant="outline"
							size="lg"
							leftIcon={<Upload className="size-4" aria-hidden="true" />}
							onClick={() => {
								setSheet(null);
								onNavigate("instruments", "import");
							}}
						>
							Impor CSV
						</Button>
						<Button
							type="button"
							size="lg"
							leftIcon={<FileText className="size-4" aria-hidden="true" />}
							onClick={() => {
								setSheet(null);
								onNavigate("instruments", "forms");
							}}
						>
							Buka Formulir
						</Button>
					</div>
				}
			>
				{gform.missingTargets.length === 0 ? (
					<ListMessage
						tone="success"
						title="Semua SR sudah memiliki nilai"
						description="Seluruh SR aktif telah menerima penilaian formulir."
					/>
				) : (
					<ListGroup label="SR yang belum dinilai lewat formulir">
						{gform.missingTargets.map((person) => (
							<PersonRow
								key={person.userId}
								name={person.name}
								nim={person.nim}
								detail={`${person.departmentCode}${person.buildingCode ? ` · Gedung ${person.buildingCode}` : ""}`}
							/>
						))}
					</ListGroup>
				)}
			</BottomSheet>

			{/* Sheet: Searchable & collapsible incomplete SR list */}
			<BottomSheet
				open={sheet === "incomplete"}
				onOpenChange={(open) => {
					if (!open) setSheet(null);
				}}
				title="SR Belum Lengkap"
			>
				{completenessQuery.isLoading ? (
					<ListSkeleton rows={4} label="Memuat daftar SR belum lengkap…" />
				) : completenessQuery.error ? (
					<ListMessage
						alert
						title="Gagal memuat kelengkapan"
						description={penilaianErrorMessage(completenessQuery.error)}
					/>
				) : !allIncomplete.length ? (
					<ListMessage
						tone="success"
						title="Semua SR sudah lengkap"
						description="Periode ini siap difinalisasi."
					/>
				) : (
					<div className="space-y-3">
						<div className="flex flex-col gap-2 sm:flex-row">
							<div className="relative flex-1">
								<Search
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-secondary"
								/>
								<Input
									aria-label="Cari nama, NIM, atau departemen SR"
									type="search"
									className="pl-9"
									placeholder="Cari nama, NIM, atau departemen…"
									value={incompleteSearch}
									onChange={(e) => setIncompleteSearch(e.target.value)}
								/>
							</div>
							{incompleteDepartments.length > 1 && (
								<Select
									aria-label="Filter departemen SR belum lengkap"
									className="h-10 sm:w-40"
									value={incompleteDept}
									onChange={(e) => setIncompleteDept(e.target.value)}
								>
									<option value="">Semua Dept</option>
									{incompleteDepartments.map((deptCode) => (
										<option key={deptCode} value={deptCode}>
											{deptCode}
										</option>
									))}
								</Select>
							)}
						</div>

						<div className="flex items-center justify-between gap-2 px-0.5 font-normal text-caption text-text-secondary">
							<span className="tabular-nums">
								{filteredIncomplete.length === allIncomplete.length
									? `${allIncomplete.length} SR belum lengkap · klik nama untuk lihat rincian`
									: `Menampilkan ${filteredIncomplete.length} dari ${allIncomplete.length} SR`}
							</span>
							{filteredIncomplete.length > 0 && (
								<button
									type="button"
									onClick={toggleAllIncomplete}
									className="shrink-0 font-semibold text-caption text-primary-text hover:underline"
								>
									{allVisibleExpanded ? "Tutup semua" : "Buka semua"}
								</button>
							)}
						</div>

						{filteredIncomplete.length === 0 ? (
							<ListMessage
								title="Tidak cocok dengan filter"
								description="Hapus atau ubah pencarian maupun pilihan departemen."
							/>
						) : (
							<ul className="space-y-2" aria-label="Daftar SR belum lengkap">
								{filteredIncomplete.map((m) => {
									const expanded = Boolean(expandedIncompleteIds[m.userId]);
									const initials = m.name
										.split(/\s+/)
										.filter(Boolean)
										.slice(0, 2)
										.map((part) => part[0]?.toUpperCase() ?? "")
										.join("");

									return (
										<li
											key={m.userId}
											className="overflow-hidden rounded-2xl border border-border bg-surface transition-colors"
										>
											<button
												type="button"
												aria-expanded={expanded}
												onClick={() => toggleIncompleteMember(m.userId)}
												className="flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-surface-hover"
											>
												<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--warning-tint)] font-semibold text-caption text-warning">
													{initials || "SR"}
												</span>
												<div className="min-w-0 flex-1">
													<p className="truncate font-semibold text-body text-foreground">
														{m.name}
													</p>
													<p className="truncate font-normal text-caption text-text-secondary tabular-nums">
														{m.nim} · {m.departmentCode}
													</p>
												</div>
												<div className="flex shrink-0 items-center gap-2">
													<span className="rounded-full bg-[var(--warning-tint)] px-2.5 py-0.5 font-semibold text-caption text-warning tabular-nums">
														Kurang {m.missingComponents.length}
													</span>
													<ChevronDown
														aria-hidden="true"
														className={cn(
															"size-4 text-text-secondary transition-transform duration-150",
															expanded && "rotate-180",
														)}
													/>
												</div>
											</button>

											{expanded && (
												<div className="border-border border-t bg-surface-subtle/60 px-3.5 py-3">
													<p className="mb-2 font-semibold text-caption text-text-secondary">
														Komponen wajib yang belum lengkap:
													</p>
													<MissingComponentsList
														items={m.missingComponents}
														compact
													/>
												</div>
											)}
										</li>
									);
								})}
							</ul>
						)}
					</div>
				)}
			</BottomSheet>

			{canManageGovernance && (
				<>
					<CreatePeriodSheet
						open={createOpen}
						onOpenChange={setCreateOpen}
						onCreated={onPeriodCreated}
					/>
					<PeriodConfigSheet
						key={`cfg-${period.id}-${period.version}`}
						open={configOpen}
						onOpenChange={setConfigOpen}
						period={period}
					/>
					<FinalizeOrRevisionSheet
						open={finalizeOpen}
						onOpenChange={setFinalizeOpen}
						period={period}
						assessedCount={data.assessedCount}
						totalRosterCount={data.totalRosterCount}
						isReady={isReady}
					/>
				</>
			)}
		</PenilaianStack>
	);
}
