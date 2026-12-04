"use client";

import { Select } from "@resora/ui/components/select";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ListMessage, ListSkeleton } from "@/components/native/list";
import { Page } from "@/components/native/page";
import { usePageSubnav, useUrlTab } from "@/components/page-subnav";
import { Card, CardContent } from "@/components/ui/card";
import { trpc } from "@/utils/trpc";
import { FormsManagerPanel } from "./forms/forms-manager-panel";
import { PenilaianAdminPanel } from "./penilaian-admin-panel";
import { PenilaianAnalyticsPanel } from "./penilaian-analytics-panel";
import { PenilaianInputPanel } from "./penilaian-input-panel";
import { PenilaianPointsPanel } from "./penilaian-points-panel";
import { PenilaianRecapPanel } from "./penilaian-recap-panel";
import {
	formatDateRange,
	formatPeriodStatusLabel,
	penilaianErrorMessage,
	penilaianStatusBadgeClass,
} from "./penilaian-ui";

type TabId = "recap" | "input" | "points" | "analytics" | "forms" | "manage";

export function PenilaianWorkspace() {
	const [selectedPeriodId, setSelectedPeriodId] = useState("");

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

	const activePeriod = useMemo(() => {
		const list = periodsQuery.data ?? [];
		if (selectedPeriodId) {
			const match = list.find((p) => p.id === selectedPeriodId);
			if (match) return match;
		}
		return list.find((p) => p.isActive) ?? list[0] ?? null;
	}, [periodsQuery.data, selectedPeriodId]);

	const caps = capsQuery.data;

	const ownRecapQuery = useQuery({
		...trpc.penilaian.ownRecap.queryOptions(
			activePeriod ? { evaluationPeriodId: activePeriod.id } : {},
		),
		enabled: Boolean(caps?.isSr),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	const canSeeAnalytics = Boolean(
		caps &&
			activePeriod &&
			(caps.canViewPreFinal ||
				(caps.canViewAllFinal && activePeriod.status === "FINAL")),
	);
	const canManageTab = Boolean(
		caps && (caps.canManageGovernance || caps.canManageRoutine),
	);
	const canManageForms = Boolean(caps?.canManageRoutine);

	const availableTabs = useMemo(() => {
		const tabs: Array<{ id: TabId; label: string }> = [];
		if (caps?.isSr) {
			tabs.push({ id: "recap", label: "Rekap Pribadi" });
			tabs.push({ id: "input", label: "Input Penilaian" });
		}
		tabs.push({ id: "points", label: "Poin & Kehadiran" });
		if (canSeeAnalytics) {
			tabs.push({ id: "analytics", label: "Analitik & Rekap SR" });
		}
		if (canManageForms) {
			tabs.push({ id: "forms", label: "Formulir" });
		}
		if (canManageTab) {
			tabs.push({ id: "manage", label: "Kelola & Impor" });
		}
		return tabs;
	}, [caps?.isSr, canSeeAnalytics, canManageForms, canManageTab]);

	const [activeTab, setActiveTab] = useUrlTab<TabId>(
		availableTabs.map((t) => t.id),
		availableTabs[0]?.id ?? "points",
	);
	usePageSubnav("penilaian", availableTabs, activeTab);

	const pageTitle = "Penilaian Kinerja SR";
	const pageSubtitle = "KPI berbobot, poin kehadiran, dan analitik performa SR";

	if (capsQuery.isLoading || periodsQuery.isLoading) {
		return (
			<Page title={pageTitle} subtitle={pageSubtitle}>
				<ListSkeleton rows={4} label="Memuat modul penilaian…" />
			</Page>
		);
	}

	if (capsQuery.error || periodsQuery.error) {
		return (
			<Page title={pageTitle} subtitle={pageSubtitle}>
				<ListMessage
					alert
					tone="danger"
					title="Modul penilaian gagal dimuat"
					description={penilaianErrorMessage(
						capsQuery.error ?? periodsQuery.error,
					)}
				/>
			</Page>
		);
	}

	return (
		<Page
			title={pageTitle}
			subtitle={pageSubtitle}
			toolbar={
				availableTabs.length > 1 ? (
					<fieldset className="n-chip-row resora-subnav-tabs border-0 p-0 print:hidden">
						<legend className="sr-only">Navigasi modul penilaian SR</legend>
						{availableTabs.map((tab) => (
							<button
								key={tab.id}
								type="button"
								className="n-chip"
								aria-pressed={activeTab === tab.id}
								onClick={() => setActiveTab(tab.id)}
							>
								{tab.label}
							</button>
						))}
					</fieldset>
				) : undefined
			}
		>
			<div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
				<div className="flex w-full flex-wrap items-center gap-2.5 print:hidden">
					{activePeriod && (
						<span
							className={`rounded-full border px-3 py-1 font-bold text-xs ${penilaianStatusBadgeClass(activePeriod.status)}`}
						>
							{formatPeriodStatusLabel(activePeriod.status)} · v
							{activePeriod.version}
						</span>
					)}
					{(periodsQuery.data?.length ?? 0) > 0 && (
						<div className="min-w-0 flex-1 sm:min-w-64 sm:flex-none">
							<label htmlFor="period-selector" className="sr-only">
								Pilih periode evaluasi
							</label>
							<Select
								id="period-selector"
								className="h-11 truncate"
								value={activePeriod?.id ?? ""}
								onChange={(event) => setSelectedPeriodId(event.target.value)}
							>
								{(periodsQuery.data ?? []).map((p) => (
									<option key={p.id} value={p.id}>
										{p.name}
										{p.isActive ? " (Aktif)" : ""}
									</option>
								))}
							</Select>
						</div>
					)}
				</div>

				{activePeriod?.schedules && (
					<section
						aria-labelledby="penilaian-schedule-title"
						className="rounded-xl bg-surface p-3.5 shadow-[var(--elevation-card)] print:hidden"
					>
						<h2
							id="penilaian-schedule-title"
							className="mb-2 font-semibold text-foreground text-xs"
						>
							Jadwal penilaian
						</h2>
						<dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
							{(
								[
									["Tahunan", "25%", activePeriod.schedules.annualEvent],
									["Bulanan", "10%", activePeriod.schedules.monthlyEvent],
									["Mingguan", "10%", activePeriod.schedules.weeklyEvent],
									["Departemen", "25%", activePeriod.schedules.department],
									["GForm", "50%", activePeriod.schedules.gform],
								] as const
							).map(([label, weight, win]) => (
								<div
									key={label}
									className="flex min-w-0 items-baseline justify-between gap-3 xl:flex-col xl:items-start xl:gap-0.5"
								>
									<dt className="shrink-0 text-text-secondary">
										<span className="font-semibold text-foreground">
											{label}
										</span>{" "}
										· {weight}
									</dt>
									<dd className="min-w-0 truncate text-right text-foreground tabular-nums xl:text-left">
										{win?.startsOn || win?.endsOn
											? formatDateRange(win.startsOn, win.endsOn)
											: win?.cadenceNote || "Sesuai jadwal periode"}
									</dd>
								</div>
							))}
						</dl>
					</section>
				)}

				{!activePeriod && activeTab !== "manage" ? (
					<Card>
						<CardContent className="space-y-2 p-5">
							<h2 className="font-bold text-base text-foreground">
								Periode Evaluasi Belum Tersedia
							</h2>
							<p role="status" className="text-muted-foreground text-sm">
								Belum ada periode evaluasi yang dibuat. Kadep HCO atau
								SUPERADMIN dapat membuat periode baru pada tab Kelola & Impor.
							</p>
						</CardContent>
					</Card>
				) : null}

				{activeTab === "recap" && caps?.isSr && (
					<PenilaianRecapPanel
						data={ownRecapQuery.data}
						isLoading={ownRecapQuery.isLoading}
						error={ownRecapQuery.error}
						onRetry={() => void ownRecapQuery.refetch()}
					/>
				)}

				{activeTab === "input" && activePeriod && caps?.isSr && (
					<PenilaianInputPanel
						evaluationPeriodId={activePeriod.id}
						canEvaluateDepartment={caps.canEvaluateDepartment}
					/>
				)}

				{activeTab === "points" && activePeriod && caps && (
					<PenilaianPointsPanel
						evaluationPeriodId={activePeriod.id}
						periodStatus={activePeriod.status}
						sidakMaxPoints={activePeriod.sidakMaxPoints}
						canManageRoutine={caps.canManageRoutine}
						canProposePoints={caps.canProposePoints}
						canApprovePoints={caps.canApprovePoints}
						canViewPreFinal={caps.canViewPreFinal}
					/>
				)}

				{activeTab === "analytics" && activePeriod && caps && (
					<PenilaianAnalyticsPanel
						evaluationPeriodId={activePeriod.id}
						canViewPreFinal={caps.canViewPreFinal}
						canViewAllFinal={caps.canViewAllFinal}
					/>
				)}

				{activeTab === "forms" && activePeriod && caps && canManageForms && (
					<FormsManagerPanel
						key={activePeriod.id}
						evaluationPeriodId={activePeriod.id}
						periodStatus={activePeriod.status}
						canViewComments={caps.canViewComments}
					/>
				)}

				{activeTab === "manage" && caps && (
					<PenilaianAdminPanel
						key={activePeriod?.id ?? "none"}
						selectedPeriod={activePeriod}
						canManageGovernance={caps.canManageGovernance}
						canManageRoutine={caps.canManageRoutine}
						canViewPreFinal={caps.canViewPreFinal}
						onPeriodCreated={(id) => setSelectedPeriodId(id)}
					/>
				)}
			</div>
		</Page>
	);
}
