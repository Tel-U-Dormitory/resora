"use client";

import { Info } from "@phosphor-icons/react";
import { Card, CardBody } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import {
	ModuleHeader,
	type ModuleTab,
} from "@resora/ui/components/module-header";
import { Sheet } from "@resora/ui/components/sheet";
import { Skeleton } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { PeriodPill } from "@/features/penilaian/period-pill";
import {
	OwnRecapPanel,
	SchedulePanel,
	TaskProgressCard,
	TasksPanel,
	useTaskProgress,
} from "@/features/penilaian/public";
import { SrFormsSection } from "@/features/penilaian-forms/public";
import {
	KelolaToolsPanel,
	MonitoringSummary,
	RecapAllPanel,
} from "@/features/penilaian-kelola/public";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

/**
 * Satu pintu modul Penilaian (rencana-redesain-resora/14-IA-Alur-Penilaian.md).
 * Tab menyesuaikan peran; tab & periode disimpan di URL.
 */
type PenilaianTab = "tugas" | "saya" | "rekap-sr" | "kelola";

const TAB_LABEL: Record<PenilaianTab, string> = {
	tugas: "Tugas",
	saya: "Nilai saya",
	"rekap-sr": "Rekap SR",
	kelola: "Kelola",
};

const TAB_LOADING: Record<PenilaianTab, string> = {
	tugas: "Memuat tugas penilaian",
	saya: "Memuat rekap nilaimu",
	"rekap-sr": "Memuat rekap semua SR",
	kelola: "Memuat alat kelola",
};

const TAB_LABEL_SHORT: Record<PenilaianTab, string> = {
	tugas: "Tugas",
	saya: "Saya",
	"rekap-sr": "Rekap",
	kelola: "Kelola",
};

function parseTab(raw: string | null): PenilaianTab | null {
	if (
		raw === "tugas" ||
		raw === "saya" ||
		raw === "rekap-sr" ||
		raw === "kelola"
	)
		return raw;
	// Tautan lama: ?tab=rekap / ?tab=jadwal → Nilai saya.
	if (raw === "rekap" || raw === "jadwal") return "saya";
	return null;
}

function PenilaianContent() {
	const { access } = useAccess();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const focusedEventId = searchParams.get("eventId");
	const focusDepartment = searchParams.get("fokus") === "departemen";
	const requestedTab = parseTab(searchParams.get("tab"));
	const periodParam = searchParams.get("periode") ?? "";
	const [scheduleOpen, setScheduleOpen] = React.useState(false);

	const capabilitiesQuery = useQuery({
		...trpc.penilaian.myCapabilities.queryOptions(),
		enabled: access.authenticated,
		retry: false,
	});

	// Paralel dengan kapabilitas: izin modul sudah ada di sesi (15-Audit-UI §7).
	const periodsQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		enabled: access.authenticated && hasPermission(access, "penilaian.view"),
		retry: false,
	});

	const caps = capabilitiesQuery.data;
	const periods = periodsQuery.data ?? [];
	const defaultPeriod =
		periods.find((period) => period.isActive) ?? periods[0] ?? null;
	const activePeriod =
		periods.find((period) => period.id === periodParam) ?? defaultPeriod;

	const canReadPoints = hasPermission(access, "penilaian.points_read");
	const canManageForms = hasPermission(access, "penilaian.forms_manage");
	const canManageGovernance = Boolean(caps?.canManageGovernance);
	const canViewRecap = Boolean(caps?.canViewPreFinal || caps?.canViewAllFinal);
	const showKelola = canManageGovernance || canManageForms || canReadPoints;

	const availableTabs = React.useMemo<PenilaianTab[]>(() => {
		const tabs: PenilaianTab[] = [];
		if (caps?.isSr) tabs.push("tugas", "saya");
		if (canViewRecap) tabs.push("rekap-sr");
		if (showKelola) tabs.push("kelola");
		return tabs;
	}, [caps?.isSr, canViewRecap, showKelola]);

	const progress = useTaskProgress(
		caps?.isSr ? (activePeriod?.id ?? "") : "",
		Boolean(caps?.canEvaluateDepartment),
	);
	const needsSmartDefault =
		!focusedEventId && !focusDepartment && !requestedTab && Boolean(caps?.isSr);

	// Tab bawaan: SR dengan tugas tertunda → Tugas; tanpa tugas → Nilai saya;
	// bukan SR → tab pertama yang tersedia (Rekap SR).
	const activeTab: PenilaianTab | null = (() => {
		if (focusedEventId || focusDepartment) return caps?.isSr ? "tugas" : null;
		if (requestedTab && availableTabs.includes(requestedTab))
			return requestedTab;
		if (caps?.isSr) return progress.pending > 0 ? "tugas" : "saya";
		return availableTabs[0] ?? null;
	})();

	const replaceParams = React.useCallback(
		(mutate: (params: URLSearchParams) => void) => {
			const params = new URLSearchParams(searchParams.toString());
			mutate(params);
			const qs = params.toString();
			router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, {
				scroll: false,
			});
		},
		[pathname, router, searchParams],
	);

	const setTab = (next: PenilaianTab) =>
		replaceParams((params) => {
			params.set("tab", next);
			params.delete("eventId");
			params.delete("fokus");
		});

	const setPeriod = (periodId: string) =>
		replaceParams((params) => {
			if (periodId && periodId !== defaultPeriod?.id) {
				params.set("periode", periodId);
			} else {
				params.delete("periode");
			}
		});

	const clearFocus = () =>
		replaceParams((params) => {
			params.delete("eventId");
			params.delete("fokus");
		});

	const isLoading =
		capabilitiesQuery.isLoading ||
		periodsQuery.isLoading ||
		(needsSmartDefault && Boolean(activePeriod) && progress.isLoading);

	const tabOptions: ModuleTab<PenilaianTab>[] = availableTabs.map((tab) => ({
		value: tab,
		label: TAB_LABEL[tab],
		shortLabel: TAB_LABEL_SHORT[tab],
		testId: `penilaian-tab-${tab}`,
		// Progres tugas tampil sebagai lencana, bukan kartu di setiap tab.
		badge:
			tab === "tugas" && progress.pending > 0 ? progress.pending : undefined,
	}));

	const periodQuery = periodParam ? `periode=${periodParam}` : "";
	const isSr = Boolean(caps?.isSr);
	const ready =
		!isLoading &&
		!capabilitiesQuery.isError &&
		!periodsQuery.isError &&
		Boolean(activePeriod) &&
		activeTab !== null;

	const headerMenu = activePeriod
		? [
				{
					label: "Cara nilai dihitung",
					icon: <Info size={18} aria-hidden="true" />,
					onSelect: () => setScheduleOpen(true),
					testId: "penilaian-schedule-open",
				},
			]
		: undefined;

	return (
		<div
			className="@container flex flex-col @min-[720px]:gap-6 gap-4"
			data-testid="screen-PEN-01"
		>
			<ModuleHeader
				title="Penilaian"
				context={
					activePeriod ? (
						<PeriodPill
							periods={periods}
							value={activePeriod}
							onChange={setPeriod}
						/>
					) : undefined
				}
				tabs={ready ? tabOptions : undefined}
				activeTab={activeTab ?? undefined}
				onTabChange={setTab}
				tabsLabel="Bagian penilaian"
				menu={headerMenu}
				menuLabel="Aksi penilaian"
				testId="penilaian-header"
			/>

			{isLoading ? (
				<PenilaianSkeleton
					label={requestedTab ? TAB_LOADING[requestedTab] : "Memuat penilaian"}
				/>
			) : capabilitiesQuery.isError || periodsQuery.isError ? (
				<ErrorState
					title="Penilaian gagal dimuat"
					retrying={capabilitiesQuery.isFetching || periodsQuery.isFetching}
					onRetry={() => {
						void capabilitiesQuery.refetch();
						void periodsQuery.refetch();
					}}
				/>
			) : activeTab === null ? (
				<EmptyState
					art="/assets/tile-tugas.svg"
					title="Tidak ada bagian penilaian untuk akun ini"
					description="Penilaian tersedia bagi SR aktif serta pengelola (KADEP, INTI, HCO, Superadmin)."
				/>
			) : !activePeriod ? (
				<EmptyState
					art="/assets/tile-jadwal.svg"
					title="Belum ada periode penilaian aktif"
					description="Periode penilaian akan terbentuk otomatis saat masa kepengurusan SR aktif tersedia."
				/>
			) : (
				<>
					{activeTab === "tugas" && (
						<div className="flex flex-col gap-5">
							{isSr && (
								<TaskProgressCard
									evaluationPeriodId={activePeriod.id}
									canEvaluateDepartment={Boolean(caps?.canEvaluateDepartment)}
								/>
							)}
							<SrFormsSection />
							<TasksPanel
								evaluationPeriodId={activePeriod.id}
								canEvaluateDepartment={Boolean(caps?.canEvaluateDepartment)}
								focusedEventId={focusedEventId}
								focusDepartment={focusDepartment}
								onClearFocusedEvent={clearFocus}
								onAllDone={() => setTab("saya")}
							/>
						</div>
					)}

					{activeTab === "saya" && (
						<OwnRecapPanel
							evaluationPeriodId={activePeriod.id}
							showStatus={false}
						/>
					)}

					{activeTab === "rekap-sr" && (
						<div className="flex flex-col gap-4">
							{caps?.canViewPreFinal && (
								<MonitoringSummary evaluationPeriodId={activePeriod.id} />
							)}
							<RecapAllPanel
								evaluationPeriodId={activePeriod.id}
								showStatus={false}
							/>
						</div>
					)}

					{activeTab === "kelola" && (
						<KelolaToolsPanel
							evaluationPeriodId={activePeriod.id}
							isLocked={activePeriod.isLocked}
							configVersion={activePeriod.configVersion}
							isCustomWeights={activePeriod.isCustomWeights}
							periodQuery={periodQuery}
							canManageForms={canManageForms}
							canReadPoints={canReadPoints}
							canManageGovernance={canManageGovernance}
							canDelegateSetup={Boolean(
								caps?.canManageRoutine && caps?.canProposePoints,
							)}
							canViewMonitoring={Boolean(caps?.canViewPreFinal)}
						/>
					)}

					<Sheet
						open={scheduleOpen}
						onOpenChange={setScheduleOpen}
						side="right"
						title="Cara nilai dihitung"
						description={activePeriod.name}
					>
						<SchedulePanel
							periodName={activePeriod.name}
							startsOn={activePeriod.startsOn}
							endsOn={activePeriod.endsOn}
							isLocked={activePeriod.isLocked}
							isCustomWeights={activePeriod.isCustomWeights}
							configVersion={activePeriod.configVersion}
							weightsConfig={activePeriod.weightsConfig}
							schedules={activePeriod.schedules}
						/>
					</Sheet>
				</>
			)}
		</div>
	);
}

/** Kerangka berbentuk hasil akhir: ringkasan (angka + panel) lalu daftar. */
function PenilaianSkeleton({ label = "Memuat penilaian" }: { label?: string }) {
	return (
		<div
			className="flex flex-col gap-4"
			aria-busy="true"
			data-testid="penilaian-skeleton"
		>
			<div className="grid @min-[720px]:grid-cols-3 grid-cols-1 gap-4">
				<Card className="@min-[720px]:col-span-3">
					<CardBody className="flex flex-col gap-3">
						<LoadingBar label={label} />
						<Skeleton className="w-24" />
						<Skeleton className="h-12 w-32 rounded-rs-md" />
						<Skeleton className="w-40" />
					</CardBody>
				</Card>
			</div>
			<Card>
				<CardBody className="flex flex-col gap-4">
					{[0, 1, 2, 3].map((row) => (
						<div key={row} className="flex items-center gap-3">
							<Skeleton shape="circle" />
							<div className="flex flex-1 flex-col gap-2">
								<Skeleton className="w-1/2" />
								<Skeleton className="h-3 w-1/3" />
							</div>
							<Skeleton shape="pill" className="w-14" />
						</div>
					))}
				</CardBody>
			</Card>
		</div>
	);
}

export default function PenilaianPage() {
	return (
		<RouteGuard title="Penilaian">
			<React.Suspense fallback={<PenilaianSkeleton />}>
				<PenilaianContent />
			</React.Suspense>
		</RouteGuard>
	);
}
