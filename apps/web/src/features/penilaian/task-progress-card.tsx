"use client";

import { CircularGauge } from "@resora/ui/components/gauge";
import { SectionCard } from "@resora/ui/components/section-card";
import { useQuery } from "@tanstack/react-query";
import type * as React from "react";
import { trpc } from "@/utils/trpc";

/** Hitung tugas penilaian rekan (kegiatan + departemen) untuk satu periode. */
export function useTaskProgress(
	evaluationPeriodId: string,
	canEvaluateDepartment: boolean,
) {
	const eventTasksQuery = useQuery({
		...trpc.penilaian.myEventTasks.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId),
		retry: false,
	});
	const deptTasksQuery = useQuery({
		...trpc.penilaian.myDepartmentTasks.queryOptions({ evaluationPeriodId }),
		enabled: Boolean(evaluationPeriodId) && canEvaluateDepartment,
		retry: false,
	});

	let total = 0;
	let done = 0;
	for (const task of eventTasksQuery.data ?? []) {
		total += task.targets.length;
		done += task.targets.filter((t) => Boolean(t.submission)).length;
	}
	if (canEvaluateDepartment) {
		for (const target of deptTasksQuery.data?.targets ?? []) {
			total += 1;
			if (target.submission || target.filledByOther) done += 1;
		}
	}
	return {
		total,
		done,
		pending: total - done,
		isLoading:
			eventTasksQuery.isLoading ||
			(canEvaluateDepartment && deptTasksQuery.isLoading),
	};
}

export interface TaskProgressCardProps {
	evaluationPeriodId: string;
	canEvaluateDepartment: boolean;
	/** Pemilih periode (satu tempat untuk semua tab). */
	periodControl?: React.ReactNode;
	className?: string;
}

/**
 * Kartu progres ala kartu Kehadiran Beranda: angka besar dinilai/total, gauge
 * persen, satu kalimat status, lalu pemilih periode.
 */
export function TaskProgressCard({
	evaluationPeriodId,
	canEvaluateDepartment,
	periodControl,
	className,
}: TaskProgressCardProps) {
	const { total, done, pending, isLoading } = useTaskProgress(
		evaluationPeriodId,
		canEvaluateDepartment,
	);
	const pct = total > 0 ? Math.round((done / total) * 100) : 100;

	return (
		<SectionCard
			title="Progres penilaian"
			tone="peach"
			className={className}
			aria-label="Progres penilaian rekan"
		>
			<div className="flex flex-col gap-4">
				<div className="flex items-center justify-between gap-3">
					<div className="min-w-0">
						<div className="rs-tabular flex items-baseline gap-1.5">
							<span className="rs-text-stat text-[var(--rs-ink)]">
								{isLoading ? "–" : done}
							</span>
							<span className="rs-text-card-title text-[var(--rs-ink-muted)]">
								/ {isLoading ? "–" : total}
							</span>
						</div>
						<p
							className="rs-text-support text-[var(--rs-ink-muted)]"
							data-testid="penilaian-pending-summary"
						>
							{isLoading
								? "Menghitung tugas…"
								: pending > 0
									? `${pending} penilaian belum diisi`
									: "Semua penilaian sudah diisi"}
						</p>
					</div>
					<CircularGauge
						value={isLoading ? 0 : pct}
						ariaLabel="Persentase penilaian rekan yang sudah diisi"
					/>
				</div>
				{periodControl}
			</div>
		</SectionCard>
	);
}
