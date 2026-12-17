"use client";

import { ChartBar } from "@phosphor-icons/react";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { SelectField } from "@resora/ui/components/field";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@resora/ui/components/table";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { useAccess } from "@/components/providers";
import { RouteGuard } from "@/components/route-guard";
import { trpc } from "@/utils/trpc";

export default function PoinKehadiranPage() {
	const { access } = useAccess();
	const periodsQuery = useQuery({
		...trpc.attendance.pointsPeriods.queryOptions(),
		enabled: access.authenticated,
		retry: false,
	});

	const periods = periodsQuery.data ?? [];
	const [selectedPeriodId, setSelectedPeriodId] = React.useState("");
	const activePeriodId = selectedPeriodId || periods[0]?.periodId || "";

	const recapQuery = useQuery({
		...trpc.attendance.pointsRecap.queryOptions({ periodId: activePeriodId }),
		enabled: Boolean(activePeriodId),
		retry: false,
	});

	return (
		<RouteGuard title="Poin kehadiran">
			<div className="flex flex-col gap-5" data-testid="screen-ABS-12">
				<h1 className="rs-text-display text-[var(--rs-ink)]">
					Poin kehadiran
					<span className="text-[var(--rs-accent)]" aria-hidden="true">
						.
					</span>
				</h1>

				{periods.length > 0 && (
					<div className="max-w-sm">
						<SelectField
							id="points-period"
							label="Periode"
							value={activePeriodId}
							onChange={(e) => setSelectedPeriodId(e.target.value)}
							options={periods.map((p) => ({
								value: p.periodId,
								label: p.name,
							}))}
						/>
					</div>
				)}

				{periodsQuery.isLoading || recapQuery.isLoading ? (
					<Card padding="none" className="p-2">
						<SkeletonRow />
						<SkeletonRow />
					</Card>
				) : (recapQuery.data?.participants.length ?? 0) === 0 ? (
					<EmptyState
						illustration={<ChartBar size={44} weight="duotone" />}
						title="Belum ada matriks poin kehadiran"
						description="Matriks poin kehadiran Senior Resident akan muncul setelah periode memiliki kegiatan dinilai."
					/>
				) : (
					<Table
						caption="Matriks poin kehadiran Senior Resident"
						toolbar={
							<span className="rs-text-subhead text-[var(--rs-ink)]">
								Keterangan: — tidak diundang · 0 belum hadir · angka = poin
							</span>
						}
					>
						<TableHeader>
							<TableRow>
								<TableHead>Nama</TableHead>
								<TableHead>Gedung</TableHead>
								<TableHead className="text-right">Hadir</TableHead>
								<TableHead className="text-right">Total poin</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{recapQuery.data?.participants.map((row) => (
								<TableRow key={row.userId}>
									<TableCell>{row.name}</TableCell>
									<TableCell>{row.currentBuildingName ?? "—"}</TableCell>
									<TableCell numeric>{row.attendedCount}</TableCell>
									<TableCell numeric>{row.totalPoints}</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}

				<Card>
					<CardHeader eyebrow="LEGEND" title="Arti tanda pada matriks" />
					<CardBody>
						<p className="rs-text-callout text-[var(--rs-ink-muted)]">
							Tanda <strong>—</strong> berarti tidak termasuk undangan,{" "}
							<strong>0</strong> berarti tidak hadir atau terlambat tanpa izin,
							dan angka menunjukkan poin kehadiran terhitung.
						</p>
					</CardBody>
				</Card>
			</div>
		</RouteGuard>
	);
}
