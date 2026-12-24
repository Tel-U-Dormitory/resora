import type { Database } from "@resora/db";
import {
	evaluationDepartmentScores,
	evaluationEventScores,
	evaluationGformResponses,
	evaluationPeriods,
	evaluationResultSnapshots,
} from "@resora/db/schema/penilaian";
import { and, desc, eq, gte, ne, sql } from "drizzle-orm";
import { loadPeriodDataset } from "./penilaian-analytics.service";

const average = (scores: readonly number[]) =>
	scores.length
		? scores.reduce((sum, score) => sum + score, 0) / scores.length
		: null;

/**
 * Hasil tiap periode penilaian pada satu masa jabatan, terbaru dulu. Hanya yang
 * sudah final yang membawa angka; nilai sementara dan komentar tidak ikut (FR-06).
 */
export function readFinalEvaluationAggregate(db: Database, srPeriodId: string) {
	return db.transaction(
		async (tx) => {
			const periods = await tx
				.select()
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.srPeriodId, srPeriodId))
				.orderBy(desc(evaluationPeriods.startsOn), desc(evaluationPeriods.id));
			const results = [];
			for (const period of periods) {
				const { id, name } = period;
				if (period.status !== "FINAL") {
					results.push({ id, name, final: false as const });
					continue;
				}
				const { members } = await loadPeriodDataset(tx, period);
				const scored = members.flatMap((member) =>
					member.totalWeightedScore === null
						? []
						: [{ ...member, score: member.totalWeightedScore }],
				);
				results.push({
					id,
					name,
					final: true as const,
					average: average(scored.map((member) => member.score)),
					assessed: scored.length,
					// Tanpa ambang, tidak ada yang bisa disebut memenuhi standar.
					meetsThreshold:
						period.performanceThreshold === null
							? null
							: scored.filter(
									(member) => member.thresholdStatus === "MEMENUHI_STANDAR",
								).length,
					byDepartment: new Map(
						[...Map.groupBy(scored, (member) => member.departmentCode)].map(
							([code, rows]) => [
								code,
								{
									average: average(rows.map((member) => member.score)),
									assessed: rows.length,
								},
							],
						),
					),
				});
			}
			return results;
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

/** Periode terbaru yang nilai akhirnya sudah memuat pengguna. */
export async function readLatestOwnResult(
	db: Database,
	userId: string,
	since: Date,
) {
	const [row] = await db
		.select({
			id: evaluationPeriods.id,
			name: evaluationPeriods.name,
			finalizedAt: evaluationPeriods.finalizedAt,
		})
		.from(evaluationPeriods)
		.innerJoin(
			evaluationResultSnapshots,
			and(
				eq(evaluationResultSnapshots.evaluationPeriodId, evaluationPeriods.id),
				eq(evaluationResultSnapshots.version, evaluationPeriods.version),
				eq(evaluationResultSnapshots.targetUserId, userId),
			),
		)
		.where(
			and(
				eq(evaluationPeriods.status, "FINAL"),
				gte(evaluationPeriods.finalizedAt, since),
			),
		)
		.orderBy(desc(evaluationPeriods.finalizedAt))
		.limit(1);
	return row?.finalizedAt ? { ...row, finalizedAt: row.finalizedAt } : null;
}

/** Banyaknya komentar anonim untuk pengguna pada periode yang sedang berjalan. */
export async function readOwnFeedbackCount(
	db: Database,
	userId: string,
	since: Date,
) {
	const [period] = await db
		.select({ id: evaluationPeriods.id, name: evaluationPeriods.name })
		.from(evaluationPeriods)
		.where(
			and(
				eq(evaluationPeriods.isActive, true),
				ne(evaluationPeriods.status, "FINAL"),
			),
		)
		.limit(1);
	if (!period) return null;
	const sources = [
		{
			table: evaluationEventScores,
			time: evaluationEventScores.submittedAt,
		},
		{
			table: evaluationDepartmentScores,
			time: evaluationDepartmentScores.submittedAt,
		},
		{
			table: evaluationGformResponses,
			time: evaluationGformResponses.importedAt,
		},
	];
	const counts = await Promise.all(
		sources.map(async ({ table, time }) => {
			const [row] = await db
				.select({
					total: sql<number>`count(*)::int`,
					recent: sql<number>`count(*) FILTER (WHERE ${gte(time, since)})::int`,
				})
				.from(table)
				.where(
					and(
						eq(table.evaluationPeriodId, period.id),
						eq(table.targetUserId, userId),
						eq(table.commentModerationStatus, "VISIBLE"),
						sql`length(btrim(${table.comment})) > 0`,
					),
				);
			return row ?? { total: 0, recent: 0 };
		}),
	);
	return counts.some((row) => row.recent > 0)
		? { ...period, total: counts.reduce((sum, row) => sum + row.total, 0) }
		: null;
}
