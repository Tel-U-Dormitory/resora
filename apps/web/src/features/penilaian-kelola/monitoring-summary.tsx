"use client";

import { Button } from "@resora/ui/components/button";
import { Card } from "@resora/ui/components/card";
import { ProgressBar } from "@resora/ui/components/gauge";
import { Sheet } from "@resora/ui/components/sheet";
import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { trpc } from "@/utils/trpc";
import { MonitoringPanel } from "./monitoring-panel";

export interface MonitoringSummaryProps {
	evaluationPeriodId: string;
}

/**
 * Strip progres di atas Rekap SR (pengganti tab Pantauan). Rincian per
 * departemen & kegiatan dibuka di lembar, bukan tab terpisah.
 */
export function MonitoringSummary({
	evaluationPeriodId,
}: MonitoringSummaryProps) {
	const [open, setOpen] = React.useState(false);
	const monitoringQuery = useQuery({
		...trpc.penilaian.monitoring.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});

	const mon = monitoringQuery.data;
	if (!mon) return null;

	const pct =
		mon.totalRosterCount > 0
			? Math.round((mon.assessedCount / mon.totalRosterCount) * 100)
			: 0;
	const incomplete = mon.totalRosterCount - mon.assessedCount;

	return (
		<>
			<Card
				padding="default"
				className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5 print:hidden"
				data-testid="rekap-monitoring-summary"
			>
				<div className="min-w-0 flex-1">
					<div className="flex items-baseline justify-between gap-2">
						<p className="rs-text-item text-[var(--rs-ink)]">
							Progres pengisian
						</p>
						<p className="rs-text-meta rs-tabular text-[var(--rs-ink-muted)]">
							{mon.assessedCount}/{mon.totalRosterCount} SR lengkap · {pct}%
						</p>
					</div>
					<div className="mt-2">
						<ProgressBar value={pct} ariaLabel="Progres pengisian semua SR" />
					</div>
					{incomplete > 0 && (
						<p className="rs-text-meta mt-1.5 text-[var(--rs-ink-muted)]">
							{incomplete} SR belum lengkap
							{mon.uncategorizedEventCount > 0
								? ` · ${mon.uncategorizedEventCount} kegiatan belum berkategori`
								: ""}
						</p>
					)}
				</div>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					className="self-start sm:self-center"
					data-testid="rekap-monitoring-open"
					onClick={() => setOpen(true)}
				>
					Lihat rincian
				</Button>
			</Card>

			<Sheet
				open={open}
				onOpenChange={setOpen}
				side="right"
				title="Progres pengisian"
				description="Per departemen, per kegiatan, dan SR yang belum lengkap."
			>
				{open && <MonitoringPanel evaluationPeriodId={evaluationPeriodId} />}
			</Sheet>
		</>
	);
}
