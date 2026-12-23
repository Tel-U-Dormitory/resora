"use client";

import {
	CalendarBlank,
	CalendarCheck,
	ChatCircleText,
	LockSimple,
	ShieldCheck,
	SlidersHorizontal,
} from "@phosphor-icons/react";
import { Card, CardBody } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ErrorState } from "@resora/ui/components/error-state";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import {
	ModuleHeader,
	type ModuleTab,
} from "@resora/ui/components/module-header";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useSearchParams } from "next/navigation";
import * as React from "react";
import { TabIkon, useArah } from "@/components/pola/tab-ikon";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { PeriodPill } from "@/features/penilaian/public";
import {
	CommentsPanel,
	GovernancePanel,
	SettingsPanel,
} from "@/features/penilaian-kelola/public";
import { useRouter } from "@/lib/navigasi";
import { hasPermission } from "@/lib/rbac";
import { trpc } from "@/utils/trpc";

type Bagian = "periode" | "kategori" | "kunci" | "komentar" | "delegasi";

const BAGIAN_LABEL: Record<Bagian, string> = {
	periode: "Periode & bobot",
	kategori: "Kategori kegiatan",
	kunci: "Kunci & koreksi",
	komentar: "Komentar penilaian",
	delegasi: "Delegasi akses",
};

const BAGIAN_IKON = {
	periode: SlidersHorizontal,
	kategori: CalendarCheck,
	kunci: LockSimple,
	komentar: ChatCircleText,
	delegasi: ShieldCheck,
};

/** Label tab dibuat pendek agar mudah dijangkau di HP. */
const BAGIAN_TAB: Record<Bagian, string> = {
	periode: "Bobot",
	kategori: "Kategori",
	kunci: "Kunci",
	komentar: "Komentar",
	delegasi: "Akses",
};

function jakartaToday() {
	return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

function parseBagian(raw: string | null): Bagian | null {
	if (
		raw === "periode" ||
		raw === "kategori" ||
		raw === "kunci" ||
		raw === "komentar" ||
		raw === "delegasi"
	)
		return raw;
	return null;
}

function KelolaContent() {
	const { access } = useAccess();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const requested = parseBagian(searchParams.get("bagian"));
	const periodParam = searchParams.get("periode") ?? "";
	const capabilitiesQuery = useQuery({
		...trpc.penilaian.myCapabilities.queryOptions(),
		enabled: access.authenticated,
		retry: false,
	});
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
	const canManageGovernance = Boolean(caps?.canManageGovernance);
	// Semua anggota HCO boleh memoderasi komentar (Pedoman §9.1).
	const canModerate = Boolean(caps?.canManageRoutine);
	const canOpenPage = canManageGovernance || canModerate;
	const canDelegate = Boolean(caps?.canDelegateSetup);
	const bagianOptions = React.useMemo<ModuleTab<Bagian>[]>(() => {
		const list: Bagian[] = canManageGovernance
			? ["periode", "kategori", "kunci"]
			: [];
		if (canModerate) list.push("komentar");
		if (canDelegate) list.push("delegasi");
		return list.map((value) => ({
			id: value,
			label: BAGIAN_TAB[value],
			Ikon: BAGIAN_IKON[value],
			testId: `kelola-tab-${value}`,
		}));
	}, [canManageGovernance, canModerate, canDelegate]);
	// Tautan lama /penilaian/kelola untuk KADEP/INTI (hanya baca) → Rekap SR.
	React.useEffect(() => {
		if (!caps || canOpenPage) return;
		router.replace(
			caps.canViewPreFinal || caps.canViewAllFinal
				? "/penilaian?tab=rekap-sr"
				: "/penilaian",
		);
	}, [caps, canOpenPage, router]);
	const activeBagian: Bagian =
		requested && bagianOptions.some((o) => o.id === requested)
			? requested
			: (bagianOptions[0]?.id ?? "periode");
	const arah = useArah(bagianOptions, activeBagian);
	const replaceParams = (mutate: (params: URLSearchParams) => void) => {
		const params = new URLSearchParams(searchParams.toString());
		mutate(params);
		const qs = params.toString();
		router.replace(qs ? `${pathname}?${qs}` : pathname, {
			scroll: false,
		});
	};
	const isLoading = capabilitiesQuery.isLoading || periodsQuery.isLoading;
	return (
		<div
			className="@container flex flex-col @min-[720px]:gap-6 gap-4"
			data-testid="screen-PNL-09"
		>
			{bagianOptions.length > 1 && (
				<TabIkon
					label="Bagian tata kelola penilaian"
					pilihan={bagianOptions}
					nilai={activeBagian}
					ubah={(next) => replaceParams((params) => params.set("bagian", next))}
				/>
			)}
			<ModuleHeader
				title={BAGIAN_LABEL[activeBagian]}
				context={
					activePeriod ? (
						<PeriodPill
							periods={periods}
							value={activePeriod}
							onChange={(periodId) =>
								replaceParams((params) => {
									if (periodId && periodId !== defaultPeriod?.id) {
										params.set("periode", periodId);
									} else {
										params.delete("periode");
									}
								})
							}
						/>
					) : undefined
				}
				testId="penilaian-header"
			/>
			{isLoading || (caps && !canOpenPage) ? (
				<Card>
					<CardBody className="flex flex-col gap-3">
						<LoadingBar label="Memuat tata kelola penilaian" />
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
			) : (
				<div key={activeBagian} className="k-dua-penuh" data-arah={arah}>
					{activeBagian === "komentar" ? (
						<CommentsPanel evaluationPeriodId={activePeriod.id} />
					) : activeBagian === "kunci" ? (
						<GovernancePanel
							evaluationPeriodId={activePeriod.id}
							periodName={activePeriod.name}
							canOpenRevision={Boolean(caps?.canOpenRevision)}
							canFillScores={Boolean(caps?.canManageManualEvaluation)}
							isLocked={activePeriod.isLocked}
							isRevising={activePeriod.status === "REVISING"}
							hasEnded={Boolean(
								activePeriod.endsOn && activePeriod.endsOn < jakartaToday(),
							)}
							autoLockLastDay={activePeriod.autoLockLastDay}
							lockedBySystem={activePeriod.lockedBySystem}
						/>
					) : (
						<SettingsPanel
							key={`${activePeriod.id}-${activeBagian}`}
							period={activePeriod}
							section={activeBagian}
						/>
					)}
				</div>
			)}
		</div>
	);
}

export function HalamanKelola() {
	return (
		<RouteGuard title="Kelola penilaian">
			<React.Suspense
				fallback={
					<Card>
						<CardBody className="flex flex-col gap-3">
							<LoadingBar label="Memuat tata kelola penilaian" />
							<SkeletonRow />
							<SkeletonRow />
						</CardBody>
					</Card>
				}
			>
				<KelolaContent />
			</React.Suspense>
		</RouteGuard>
	);
}
