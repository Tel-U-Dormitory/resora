"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import {
	CalendarRange,
	Check,
	ChevronDown,
	Plus,
	RefreshCw,
	Settings2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ChipTabs } from "@/components/native/chip-tabs";
import {
	DetailList,
	ListMessage,
	ListSkeleton,
	StatusDot,
} from "@/components/native/list";
import { Page } from "@/components/native/page";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { FormsManagerPanel } from "./forms/forms-manager-panel";
import {
	CreatePeriodSheet,
	EventCategorizationPanel,
	GformImportPanel,
	PeriodConfigSheet,
} from "./penilaian-admin-panel";
import {
	type AnalyticsView,
	PenilaianAnalyticsPanel,
} from "./penilaian-analytics-panel";
import { PenilaianAnnualRecap } from "./penilaian-annual-recap";
import { PenilaianCommentsModerationPanel } from "./penilaian-comments-panel";
import {
	type InputTaskArea,
	PenilaianInputPanel,
} from "./penilaian-input-panel";
import {
	type InstrumentSubtab,
	PenilaianMonitoringPanel,
} from "./penilaian-monitoring-panel";
import { PenilaianPointsPanel } from "./penilaian-points-panel";
import { PenilaianRecapPanel } from "./penilaian-recap-panel";
import { PenilaianSetupPanel } from "./penilaian-setup-panel";
import {
	CompactList,
	CompactRow,
	PenilaianStack,
	ResponsiveLabel,
	SectionTabs,
} from "./penilaian-shared";
import { PenilaianSheetsPanel } from "./penilaian-sheets-panel";
import {
	formatDateRange,
	formatPeriodDisplayName,
	formatPeriodStatusLabel,
	penilaianErrorMessage,
} from "./penilaian-ui";

type TabId =
	| "overview"
	| "instruments"
	| "points"
	| "analytics"
	| "me"
	| "input"
	| "recap";

/** Phone wording, so all five module tabs stay visible without scrolling. */
const SHORT_TAB_LABELS: Partial<Record<TabId, string>> = {
	overview: "Pantau",
	instruments: "Kelola",
	analytics: "Hasil",
	me: "Saya",
};

const periodTone = (status: "OPEN" | "FINAL" | "REVISING") =>
	status === "FINAL"
		? ("success" as const)
		: status === "REVISING"
			? ("warning" as const)
			: ("info" as const);

const periodDotClass = {
	OPEN: "bg-[var(--info-fill)]",
	FINAL: "bg-[var(--success-fill)]",
	REVISING: "bg-[var(--warning-fill)]",
};

const periodShortStatus = {
	OPEN: "Terbuka",
	FINAL: "Final",
	REVISING: "Revisi",
};

export function PenilaianWorkspace() {
	const [scheduleOpen, setScheduleOpen] = useState(false);
	const [periodSheetOpen, setPeriodSheetOpen] = useState(false);
	const [analyticsView, setAnalyticsView] = useState<AnalyticsView>("summary");
	const [taskArea, setTaskArea] = useState<InputTaskArea>("events");
	const [createPeriodOpen, setCreatePeriodOpen] = useState(false);
	const [configPeriodOpen, setConfigPeriodOpen] = useState(false);
	const [instrumentSub, setInstrumentSub] = useState<InstrumentSubtab>("event");
	const [analyticsSub, setAnalyticsSub] = useState<
		"quarterly" | "annual" | "comments"
	>("quarterly");
	const [meSub, setMeSub] = useState<"input" | "recap">("input");

	const capsQuery = useQuery({
		...trpc.penilaian.myCapabilities.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const periodsQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const periodIds = useMemo(
		() => (periodsQuery.data ?? []).map((p) => p.id),
		[periodsQuery.data],
	);
	const defaultPeriodId =
		(periodsQuery.data ?? []).find((p) => p.isActive)?.id ?? periodIds[0] ?? "";
	const [selectedPeriodId, setSelectedPeriodId] = useUrlTab<string>(
		periodIds,
		defaultPeriodId,
		"periode",
	);
	const activePeriod = useMemo(
		() =>
			(periodsQuery.data ?? []).find((p) => p.id === selectedPeriodId) ?? null,
		[periodsQuery.data, selectedPeriodId],
	);

	const caps = capsQuery.data;

	const ownRecapQuery = useQuery({
		...trpc.penilaian.ownRecap.queryOptions(
			activePeriod ? { evaluationPeriodId: activePeriod.id } : {},
		),
		enabled: Boolean(caps?.isSr),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const canMonitor = Boolean(caps?.canManageRoutine);
	const canManageGovernance = Boolean(caps?.canManageGovernance);
	const canManageManual = Boolean(
		caps?.canManageManualEvaluation || canManageGovernance,
	);
	const canSeeAnalytics = Boolean(
		caps &&
			activePeriod &&
			(caps.canViewPreFinal ||
				(caps.canViewAllFinal && activePeriod.status === "FINAL")),
	);

	const availableTabs = useMemo(() => {
		const tabs: Array<{ id: TabId; label: string }> = [];
		if (canMonitor) {
			tabs.push({ id: "overview", label: "Alur & Pantau" });
			tabs.push({ id: "instruments", label: "Event & Formulir" });
			tabs.push({ id: "points", label: "Poin" });
			if (canSeeAnalytics) tabs.push({ id: "analytics", label: "Hasil SR" });
			if (caps?.isSr) tabs.push({ id: "me", label: "Penilaian Saya" });
			return tabs;
		}
		if (caps?.isSr) {
			tabs.push({ id: "input", label: "Tugas Menilai" });
			tabs.push({ id: "recap", label: "Nilai Saya" });
		}
		tabs.push({ id: "points", label: "Poin" });
		if (canSeeAnalytics) tabs.push({ id: "analytics", label: "Hasil SR" });
		return tabs;
	}, [caps?.isSr, canMonitor, canSeeAnalytics]);

	const [activeTab, setActiveTab] = useUrlTab<TabId>(
		availableTabs.map((t) => t.id),
		availableTabs[0]?.id ?? "points",
	);
	usePageSubnav("penilaian", availableTabs, activeTab);

	const pageTitle = canMonitor ? "Penilaian SR" : "Penilaian Saya";

	if (capsQuery.isLoading || periodsQuery.isLoading) {
		return (
			<Page title={pageTitle}>
				<ListSkeleton rows={5} label="Memuat modul penilaian…" />
			</Page>
		);
	}

	if (capsQuery.error || periodsQuery.error) {
		return (
			<Page title={pageTitle}>
				<ListMessage
					alert
					tone="danger"
					title="Modul penilaian gagal dimuat"
					description={penilaianErrorMessage(
						capsQuery.error ?? periodsQuery.error,
					)}
					action={
						<Button
							variant="outline"
							size="sm"
							leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
							onClick={() => {
								void capsQuery.refetch();
								void periodsQuery.refetch();
							}}
						>
							Coba lagi
						</Button>
					}
				/>
			</Page>
		);
	}

	// Only governance menu in app bar (no duplicate Jadwal icon!).
	const appBarMenu = canManageGovernance
		? [
				{
					label: "Buat periode baru",
					icon: <Plus aria-hidden="true" />,
					onClick: () => setCreatePeriodOpen(true),
				},
				...(activePeriod
					? [
							{
								label: "Pengaturan & jadwal periode",
								icon: <Settings2 aria-hidden="true" />,
								onClick: () => setConfigPeriodOpen(true),
							},
						]
					: []),
			]
		: undefined;

	return (
		<Page
			title={pageTitle}
			menu={appBarMenu}
			actions={
				activePeriod ? (
					<button
						type="button"
						aria-haspopup="dialog"
						aria-label={`${formatPeriodDisplayName(activePeriod.name)}, ${periodShortStatus[activePeriod.status]} v${activePeriod.version}. Ganti periode atau lihat jadwal`}
						onClick={() => setPeriodSheetOpen(true)}
						className="flex min-h-11 max-w-[11.5rem] items-center gap-2 rounded-xl border border-border bg-surface px-2.5 text-left focus-visible:outline-2 focus-visible:outline-ring active:bg-surface-subtle md:hidden print:hidden"
					>
						<span className="min-w-0 flex-1">
							<span className="block truncate font-semibold text-caption text-foreground leading-4">
								{formatPeriodDisplayName(activePeriod.name).replace(
									/^Evaluasi\s+/i,
									"",
								)}
							</span>
							<span className="flex items-center gap-1 font-normal text-caption text-text-secondary leading-4">
								<span
									aria-hidden="true"
									className={`size-1.5 shrink-0 rounded-full ${periodDotClass[activePeriod.status]}`}
								/>
								{periodShortStatus[activePeriod.status]} · v
								{activePeriod.version}
							</span>
						</span>
						<ChevronDown
							className="size-4 shrink-0 text-text-secondary"
							aria-hidden="true"
						/>
					</button>
				) : undefined
			}
			toolbar={
				availableTabs.length > 1 ? (
					<ChipTabs
						label="Navigasi modul penilaian SR"
						className="resora-subnav-tabs print:hidden max-md:[&_[data-slot=tabs-trigger]]:px-1.5"
						fullWidth
						value={activeTab}
						onValueChange={setActiveTab}
						options={availableTabs.map((tab) => ({
							value: tab.id,
							label: (
								<ResponsiveLabel
									full={tab.label}
									short={SHORT_TAB_LABELS[tab.id]}
								/>
							),
						}))}
					/>
				) : undefined
			}
		>
			<PenilaianStack>
				{/* Period context bar; phones use the app bar button and sheet instead */}
				{(periodsQuery.data?.length ?? 0) > 0 && activePeriod && (
					<div className="hidden flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3 shadow-[var(--elevation-card)] md:flex print:hidden">
						<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
							<label htmlFor="period-selector" className="sr-only">
								Pilih periode penilaian
							</label>
							<Select
								id="period-selector"
								className="h-9 max-w-xs truncate"
								value={activePeriod.id}
								onChange={(event) => setSelectedPeriodId(event.target.value)}
							>
								{(periodsQuery.data ?? []).map((p) => (
									<option key={p.id} value={p.id}>
										{formatPeriodDisplayName(p.name)}
									</option>
								))}
							</Select>
							{activePeriod.isActive && (
								<StatusDot tone="primary">Aktif</StatusDot>
							)}
							<StatusDot tone={periodTone(activePeriod.status)}>
								{formatPeriodStatusLabel(activePeriod.status)} · v
								{activePeriod.version}
							</StatusDot>
							{activePeriod.isCustomWeights && (
								<StatusDot tone="warning">Bobot Kustom</StatusDot>
							)}
						</div>

						{activePeriod.schedules && (
							<Button
								type="button"
								variant="outline"
								size="sm"
								leftIcon={
									<CalendarRange className="size-4" aria-hidden="true" />
								}
								onClick={() => setScheduleOpen(true)}
							>
								Lihat Jadwal
							</Button>
						)}
					</div>
				)}

				{!activePeriod ? (
					<ListMessage
						icon={<CalendarRange aria-hidden="true" />}
						title="Belum ada periode penilaian"
						description={
							canManageGovernance
								? "Buat periode penilaian pertama yang terhubung ke periode kepengurusan SR aktif."
								: "Periode evaluasi belum dibuat oleh Kadep HCO."
						}
						action={
							canManageGovernance ? (
								<Button
									type="button"
									leftIcon={<Plus className="size-4" aria-hidden="true" />}
									onClick={() => setCreatePeriodOpen(true)}
								>
									Buat Periode Evaluasi
								</Button>
							) : undefined
						}
					/>
				) : (
					<>
						{activeTab === "overview" && canMonitor && (
							<PenilaianMonitoringPanel
								key={activePeriod.id}
								period={activePeriod}
								canManageGovernance={canManageGovernance}
								onOpenSchedule={() => setScheduleOpen(true)}
								onPeriodCreated={(id) => setSelectedPeriodId(id)}
								onNavigate={(target, sub) => {
									if (target === "instruments" && sub) setInstrumentSub(sub);
									setActiveTab(target);
								}}
							/>
						)}

						{activeTab === "instruments" && canMonitor && caps && (
							<PenilaianStack>
								<SectionTabs
									label="Pilih instrumen penilaian"
									value={instrumentSub}
									onChange={setInstrumentSub}
									options={[
										{ value: "event", label: "Event" },
										{ value: "forms", label: "Formulir" },
										{
											value: "sheets",
											label: "Spreadsheet",
											shortLabel: "Sheet",
										},
										{ value: "import", label: "Impor CSV", shortLabel: "CSV" },
										...(canManageManual
											? [
													{
														value: "setup" as const,
														label: "Konfigurasi Awal",
														shortLabel: "Aturan",
													},
												]
											: []),
									]}
								/>
								{instrumentSub === "event" && (
									<EventCategorizationPanel
										key={`evt-${activePeriod.id}`}
										selectedPeriod={activePeriod}
									/>
								)}
								{instrumentSub === "forms" && (
									<FormsManagerPanel
										key={`frm-${activePeriod.id}`}
										evaluationPeriodId={activePeriod.id}
										periodStatus={activePeriod.status}
										canViewComments={caps.canViewComments}
									/>
								)}
								{instrumentSub === "sheets" && (
									<PenilaianSheetsPanel
										key={`sht-${activePeriod.id}`}
										evaluationPeriodId={activePeriod.id}
										periodStatus={activePeriod.status}
									/>
								)}
								{instrumentSub === "import" && (
									<GformImportPanel
										key={`imp-${activePeriod.id}`}
										selectedPeriod={activePeriod}
									/>
								)}
								{instrumentSub === "setup" && canManageManual && (
									<PenilaianSetupPanel
										key={`stp-${activePeriod.id}-${activePeriod.version}`}
										period={activePeriod}
										onPeriodsGenerated={(firstId) =>
											setSelectedPeriodId(firstId)
										}
									/>
								)}
							</PenilaianStack>
						)}

						{activeTab === "points" && caps && (
							<PenilaianPointsPanel
								key={`pts-${activePeriod.id}`}
								evaluationPeriodId={activePeriod.id}
								periodStatus={activePeriod.status}
								sidakMaxPoints={activePeriod.sidakMaxPoints}
								canManageRoutine={caps.canManageRoutine}
								canProposePoints={caps.canProposePoints}
								canApprovePoints={caps.canApprovePoints}
								canViewPreFinal={caps.canViewPreFinal}
							/>
						)}

						{activeTab === "analytics" && caps && (
							<PenilaianStack>
								{/* Phones: period views and peers flattened into one row */}
								<SectionTabs<AnalyticsView | "annual" | "comments">
									label="Pilih tampilan hasil penilaian"
									className="md:hidden print:hidden"
									value={
										analyticsSub === "quarterly" ? analyticsView : analyticsSub
									}
									onChange={(next) => {
										if (next === "annual" || next === "comments") {
											setAnalyticsSub(next);
											return;
										}
										setAnalyticsSub("quarterly");
										setAnalyticsView(next);
									}}
									options={[
										{ value: "summary", label: "Ringkasan" },
										{ value: "members", label: "Daftar" },
										...(caps.canViewPreFinal
											? [{ value: "audit" as const, label: "Audit" }]
											: []),
										{ value: "annual", label: "Tahunan" },
										...(canMonitor
											? [{ value: "comments" as const, label: "Komentar" }]
											: []),
									]}
								/>
								<SectionTabs
									label="Pilih tampilan hasil evaluasi"
									className="hidden md:block"
									value={analyticsSub}
									onChange={setAnalyticsSub}
									options={[
										{ value: "quarterly", label: "Rekap Periode" },
										{ value: "annual", label: "Rekap Tahunan" },
										...(canMonitor
											? [
													{
														value: "comments" as const,
														label: "Moderasi Komentar",
													},
												]
											: []),
									]}
								/>
								{analyticsSub === "quarterly" && (
									<PenilaianAnalyticsPanel
										key={`anl-${activePeriod.id}`}
										view={analyticsView}
										onViewChange={setAnalyticsView}
										evaluationPeriodId={activePeriod.id}
										periodStatus={activePeriod.status}
										canManageGovernance={canManageGovernance}
										canManageManual={canManageManual}
										canViewPreFinal={caps.canViewPreFinal}
										canViewAllFinal={caps.canViewAllFinal}
									/>
								)}
								{analyticsSub === "annual" && (
									<PenilaianAnnualRecap
										key={`ann-${activePeriod.srPeriodId}`}
										srPeriodId={activePeriod.srPeriodId}
									/>
								)}
								{analyticsSub === "comments" && canMonitor && (
									<PenilaianCommentsModerationPanel
										key={`cmt-${activePeriod.id}`}
										evaluationPeriodId={activePeriod.id}
									/>
								)}
							</PenilaianStack>
						)}

						{activeTab === "me" && caps?.isSr && (
							<PenilaianStack>
								{/* Phones: both task areas and own score share one row */}
								<SectionTabs<InputTaskArea | "recap">
									label="Pilih tampilan penilaian pribadi"
									className="md:hidden print:hidden"
									value={
										meSub === "recap"
											? "recap"
											: caps.canEvaluateDepartment
												? taskArea
												: "events"
									}
									onChange={(next) => {
										if (next === "recap") {
											setMeSub("recap");
											return;
										}
										setMeSub("input");
										setTaskArea(next);
									}}
									options={[
										{ value: "events", label: "Rekan Event" },
										...(caps.canEvaluateDepartment
											? [{ value: "department" as const, label: "Departemen" }]
											: []),
										{ value: "recap", label: "Nilai Saya" },
									]}
								/>
								<SectionTabs
									className="hidden md:block"
									label="Pilih tampilan penilaian pribadi"
									value={meSub}
									onChange={setMeSub}
									options={[
										{ value: "input", label: "Tugas Menilai" },
										{ value: "recap", label: "Nilai Saya" },
									]}
								/>
								{meSub === "input" ? (
									<PenilaianInputPanel
										area={taskArea}
										onAreaChange={setTaskArea}
										evaluationPeriodId={activePeriod.id}
										canEvaluateDepartment={caps.canEvaluateDepartment}
										isKadepHco={canManageGovernance}
									/>
								) : (
									<PenilaianRecapPanel
										evaluationPeriodId={activePeriod.id}
										data={ownRecapQuery.data}
										isLoading={ownRecapQuery.isLoading}
										error={ownRecapQuery.error}
										onRetry={() => void ownRecapQuery.refetch()}
									/>
								)}
							</PenilaianStack>
						)}

						{activeTab === "input" && caps?.isSr && (
							<PenilaianInputPanel
								evaluationPeriodId={activePeriod.id}
								canEvaluateDepartment={caps.canEvaluateDepartment}
								isKadepHco={canManageGovernance}
							/>
						)}

						{activeTab === "recap" && caps?.isSr && (
							<PenilaianRecapPanel
								evaluationPeriodId={activePeriod.id}
								data={ownRecapQuery.data}
								isLoading={ownRecapQuery.isLoading}
								error={ownRecapQuery.error}
								onRetry={() => void ownRecapQuery.refetch()}
							/>
						)}
					</>
				)}
			</PenilaianStack>

			{activePeriod && (
				<BottomSheet
					open={periodSheetOpen}
					onOpenChange={setPeriodSheetOpen}
					title="Periode Penilaian"
					footer={
						activePeriod.schedules ? (
							<Button
								type="button"
								variant="outline"
								size="lg"
								fullWidth
								leftIcon={
									<CalendarRange className="size-4" aria-hidden="true" />
								}
								onClick={() => {
									setPeriodSheetOpen(false);
									setScheduleOpen(true);
								}}
							>
								Lihat Jadwal
							</Button>
						) : undefined
					}
				>
					<CompactList label="Daftar periode penilaian" className="-mx-3.5">
						{(periodsQuery.data ?? []).map((p) => {
							const current = p.id === activePeriod.id;
							return (
								<CompactRow
									key={p.id}
									title={formatPeriodDisplayName(p.name)}
									supporting={[
										`${formatPeriodStatusLabel(p.status)} · v${p.version}`,
										p.isActive ? "Aktif" : null,
										p.isCustomWeights ? "Bobot Kustom" : null,
									]
										.filter(Boolean)
										.join(" · ")}
									trailing={
										current ? (
											<span className="text-primary-text">
												<Check className="size-5" aria-hidden="true" />
												<span className="sr-only">Dipilih</span>
											</span>
										) : undefined
									}
									chevron={false}
									onClick={() => {
										setSelectedPeriodId(p.id);
										setPeriodSheetOpen(false);
									}}
								/>
							);
						})}
					</CompactList>
				</BottomSheet>
			)}

			{activePeriod?.schedules && (
				<BottomSheet
					open={scheduleOpen}
					onOpenChange={setScheduleOpen}
					title="Jadwal Penilaian"
					description={formatPeriodDisplayName(activePeriod.name)}
					footer={
						canManageGovernance ? (
							<Button
								type="button"
								variant="outline"
								size="lg"
								fullWidth
								leftIcon={<Settings2 className="size-4" aria-hidden="true" />}
								onClick={() => {
									setScheduleOpen(false);
									setConfigPeriodOpen(true);
								}}
							>
								Ubah Jadwal & Pengaturan
							</Button>
						) : undefined
					}
				>
					<DetailList
						items={(
							[
								["Event Tahunan", "25%", activePeriod.schedules.annualEvent],
								["Event Bulanan", "10%", activePeriod.schedules.monthlyEvent],
								["Event Mingguan", "10%", activePeriod.schedules.weeklyEvent],
								["Departemen", "25%", activePeriod.schedules.department],
								["GForm SR/Maba", "50%", activePeriod.schedules.gform],
								["Eksternal", "Terpisah", activePeriod.schedules.external],
							] as const
						).map(([label, weight, win]) => ({
							label: `${label} · ${weight}`,
							value:
								win?.startsOn || win?.endsOn
									? formatDateRange(win.startsOn, win.endsOn)
									: win?.cadenceNote || "Sesuai jadwal periode",
						}))}
					/>
				</BottomSheet>
			)}

			{canManageGovernance && (
				<>
					<CreatePeriodSheet
						open={createPeriodOpen}
						onOpenChange={setCreatePeriodOpen}
						onCreated={(id) => setSelectedPeriodId(id)}
					/>
					{activePeriod && (
						<PeriodConfigSheet
							key={`ws-cfg-${activePeriod.id}-${activePeriod.version}`}
							open={configPeriodOpen}
							onOpenChange={setConfigPeriodOpen}
							period={activePeriod}
						/>
					)}
				</>
			)}
		</Page>
	);
}
