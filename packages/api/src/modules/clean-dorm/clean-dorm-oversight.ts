import type { Database } from "@resora/db";
import {
	cleanDormInspections,
	cleanDormPeriods,
	cleanDormRoomTargets,
} from "@resora/db/schema/clean-dorm";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";

// Building-level cleanliness aggregate for institutional oversight. Room labels,
// inspector identity, descriptions and resident-conflict notes never leave Clean-Dorm
// (room location and occupant identity are restricted fields).
export async function readCleanlinessAggregate(
	db: Database,
	input: { periodLimit: number },
) {
	return db.transaction(
		async (tx) => {
			const periods = await tx
				.select({
					id: cleanDormPeriods.id,
					name: cleanDormPeriods.name,
					startsAt: cleanDormPeriods.startsAt,
					endsAt: cleanDormPeriods.endsAt,
				})
				.from(cleanDormPeriods)
				.orderBy(desc(cleanDormPeriods.startsAt), desc(cleanDormPeriods.id))
				.limit(input.periodLimit);
			const ids = periods.map((period) => period.id);
			if (!ids.length) return { periods: [] };
			const targets = await tx
				.select({
					periodId: cleanDormRoomTargets.periodId,
					buildingName: cleanDormRoomTargets.buildingName,
					targetRooms: sql<number>`count(*)::int`,
				})
				.from(cleanDormRoomTargets)
				.where(inArray(cleanDormRoomTargets.periodId, ids))
				.groupBy(
					cleanDormRoomTargets.periodId,
					cleanDormRoomTargets.buildingName,
				);
			const inspected = await tx
				.select({
					periodId: cleanDormInspections.periodId,
					buildingName: cleanDormRoomTargets.buildingName,
					inspectedRooms: sql<number>`count(distinct ${cleanDormInspections.roomId})::int`,
					averageScore: sql<
						number | null
					>`avg((${cleanDormInspections.bathroom} + ${cleanDormInspections.room} + ${cleanDormInspections.odor}) / 3.0)::float8`,
				})
				.from(cleanDormInspections)
				.innerJoin(
					cleanDormRoomTargets,
					and(
						eq(cleanDormRoomTargets.periodId, cleanDormInspections.periodId),
						eq(cleanDormRoomTargets.roomId, cleanDormInspections.roomId),
					),
				)
				.where(
					and(
						inArray(cleanDormInspections.periodId, ids),
						isNotNull(cleanDormInspections.finalizedAt),
						isNotNull(cleanDormInspections.bathroom),
						isNotNull(cleanDormInspections.room),
						isNotNull(cleanDormInspections.odor),
					),
				)
				.groupBy(
					cleanDormInspections.periodId,
					cleanDormRoomTargets.buildingName,
				);
			return {
				periods: periods.map((period) => {
					const buildings = targets
						.filter((row) => row.periodId === period.id)
						.map((row) => {
							const done = inspected.find(
								(item) =>
									item.periodId === period.id &&
									item.buildingName === row.buildingName,
							);
							return {
								buildingName: row.buildingName,
								targetRooms: row.targetRooms,
								inspectedRooms: done?.inspectedRooms ?? 0,
								averageScore:
									done?.averageScore == null
										? null
										: Math.round(done.averageScore * 100) / 100,
							};
						})
						.sort((a, b) => a.buildingName.localeCompare(b.buildingName, "id"));
					const scored = buildings.filter((b) => b.averageScore !== null);
					const weight = scored.reduce((sum, b) => sum + b.inspectedRooms, 0);
					return {
						...period,
						targetRooms: buildings.reduce((s, b) => s + b.targetRooms, 0),
						inspectedRooms: buildings.reduce((s, b) => s + b.inspectedRooms, 0),
						averageScore: weight
							? Math.round(
									(scored.reduce(
										(sum, b) => sum + (b.averageScore ?? 0) * b.inspectedRooms,
										0,
									) /
										weight) *
										100,
								) / 100
							: null,
						buildings,
					};
				}),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
