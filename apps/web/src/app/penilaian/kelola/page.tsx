"use client";

import {
	CalendarBlank,
	ClipboardText,
	MedalMilitary,
} from "@phosphor-icons/react";
import { Card, CardBody } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import {
	Segmented,
	type SegmentedOption,
} from "@resora/ui/components/segmented";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { PeriodPicker } from "@/features/penilaian/period-picker";
import {
	GovernancePanel,
	MonitoringPanel,
	RecapAllPanel,
	SettingsPanel,
} from "@/features/penilaian-kelola/public";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type KelolaTab = "rekap" | "monitoring" | "pengaturan" | "kunci";

export default function PenilaianKelolaPage() {
	const { access } = useAccess();
	const router = useRouter();
	const [selectedPeriodId, setSelectedPeriodId] = React.useState("");
	const [tab, setTab] = React.useState<KelolaTab>("rekap");

	const capabilitiesQuery = useQuery({
		...trpc.penilaian.myCapabilities.queryOptions(),
		enabled: access.authenticated,
		retry: false,
	});

	const periodsQuery = useQuery({
		...trpc.penilaian.listPeriods.queryOptions(),
		enabled:
			access.authenticated && Boolean(capabilitiesQuery.data?.canAccessModule),
		retry: false,
	});

	const caps = capabilitiesQuery.data;
	const periods = periodsQuery.data ?? [];
	const defaultPeriod =
		periods.find((period) => period.isActive) ?? periods[0] ?? null;
	const activePeriod =
		periods.find((period) => period.id === selectedPeriodId) ?? defaultPeriod;

	const tabOptions = React.useMemo<SegmentedOption<KelolaTab>[]>(() => {
		const opts: SegmentedOption<KelolaTab>[] = [];
		if (caps?.canViewPreFinal || caps?.canViewAllFinal) {
			opts.push({
				value: "rekap",
				label: "Rekap",
				testId: "kelola-tab-rekap",
			});
		}
		if (caps?.canViewPreFinal) {
			opts.push({
				value: "monitoring",
				label: "Pantauan",
				testId: "kelola-tab-monitoring",
			});
		}
		if (caps?.canManageGovernance) {
			opts.push({
				value: "pengaturan",
				label: "Atur",
				testId: "kelola-tab-pengaturan",
			});
			opts.push({
				value: "kunci",
				label: "Kunci",
				testId: "kelola-tab-kunci",
			});
		}
		return opts;
	}, [caps]);

	const activeTab: KelolaTab = tabOptions.some((o) => o.value === tab)
		? tab
		: (tabOptions[0]?.value ?? "rekap");

	const isLoading = capabilitiesQuery.isLoading || periodsQuery.isLoading;

	return (
		<RouteGuard title="Kelola penilaian">
			<div
				className="@container flex flex-col @min-[720px]:gap-6 gap-4"
				data-testid="screen-PNL-09"
			>
				<HeroPanel
					art="/assets/tile-rekap.svg"
					title="Kelola penilaian"
					note="Pantau rekap semua SR, atur periode, dan koreksi skor."
					menuLabel="Menu kelola penilaian"
					menu={[
						...(caps?.canManageRoutine
							? [
									{
										label: "Formulir penilaian",
										icon: <ClipboardText size={18} />,
										onSelect: () => router.push("/penilaian/formulir" as Route),
									},
								]
							: []),
						...(hasPermission(access, "penilaian.points_read")
							? [
									{
										label: "Poin kehadiran",
										icon: <MedalMilitary size={18} />,
										onSelect: () => router.push("/penilaian/poin" as Route),
									},
								]
							: []),
					]}
				/>

				{isLoading ? (
					<Card>
						<CardBody className="flex flex-col gap-3">
							<SkeletonRow />
							<SkeletonRow />
						</CardBody>
					</Card>
				) : capabilitiesQuery.isError || periodsQuery.isError ? (
					<ErrorState
						title="Kelola penilaian gagal dimuat"
						retrying={capabilitiesQuery.isFetching || periodsQuery.isFetching}
						onRetry={() => {
							void capabilitiesQuery.refetch();
							void periodsQuery.refetch();
						}}
					/>
				) : !activePeriod ? (
					<EmptyState
						illustration={<CalendarBlank size={40} />}
						title="Belum ada periode penilaian aktif"
						description="Periode penilaian akan terbentuk otomatis dari periode menjabat SR aktif."
					/>
				) : tabOptions.length === 0 ? (
					<EmptyState
						illustration={<CalendarBlank size={40} />}
						title="Tidak ada panel kelola untuk peran ini"
						description="Hubungi KADEP HCO atau Superadmin bila kamu memerlukan hak setup penilaian."
					/>
				) : (
					<>
						<div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between print:hidden">
							<Segmented
								ariaLabel="Bagian kelola penilaian"
								value={activeTab}
								onValueChange={(next) => setTab(next as KelolaTab)}
								options={tabOptions}
							/>
							{activeTab !== "rekap" && (
								<PeriodPicker
									id="kelola-period-select"
									periods={periods}
									value={activePeriod}
									onChange={setSelectedPeriodId}
								/>
							)}
						</div>

						{activeTab === "rekap" && (
							<RecapAllPanel
								evaluationPeriodId={activePeriod.id}
								periodControl={
									<PeriodPicker
										id="kelola-period-select"
										periods={periods}
										value={activePeriod}
										onChange={setSelectedPeriodId}
										showStatus={false}
									/>
								}
							/>
						)}
						{activeTab === "monitoring" && (
							<MonitoringPanel evaluationPeriodId={activePeriod.id} />
						)}
						{activeTab === "pengaturan" && caps?.canManageGovernance && (
							<SettingsPanel period={activePeriod} />
						)}
						{activeTab === "kunci" && caps?.canManageGovernance && (
							<GovernancePanel
								evaluationPeriodId={activePeriod.id}
								periodName={activePeriod.name}
								isLocked={activePeriod.isLocked}
							/>
						)}
					</>
				)}
			</div>
		</RouteGuard>
	);
}
