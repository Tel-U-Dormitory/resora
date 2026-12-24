import type { Database } from "@resora/db";
import { violationsReports } from "@resora/db/schema/violations";
import { and, count, desc, gte, isNull, lte } from "drizzle-orm";
import { readBuildingDirectory } from "../identity/identity.public";

/** Jumlah laporan per jenis dan per gedung. Pelaku, pelapor, dan kronologi tidak ikut dibaca. */
export async function readViolationAggregate(
	db: Database,
	{ dateFrom, dateTo }: { dateFrom: string; dateTo: string },
) {
	const filter = and(
		isNull(violationsReports.deletedAt),
		gte(violationsReports.incidentDate, dateFrom),
		lte(violationsReports.incidentDate, dateTo),
	);
	const [byType, byBuilding, buildings] = await Promise.all([
		db
			.select({ kunci: violationsReports.violationType, jumlah: count() })
			.from(violationsReports)
			.where(filter)
			.groupBy(violationsReports.violationType)
			.orderBy(desc(count()), violationsReports.violationType),
		db
			.select({ id: violationsReports.recordedBuildingId, jumlah: count() })
			.from(violationsReports)
			.where(filter)
			.groupBy(violationsReports.recordedBuildingId)
			.orderBy(desc(count()), violationsReports.recordedBuildingId),
		readBuildingDirectory(db),
	]);
	return {
		jumlah: byType.reduce((sum, row) => sum + row.jumlah, 0),
		perJenis: byType,
		perGedung: byBuilding.map(({ id, jumlah }) => ({
			kunci: buildings.get(id)?.code ?? null,
			jumlah,
		})),
	};
}
