"use client";

import { ChartBar, CheckCircle, Warning } from "@phosphor-icons/react";
import { Badge } from "@resora/ui/components/badge";
import { Card, CardBody, CardHeader } from "@resora/ui/components/card";
import { EmptyState } from "@resora/ui/components/empty-state";
import { ProgressBar } from "@resora/ui/components/gauge";
import { SkeletonRow } from "@resora/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { LoadingBar } from "@resora/ui/components/loading-bar";
import { trpc } from "@/utils/trpc";

export interface MonitoringPanelProps {
	evaluationPeriodId: string;
}

export function MonitoringPanel({ evaluationPeriodId }: MonitoringPanelProps) {
	const monitoringQuery = useQuery({
		...trpc.penilaian.monitoring.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	const completenessQuery = useQuery({
		...trpc.penilaian.completenessStatus.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	if (monitoringQuery.isLoading || completenessQuery.isLoading) {
		return (
			<Card>
				<CardBody className="flex flex-col gap-3">
					<LoadingBar label="Memuat progres pengisian" />
					<SkeletonRow />
					<SkeletonRow />
					<SkeletonRow />
				</CardBody>
			</Card>
		);
	}

	const mon = monitoringQuery.data;
	const comp = completenessQuery.data;

	if (!mon || !comp) {
		return (
			<EmptyState
				illustration={<ChartBar size={40} />}
				title="Data monitoring belum tersedia"
				description="Progres pengisian penilaian akan muncul saat periode aktif memiliki roster SR."
			/>
		);
	}

	const pctAll =
		mon.totalRosterCount > 0
			? Math.round((mon.assessedCount / mon.totalRosterCount) * 100)
			: 0;
	const pctGform =
		mon.gform.targetCount > 0
			? Math.round((mon.gform.evaluatedCount / mon.gform.targetCount) * 100)
			: 0;

	return (
		<div className="flex flex-col gap-5" data-testid="kelola-monitoring-panel">
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						SR lengkap semua komponen
					</p>
					<p className="rs-text-section rs-tabular mt-1 text-[var(--rs-ink)]">
						{mon.assessedCount}/{mon.totalRosterCount} ({pctAll}%)
					</p>
					<div className="mt-2">
						<ProgressBar value={pctAll} ariaLabel="Kelengkapan SR" />
					</div>
				</Card>
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						GForm SR & Maba terisi
					</p>
					<p className="rs-text-section rs-tabular mt-1 text-[var(--rs-ink)]">
						{mon.gform.evaluatedCount}/{mon.gform.targetCount} ({pctGform}%)
					</p>
					<div className="mt-2">
						<ProgressBar value={pctGform} ariaLabel="Progres GForm" />
					</div>
				</Card>
				<Card padding="default">
					<p className="rs-text-caption text-[var(--rs-ink-muted)]">
						Kesiapan kunci periode
					</p>
					<div className="mt-2">
						<Badge
							tone={
								mon.readinessStatus === "SIAP_DIFINALISASI" ||
								mon.readinessStatus === "FINAL"
									? "success"
									: "warning"
							}
						>
							{mon.readinessStatus}
						</Badge>
					</div>
					<p className="rs-text-caption rs-tabular mt-2 text-[var(--rs-ink-muted)]">
						{mon.uncategorizedEventCount} kegiatan belum berkategori
					</p>
				</Card>
			</div>

			<Card as="section" aria-label="Progres penilaian departemen">
				<CardHeader
					title="Progres penilaian departemen"
					action={
						<Badge
							tone={
								mon.department.targetCount > 0 &&
								mon.department.evaluatedCount >= mon.department.targetCount
									? "success"
									: "warning"
							}
						>
							<span className="rs-tabular">
								{mon.department.evaluatedCount}/{mon.department.targetCount}{" "}
								dinilai
							</span>
						</Badge>
					}
				/>
				<CardBody className="flex flex-col gap-3 pt-0">
					<ProgressBar
						value={
							mon.department.targetCount > 0
								? Math.round(
										(mon.department.evaluatedCount /
											mon.department.targetCount) *
											100,
									)
								: 0
						}
						ariaLabel="Progres penilaian departemen"
					/>
					{mon.department.pendingEvaluators.length === 0 ? (
						<p className="rs-text-support text-[var(--rs-ink-muted)]">
							Tidak ada penilai departemen yang menunggu pengisian.
						</p>
					) : (
						<div className="flex flex-col divide-y divide-[var(--rs-line)]">
							{mon.department.pendingEvaluators.map((ev) => (
								<div
									key={ev.userId}
									className="flex items-center justify-between gap-2 py-2"
								>
									<div>
										<p className="rs-text-item text-[var(--rs-ink)]">
											{ev.name}
										</p>
										<p className="rs-text-caption text-[var(--rs-ink-muted)]">
											{ev.departmentCode} · {ev.positionCode}
										</p>
									</div>
									<Badge tone="warning">
										<span className="rs-tabular">{ev.remaining} belum</span>
									</Badge>
								</div>
							))}
						</div>
					)}
				</CardBody>
			</Card>

			{mon.events.length > 0 && (
				<Card as="section" aria-label="Progres penilaian kegiatan">
					<CardHeader title="Progres penilaian per event" />
					<CardBody className="flex flex-col gap-3 pt-0">
						{mon.events.map((evt) => {
							const pct =
								evt.expectedPairs > 0
									? Math.round((evt.submittedPairs / evt.expectedPairs) * 100)
									: 0;
							return (
								<div key={evt.periodEventId} className="flex flex-col gap-1">
									<div className="flex items-center justify-between gap-2">
										<span className="rs-text-item text-[var(--rs-ink)]">
											{evt.title}
										</span>
										<Badge tone={pct >= 100 ? "success" : "warning"}>
											<span className="rs-tabular">
												{evt.submittedPairs}/{evt.expectedPairs} ({pct}%)
											</span>
										</Badge>
									</div>
									<ProgressBar value={pct} ariaLabel={evt.title} />
								</div>
							);
						})}
					</CardBody>
				</Card>
			)}

			<Card as="section" aria-label="SR belum lengkap">
				<CardHeader
					title={`SR belum lengkap (${comp.incompleteMembers.length})`}
					action={
						comp.incompleteMembers.length === 0 ? (
							<Badge
								tone="success"
								icon={<CheckCircle size={14} weight="fill" />}
							>
								Semua lengkap
							</Badge>
						) : (
							<Warning
								size={20}
								weight="fill"
								className="text-[var(--rs-warning-ink)]"
								aria-hidden="true"
							/>
						)
					}
				/>
				<CardBody className="flex flex-col divide-y divide-[var(--rs-line)] p-0">
					{comp.incompleteMembers.length === 0 ? (
						<p className="rs-text-support px-5 py-4 text-[var(--rs-ink-muted)]">
							Seluruh SR aktif telah memenuhi komponen penilaian.
						</p>
					) : (
						comp.incompleteMembers.map((member) => (
							<div
								key={member.userId}
								className="flex flex-col gap-1 px-5 py-3 sm:flex-row sm:items-center sm:justify-between"
							>
								<div>
									<p className="rs-text-item text-[var(--rs-ink)]">
										{member.name}
									</p>
									<p className="rs-text-caption text-[var(--rs-ink-muted)]">
										{member.departmentCode} · Kurang:{" "}
										{member.missingComponents.join(", ") || "—"}
									</p>
								</div>
								<Badge tone="warning">
									<span className="rs-tabular">
										{Math.round(member.completionPercentage)}%
									</span>
								</Badge>
							</div>
						))
					)}
				</CardBody>
			</Card>
		</div>
	);
}
