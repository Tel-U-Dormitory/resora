import type { Database } from "@resora/db";
import { evaluationPeriods } from "@resora/db/schema/penilaian";
import { eq } from "drizzle-orm";
import { loadPeriodDataset } from "./penilaian-analytics.service";

const round = (value: number) => Math.round(value * 100) / 100;

// Only FINAL results are exposed (FR-06): drafts, OPEN/REVISING periods, confidential
// comments and raw GForm answers never leave Penilaian. Aggregate only.
export async function readFinalEvaluationAggregate(db: Database) {
	return db.transaction(
		async (tx) => {
			const [period] = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.isActive, true))
				.limit(1);
			if (!period)
				return { state: "missing_period" as const, periodName: null };
			if (period.status !== "FINAL")
				return {
					state: "not_final" as const,
					periodId: period.id,
					periodName: period.name,
				};
			const dataset = await loadPeriodDataset(tx, period);
			const scored = dataset.members.filter(
				(m): m is typeof m & { totalWeightedScore: number } =>
					m.isComplete && m.totalWeightedScore !== null,
			);
			const total = dataset.members.length;
			const byDepartment = new Map<string, { n: number; sum: number }>();
			for (const m of scored) {
				const row = byDepartment.get(m.departmentCode) ?? { n: 0, sum: 0 };
				row.n += 1;
				row.sum += m.totalWeightedScore;
				byDepartment.set(m.departmentCode, row);
			}
			return {
				state: "ready" as const,
				periodId: period.id,
				periodName: period.name,
				finalizedAt: period.finalizedAt,
				memberCount: total,
				assessedCount: scored.length,
				unassessedCount: total - scored.length,
				averageScore: scored.length
					? round(
							scored.reduce((s, m) => s + m.totalWeightedScore, 0) /
								scored.length,
						)
					: null,
				meetsThresholdCount: dataset.members.filter(
					(m) => m.thresholdStatus === "MEMENUHI_STANDAR",
				).length,
				needsImprovementCount: dataset.members.filter(
					(m) => m.thresholdStatus === "PERLU_PENINGKATAN",
				).length,
				netAdjustmentPoints: round(
					dataset.members.reduce((s, m) => s + m.netAdjustmentPoints, 0),
				),
				byDepartment: [...byDepartment.entries()]
					.map(([departmentCode, row]) => ({
						departmentCode,
						assessedCount: row.n,
						averageScore: round(row.sum / row.n),
					}))
					.sort((a, b) => a.departmentCode.localeCompare(b.departmentCode)),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
