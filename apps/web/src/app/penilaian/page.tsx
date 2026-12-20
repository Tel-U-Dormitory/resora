"use client";

import { MedalMilitary, SlidersHorizontal } from "@phosphor-icons/react";
import { Button } from "@resora/ui/components/button";
import { Card, CardBody } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { HeroPanel } from "@resora/ui/components/hero-panel";
import { Segmented } from "@resora/ui/components/segmented";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { PeriodPicker } from "@/features/penilaian/period-picker";
import {
	OwnRecapPanel,
	SchedulePanel,
	TaskProgressCard,
	TasksPanel,
} from "@/features/penilaian/public";
import { SrFormsSection } from "@/features/penilaian-forms/public";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type PenilaianTab = "tugas" | "rekap" | "jadwal";

function parseTab(raw: string | null): PenilaianTab {
	if (raw === "rekap" || raw === "jadwal" || raw === "tugas") return raw;
	return "tugas";
}

function PenilaianContent() {
	const { access } = useAccess();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const initialEventId = searchParams.get("eventId");
	const tabParam = searchParams.get("tab");
	const activeTab: PenilaianTab = initialEventId ? "tugas" : parseTab(tabParam);

	const [selectedPeriodId, setSelectedPeriodId] = React.useState("");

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

	const periods = periodsQuery.data ?? [];
	const defaultPeriod =
		periods.find((period) => period.isActive) ?? periods[0] ?? null;
	const activePeriod =
		periods.find((period) => period.id === selectedPeriodId) ?? defaultPeriod;

	const setTab = React.useCallback(
		(nextTab: PenilaianTab) => {
			const params = new URLSearchParams(searchParams.toString());
			params.set("tab", nextTab);
			if (nextTab !== "tugas") {
				params.delete("eventId");
			}
			const qs = params.toString();
			router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, {
				scroll: false,
			});
		},
		[pathname, router, searchParams],
	);

	const clearFocusedEvent = React.useCallback(() => {
		const params = new URLSearchParams(searchParams.toString());
		params.delete("eventId");
		const qs = params.toString();
		router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, {
			scroll: false,
		});
	}, [pathname, router, searchParams]);

	const capabilities = capabilitiesQuery.data;
	const isLoading = capabilitiesQuery.isLoading || periodsQuery.isLoading;

	const menu = [
		...(hasPermission(access, "penilaian.points_read")
			? [
					{
						label: "Poin kehadiran",
						icon: <MedalMilitary size={18} />,
						onSelect: () => router.push("/penilaian/poin" as Route),
					},
				]
			: []),
		...(capabilities?.canManageGovernance || capabilities?.canViewPreFinal
			? [
					{
						label: "Kelola penilaian",
						icon: <SlidersHorizontal size={18} />,
						onSelect: () => router.push("/penilaian/kelola" as Route),
					},
				]
			: []),
	];

	const ready =
		!isLoading &&
		!capabilitiesQuery.isError &&
		!periodsQuery.isError &&
		Boolean(capabilities?.isSr) &&
		Boolean(activePeriod);

	return (
		<div className="@container" data-testid="screen-PEN-01">
			<div className="grid @min-[900px]:grid-cols-6 grid-cols-1 @min-[720px]:gap-6 gap-4">
				<HeroPanel
					className={
						ready ? "@min-[900px]:col-span-4" : "@min-[900px]:col-span-6"
					}
					title="Penilaian saya"
					note="Nilai rekan setelah kegiatan dan pantau rekap kinerjamu."
					art="/assets/tile-tugas.svg"
					menu={menu}
					menuLabel="Menu penilaian"
				/>

				{isLoading ? (
					<Card className="@min-[900px]:col-span-6">
						<CardBody className="flex flex-col gap-3">
							<SkeletonRow />
							<SkeletonRow />
						</CardBody>
					</Card>
				) : capabilitiesQuery.isError || periodsQuery.isError ? (
					<ErrorState
						className="@min-[900px]:col-span-6"
						title="Penilaian gagal dimuat"
						retrying={capabilitiesQuery.isFetching || periodsQuery.isFetching}
						onRetry={() => {
							void capabilitiesQuery.refetch();
							void periodsQuery.refetch();
						}}
					/>
				) : !capabilities?.isSr ? (
					<div className="@min-[900px]:col-span-6">
						<EmptyState
							art="/assets/tile-tugas.svg"
							title="Penilaian pribadi khusus untuk SR aktif"
							description={
								capabilities?.canManageGovernance
									? "Akun ini tidak memiliki profil SR aktif. Gunakan halaman Kelola penilaian untuk memantau periode dan rekap."
									: "Halaman ini hanya tersedia bagi akun Student Representative (SR) aktif."
							}
							action={
								capabilities?.canManageGovernance ? (
									<Link href={"/penilaian/kelola" as Route}>
										<Button type="button" variant="primary">
											Buka kelola penilaian
										</Button>
									</Link>
								) : undefined
							}
						/>
					</div>
				) : !activePeriod ? (
					<div className="@min-[900px]:col-span-6">
						<EmptyState
							art="/assets/tile-jadwal.svg"
							title="Belum ada periode penilaian aktif"
							description="Periode penilaian akan terbentuk otomatis saat masa kepengurusan SR aktif tersedia."
						/>
					</div>
				) : (
					<>
						<TaskProgressCard
							className="@min-[900px]:col-span-2"
							evaluationPeriodId={activePeriod.id}
							canEvaluateDepartment={Boolean(
								capabilities.canEvaluateDepartment,
							)}
							periodControl={
								<PeriodPicker
									id="penilaian-period-select"
									periods={periods}
									value={activePeriod}
									onChange={setSelectedPeriodId}
									showStatus={activeTab !== "rekap"}
								/>
							}
						/>

						<div className="@min-[900px]:col-span-6 flex flex-col @min-[720px]:gap-6 gap-4">
							<Segmented
								className="print:hidden"
								ariaLabel="Bagian penilaian saya"
								value={activeTab}
								onValueChange={(next) => setTab(next as PenilaianTab)}
								options={[
									{
										value: "tugas",
										label: "Tugas",
										testId: "penilaian-tab-tugas",
									},
									{
										value: "rekap",
										label: "Rekap",
										testId: "penilaian-tab-rekap",
									},
									{
										value: "jadwal",
										label: "Jadwal",
										testId: "penilaian-tab-jadwal",
									},
								]}
							/>

							{activeTab === "tugas" && (
								<div className="flex flex-col gap-5">
									<SrFormsSection />
									<TasksPanel
										evaluationPeriodId={activePeriod.id}
										canEvaluateDepartment={Boolean(
											capabilities.canEvaluateDepartment,
										)}
										focusedEventId={initialEventId}
										onClearFocusedEvent={clearFocusedEvent}
									/>
								</div>
							)}

							{activeTab === "rekap" && (
								<OwnRecapPanel evaluationPeriodId={activePeriod.id} />
							)}

							{activeTab === "jadwal" && (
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
							)}
						</div>
					</>
				)}
			</div>
		</div>
	);
}

export default function PenilaianPage() {
	return (
		<RouteGuard title="Penilaian saya">
			<React.Suspense
				fallback={
					<Card>
						<CardBody className="flex flex-col gap-3">
							<SkeletonRow />
							<SkeletonRow />
						</CardBody>
					</Card>
				}
			>
				<PenilaianContent />
			</React.Suspense>
		</RouteGuard>
	);
}
