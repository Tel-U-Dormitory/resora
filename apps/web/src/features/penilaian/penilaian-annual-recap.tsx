"use client";

import { BottomSheet } from "@resora/ui/components/bottom-sheet";
import { Input } from "@resora/ui/components/input";
import { useQuery } from "@tanstack/react-query";
import { Award, CalendarRange, RefreshCw, Search } from "lucide-react";
import { useState } from "react";
import {
	ListMessage,
	ListSkeleton,
	LoadMore,
	StatusDot,
} from "@/components/native/list";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import {
	CompactList,
	CompactRow,
	MetricTile,
	PenilaianSection,
	PenilaianStack,
	PenilaianSurface,
	StatRows,
} from "./penilaian-shared";
import { formatPenilaianScore, penilaianErrorMessage } from "./penilaian-ui";

const MOBILE_PAGE_SIZE = 10;

export function PenilaianAnnualRecap({ srPeriodId }: { srPeriodId: string }) {
	const [search, setSearch] = useState("");
	const [visibleCount, setVisibleCount] = useState(MOBILE_PAGE_SIZE);
	const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
	const annualQuery = useQuery({
		...trpc.penilaian.annualRecap.queryOptions({ srPeriodId }),
		enabled: Boolean(srPeriodId),
		retry: false,
		meta: { errorHandledLocally: true },
	});

	if (annualQuery.isLoading) {
		return <ListSkeleton rows={5} label="Memuat rekap tahunan…" />;
	}
	if (annualQuery.error) {
		return (
			<ListMessage
				alert
				tone="danger"
				title="Gagal memuat rekap tahunan"
				description={penilaianErrorMessage(annualQuery.error)}
				action={
					<Button
						type="button"
						variant="outline"
						size="sm"
						leftIcon={<RefreshCw className="size-3.5" aria-hidden="true" />}
						onClick={() => void annualQuery.refetch()}
					>
						Coba lagi
					</Button>
				}
			/>
		);
	}

	const data = annualQuery.data;
	if (!data) return null;

	// Phone list only; the desktop table always shows every member.
	const needle = search.trim().toLowerCase();
	const matches = data.members.filter(
		(member) =>
			!needle ||
			member.name.toLowerCase().includes(needle) ||
			member.nim.toLowerCase().includes(needle) ||
			member.departmentCode.toLowerCase().includes(needle),
	);
	const selectedMember = data.members.find(
		(member) => member.userId === selectedUserId,
	);

	return (
		<PenilaianStack>
			<PenilaianSurface className="max-md:py-1.5 md:hidden">
				<StatRows
					items={[
						{
							label: "Periode final",
							value: `${data.finalizedPeriodsCount} / ${data.totalPeriods}`,
						},
						{
							label: "SR terevaluasi",
							value: `${data.members.length} SR`,
						},
					]}
				/>
			</PenilaianSurface>
			<div className="hidden gap-3 md:grid md:grid-cols-3">
				<MetricTile
					label="Periode Terdaftar"
					value={`${data.totalPeriods} periode`}
				/>
				<MetricTile
					label="Sudah Final"
					value={`${data.finalizedPeriodsCount} / ${data.totalPeriods}`}
				/>
				<MetricTile
					label="SR Terevaluasi"
					value={`${data.members.length} SR`}
				/>
			</div>

			<PenilaianSection
				mobileCollapsible
				title="Daftar Periode dalam Kepengurusan"
				description="Rekap tahunan mengakumulasi seluruh periode yang sudah berstatus FINAL dalam 1 masa kepengurusan."
			>
				<PenilaianSurface>
					<div className="flex flex-wrap gap-2">
						{data.periods.map((p) => (
							<div
								key={p.id}
								className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/20 px-3 py-2 text-caption"
							>
								<CalendarRange
									className="size-3.5 text-muted-foreground"
									aria-hidden="true"
								/>
								<span className="font-medium text-foreground">{p.name}</span>
								<StatusDot
									tone={
										p.status === "FINAL"
											? "success"
											: p.status === "REVISING"
												? "warning"
												: "info"
									}
								>
									{p.status}
								</StatusDot>
							</div>
						))}
					</div>
				</PenilaianSurface>
			</PenilaianSection>

			<PenilaianSection
				title="Akumulasi Nilai Tahunan SR"
				description="Total skor berbobot kumulatif, rata-rata per triwulan final, poin kehadiran kumulatif, dan penyesuaian poin."
			>
				{data.members.length === 0 ? (
					<ListMessage
						icon={<Award aria-hidden="true" />}
						title="Belum ada periode final"
						description="Finalisasi minimal satu triwulan agar rekap tahunan dapat dihitung otomatis."
					/>
				) : (
					<>
						<div className="overflow-clip rounded-2xl bg-surface shadow-[var(--elevation-card)] md:hidden">
							<div className="relative border-border border-b p-2.5">
								<Search
									aria-hidden="true"
									className="pointer-events-none absolute top-1/2 left-5.5 size-4 -translate-y-1/2 text-text-secondary"
								/>
								<Input
									aria-label="Cari nama, NIM, atau departemen pada rekap tahunan"
									type="search"
									className="pl-9"
									placeholder="Cari nama, NIM, atau departemen…"
									value={search}
									onChange={(event) => {
										setSearch(event.target.value);
										setVisibleCount(MOBILE_PAGE_SIZE);
									}}
								/>
							</div>
							{matches.length === 0 ? (
								<ListMessage
									title="SR tidak ditemukan"
									description="Coba kata kunci lain."
								/>
							) : (
								<CompactList label="Akumulasi nilai tahunan SR">
									{matches.slice(0, visibleCount).map((member) => (
										<CompactRow
											key={member.userId}
											title={member.name}
											supporting={`${member.nim} · ${member.departmentCode} · Rata-rata ${formatPenilaianScore(member.averageWeightedScore)}`}
											trailing={
												<span className="font-semibold text-foreground text-subtitle tabular-nums">
													{formatPenilaianScore(member.cumulativeWeightedScore)}
												</span>
											}
											onClick={() => setSelectedUserId(member.userId)}
										/>
									))}
								</CompactList>
							)}
							{matches.length > visibleCount && (
								<LoadMore
									label={`Tampilkan lagi (${matches.length - visibleCount} SR)`}
									onClick={() =>
										setVisibleCount((count) => count + MOBILE_PAGE_SIZE)
									}
								/>
							)}
						</div>
						<PenilaianSurface className="hidden md:block">
							<div className="overflow-x-auto">
								<table className="w-full text-left text-caption">
									<thead>
										<tr className="border-border/60 border-b text-muted-foreground">
											<th className="px-2.5 py-2">#</th>
											<th className="px-2.5 py-2">Nama SR</th>
											<th className="px-2.5 py-2">Dept</th>
											<th className="px-2.5 py-2">Rincian Triwulan</th>
											<th className="px-2.5 py-2 text-right">Total Berbobot</th>
											<th className="px-2.5 py-2 text-right">Rata-rata</th>
											<th className="px-2.5 py-2 text-right">Poin Hadir</th>
											<th className="px-2.5 py-2 text-right">Net Poin</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-border/40">
										{data.members.map((member, idx) => (
											<tr key={member.userId}>
												<td className="px-2.5 py-2 font-mono text-muted-foreground">
													{idx + 1}
												</td>
												<td className="px-2.5 py-2">
													<div className="font-medium text-foreground">
														{member.name}
													</div>
													<div className="font-mono text-muted-foreground">
														{member.nim}
													</div>
												</td>
												<td className="px-2.5 py-2">{member.departmentCode}</td>
												<td className="px-2.5 py-2">
													<div className="flex flex-wrap gap-1">
														{member.periodScores.map((ps) => (
															<span
																key={ps.evaluationPeriodId}
																className="rounded-md bg-muted/50 px-1.5 py-0.5 font-mono"
															>
																{ps.quarterNumber
																	? `T${ps.quarterNumber}`
																	: ps.periodName}
																: {formatPenilaianScore(ps.totalWeightedScore)}
															</span>
														))}
													</div>
												</td>
												<td className="px-2.5 py-2 text-right font-mono font-semibold text-foreground">
													{formatPenilaianScore(member.cumulativeWeightedScore)}
												</td>
												<td className="px-2.5 py-2 text-right font-mono">
													{formatPenilaianScore(member.averageWeightedScore)}
												</td>
												<td className="px-2.5 py-2 text-right font-mono">
													{formatPenilaianScore(
														member.cumulativeAttendancePoints,
													)}
												</td>
												<td className="px-2.5 py-2 text-right font-mono">
													{member.cumulativeNetAdjustmentPoints > 0 ? "+" : ""}
													{formatPenilaianScore(
														member.cumulativeNetAdjustmentPoints,
													)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</PenilaianSurface>
					</>
				)}
			</PenilaianSection>

			<BottomSheet
				open={Boolean(selectedMember)}
				onOpenChange={(open) => {
					if (!open) setSelectedUserId(null);
				}}
				title={selectedMember?.name ?? "Rekap Tahunan SR"}
				description={
					selectedMember
						? `${selectedMember.nim} · ${selectedMember.departmentCode}`
						: undefined
				}
			>
				{selectedMember && (
					<StatRows
						items={[
							{
								label: "Total berbobot",
								value: formatPenilaianScore(
									selectedMember.cumulativeWeightedScore,
								),
							},
							...selectedMember.periodScores.map((ps) => ({
								label: ps.quarterNumber
									? `Triwulan ${ps.quarterNumber}`
									: ps.periodName,
								value: formatPenilaianScore(ps.totalWeightedScore),
							})),
							{
								label: "Rata-rata",
								value: formatPenilaianScore(
									selectedMember.averageWeightedScore,
								),
							},
							{
								label: "Poin hadir",
								value: formatPenilaianScore(
									selectedMember.cumulativeAttendancePoints,
								),
							},
							{
								label: "Net poin",
								value: `${selectedMember.cumulativeNetAdjustmentPoints > 0 ? "+" : ""}${formatPenilaianScore(selectedMember.cumulativeNetAdjustmentPoints)}`,
							},
						]}
					/>
				)}
			</BottomSheet>
		</PenilaianStack>
	);
}
