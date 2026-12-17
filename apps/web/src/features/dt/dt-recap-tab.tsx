"use client";

import type { AppRouter } from "@resora/api/routers/index";
import type { UseQueryResult } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import { DonutWithLegend } from "@/components/charts/charts";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { dtErrorMessage, dtStatusBadgeClass, dtStatusLabel } from "./dt-ui";

type DtRecap = inferRouterOutputs<AppRouter>["dt"]["participationRecap"];

export function DtRecapTab({
	recapQuery,
}: {
	recapQuery: UseQueryResult<DtRecap, unknown>;
}) {
	return (
		<section aria-labelledby="dt-recap-heading" className="n-panel">
			<div className="space-y-1">
				<h2 id="dt-recap-heading" className="text-foreground text-subtitle">
					Rekap kehadiran & partisipasi DT
				</h2>
				<p className="font-normal text-caption text-muted-foreground">
					Akumulasi undangan event, kehadiran QR/manual, dan keterlibatan
					kepanitiaan. Skor poin partisipasi belum ditetapkan.
				</p>
			</div>

			{recapQuery.data && (
				<dl
					aria-label="Ringkasan rekap partisipasi DT"
					data-keep-cols=""
					className="grid grid-cols-3 divide-x divide-border rounded-2xl bg-surface py-3 shadow-[var(--elevation-card)] md:bg-surface-subtle md:shadow-none"
				>
					{[
						{ label: "Anggota", value: recapQuery.data.totals.members },
						{
							label: "Hadir",
							value: `${recapQuery.data.totals.present}/${recapQuery.data.totals.invited}`,
						},
						{
							label: "Panitia",
							value: recapQuery.data.totals.committeeAssignments,
						},
					].map((stat) => (
						<div key={stat.label} className="min-w-0 px-3 text-center">
							<dt className="truncate font-normal text-caption text-muted-foreground">
								{stat.label}
							</dt>
							<dd className="mt-0.5 text-foreground text-title tabular-nums">
								{stat.value}
							</dd>
						</div>
					))}
				</dl>
			)}

			{recapQuery.data && recapQuery.data.totals.invited > 0 && (
				<DonutWithLegend
					centerValue={`${Math.round(
						(recapQuery.data.totals.present / recapQuery.data.totals.invited) *
							100,
					)}%`}
					centerLabel="Hadir"
					caption={`Dari ${recapQuery.data.totals.invited} undangan event untuk anggota DT yang sesuai filter.`}
					segments={[
						{
							name: "Hadir",
							value: recapQuery.data.totals.present,
							token: "--success-fill",
						},
						{
							name: "Pending",
							value: recapQuery.data.items.reduce(
								(sum, row) => sum + row.attendance.pending,
								0,
							),
							token: "--warning-fill",
						},
						{
							name: "Tidak hadir",
							value: recapQuery.data.items.reduce(
								(sum, row) => sum + row.attendance.absent,
								0,
							),
							token: "--danger-fill",
						},
					]}
				/>
			)}

			{recapQuery.isPending ? (
				<p role="status" className="text-body text-muted-foreground">
					Memuat rekap partisipasi DT…
				</p>
			) : recapQuery.isError ? (
				<div role="alert" className="space-y-3">
					<p className="text-body text-danger">
						{dtErrorMessage(recapQuery.error)}
					</p>
					<Button variant="outline" onClick={() => void recapQuery.refetch()}>
						Coba kembali
					</Button>
				</div>
			) : !recapQuery.data?.items.length ? (
				<EmptyState
					variant="folder"
					title="Belum ada data rekap partisipasi"
					description="Tidak ada anggota DT yang sesuai filter untuk direkap."
				/>
			) : (
				<>
					<ul className="grid gap-2 md:hidden">
						{recapQuery.data.items.map((row) => (
							<li
								key={row.membershipId}
								className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-2xl border border-border bg-surface px-4 py-3 shadow-[var(--elevation-card)]"
							>
								<p className="truncate text-foreground text-subtitle">
									{row.name}
								</p>
								<p className="row-span-2 text-right">
									<span className="block text-foreground text-title tabular-nums">
										{row.attendance.present}/{row.attendance.invited}
									</span>
									<span className="font-normal text-caption text-muted-foreground">
										hadir
									</span>
								</p>
								<p className="truncate font-normal text-caption text-muted-foreground">
									{row.nim} · {dtStatusLabel(row.effectiveStatus)}
								</p>
								{(row.attendance.pending > 0 ||
									row.attendance.absent > 0 ||
									row.committeeCount > 0) && (
									<p className="col-span-2 flex flex-wrap gap-x-3 gap-y-0.5 font-normal text-caption tabular-nums">
										{row.attendance.pending > 0 && (
											<span className="text-warning">
												Pending {row.attendance.pending}
											</span>
										)}
										{row.attendance.absent > 0 && (
											<span className="text-danger">
												Tidak hadir {row.attendance.absent}
											</span>
										)}
										{row.committeeCount > 0 && (
											<span className="text-muted-foreground">
												Panitia {row.committeeCount}
											</span>
										)}
									</p>
								)}
							</li>
						))}
					</ul>
					<div className="hidden overflow-x-auto md:block">
						<table className="w-full border-collapse text-left text-body">
							<thead>
								<tr className="border-border border-b font-normal text-caption text-muted-foreground">
									<th className="px-3 py-2 font-semibold">Anggota DT</th>
									<th className="px-3 py-2 font-semibold">Status</th>
									<th className="px-3 py-2 text-right font-semibold">
										Diundang
									</th>
									<th className="px-3 py-2 text-right font-semibold">Hadir</th>
									<th className="px-3 py-2 text-right font-semibold">
										Pending
									</th>
									<th className="px-3 py-2 text-right font-semibold">
										Tidak Hadir
									</th>
									<th className="px-3 py-2 text-right font-semibold">
										Panitia
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border tabular-nums">
								{recapQuery.data.items.map((row) => (
									<tr key={row.membershipId}>
										<td className="px-3 py-2.5">
											<p className="font-semibold">{row.name}</p>
											<p className="font-normal text-caption text-muted-foreground">
												{row.nim} · {row.periodName}
											</p>
										</td>
										<td className="px-3 py-2.5">
											<span
												className={`inline-flex rounded-full border px-2 py-0.5 text-caption ${dtStatusBadgeClass(row.effectiveStatus)}`}
											>
												{dtStatusLabel(row.effectiveStatus)}
											</span>
										</td>
										<td className="px-3 py-2.5 text-right">
											{row.attendance.invited}
										</td>
										<td className="px-3 py-2.5 text-right font-semibold text-success">
											{row.attendance.present}
										</td>
										<td className="px-3 py-2.5 text-right text-warning">
											{row.attendance.pending}
										</td>
										<td className="px-3 py-2.5 text-right text-danger">
											{row.attendance.absent}
										</td>
										<td className="px-3 py-2.5 text-right">
											{row.committeeCount}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}
		</section>
	);
}
