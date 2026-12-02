import type { Database } from "@resora/db";
import { violationsReports } from "@resora/db/schema/violations";
import { and, count, desc, gte, isNull, lte } from "drizzle-orm";

export type ViolationAggregateInput = { dateFrom: string; dateTo: string };

// Aggregate-only read for institutional oversight (summary permission). Offender
// identity, reporter, narrative and internal notes never leave Violations.
export async function readViolationAggregate(
	db: Database,
	input: ViolationAggregateInput,
) {
	return db.transaction(
		async (tx) => {
			const filter = and(
				isNull(violationsReports.deletedAt),
				gte(violationsReports.incidentDate, input.dateFrom),
				lte(violationsReports.incidentDate, input.dateTo),
			);
			const [total] = await tx
				.select({ total: count() })
				.from(violationsReports)
				.where(filter);
			const byType = await tx
				.select({
					violationType: violationsReports.violationType,
					count: count(),
				})
				.from(violationsReports)
				.where(filter)
				.groupBy(violationsReports.violationType)
				.orderBy(desc(count()), violationsReports.violationType);
			const byBuilding = await tx
				.select({
					buildingName: violationsReports.recordedBuildingName,
					count: count(),
				})
				.from(violationsReports)
				.where(filter)
				.groupBy(violationsReports.recordedBuildingName)
				.orderBy(desc(count()), violationsReports.recordedBuildingName);
			return {
				totalActive: total?.total ?? 0,
				byType,
				byBuilding,
				period: { dateFrom: input.dateFrom, dateTo: input.dateTo },
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
