import type { Database } from "@resora/db";
import { dailyLogs } from "@resora/db/schema/daily-log";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getBuildingNames } from "../identity/identity.public";

export type PublishedDailyLogInput = {
	dateFrom: string;
	dateTo: string;
	limit: number;
	offset: number;
};

// Institutional archive: submitted, non-restricted reports only. Author identity,
// narrative body, attachments and review notes stay in Daily-log; the narrative is
// withheld until PM decides what Ditmawa may read (see Ditmawa dashboard PRD).
export async function readPublishedDailyLogs(
	db: Database,
	input: PublishedDailyLogInput,
) {
	return db.transaction(
		async (tx) => {
			const where = and(
				eq(dailyLogs.status, "SUBMITTED"),
				eq(dailyLogs.isRestricted, false),
				gte(dailyLogs.activityDate, input.dateFrom),
				lte(dailyLogs.activityDate, input.dateTo),
			);
			const [total] = await tx
				.select({ total: sql<number>`count(*)::int` })
				.from(dailyLogs)
				.where(where);
			const rows = await tx
				.select({
					id: dailyLogs.id,
					activityDate: dailyLogs.activityDate,
					activityType: dailyLogs.activityType,
					contextType: dailyLogs.contextType,
					contextBuildingId: dailyLogs.contextBuildingId,
					contextDepartmentCode: dailyLogs.contextDepartmentCode,
					contextEventTitle: dailyLogs.contextEventTitle,
					location: dailyLogs.location,
					summary: dailyLogs.summary,
					reviewStatus: dailyLogs.reviewStatus,
					submittedAt: dailyLogs.submittedAt,
				})
				.from(dailyLogs)
				.where(where)
				.orderBy(desc(dailyLogs.activityDate), desc(dailyLogs.id))
				.limit(input.limit)
				.offset(input.offset);
			const buildingNames = await getBuildingNames(
				tx,
				rows
					.map((row) => row.contextBuildingId)
					.filter((id): id is string => !!id),
			);
			return {
				total: total?.total ?? 0,
				items: rows.map(({ contextBuildingId, ...row }) => ({
					...row,
					contextLabel:
						row.contextType === "GEDUNG"
							? (buildingNames.get(contextBuildingId ?? "") ?? "Gedung")
							: row.contextType === "DEPARTEMEN"
								? (row.contextDepartmentCode ?? "Departemen")
								: (row.contextEventTitle ?? "Kegiatan"),
				})),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
