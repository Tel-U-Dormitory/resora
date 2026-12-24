import type { Database, DatabaseTransaction } from "@resora/db";
import { dtMemberships } from "@resora/db/schema/dt";
import { and, count, eq, gte, lte, sql } from "drizzle-orm";
import { getActiveBuildings, getDtAccounts } from "../identity/identity.public";

export type ActiveDtCandidate = {
	userId: string;
	nim: string;
	name: string;
	periodName: string;
	departmentCode: string | null;
	buildingId: string | null;
	buildingCode: string | null;
	buildingName: string | null;
	workProgram: string | null;
};

export async function readActiveDtDirectory(
	db: Database | DatabaseTransaction,
	lock = false,
	userId?: string,
): Promise<ActiveDtCandidate[]> {
	const today = sql`(statement_timestamp() AT TIME ZONE 'Asia/Jakarta')::date`;
	const query = db
		.select({
			userId: dtMemberships.userId,
			periodName: dtMemberships.periodName,
			departmentCode: dtMemberships.departmentCode,
			buildingId: dtMemberships.buildingId,
			workProgram: dtMemberships.workProgram,
		})
		.from(dtMemberships)
		.where(
			and(
				userId ? eq(dtMemberships.userId, userId) : undefined,
				eq(dtMemberships.status, "ACTIVE"),
				lte(dtMemberships.startsOn, today),
				gte(dtMemberships.endsOn, today),
			),
		);
	const rows = await (lock ? query.for("share") : query);
	if (!rows.length) return [];
	const [accountById, buildings] = await Promise.all([
		getDtAccounts(
			db,
			rows.map((r) => r.userId),
		),
		getActiveBuildings(db),
	]);
	const bldgById = new Map(buildings.map((b) => [b.id, b]));
	const result: ActiveDtCandidate[] = [];
	for (const row of rows) {
		const account = accountById.get(row.userId);
		const nim = account?.nim?.trim();
		if (!account?.isActive || !nim) {
			continue;
		}
		const bldg = row.buildingId ? bldgById.get(row.buildingId) : undefined;
		result.push({
			userId: row.userId,
			nim,
			name: account.name,
			periodName: row.periodName,
			departmentCode: row.departmentCode,
			buildingId: row.buildingId,
			buildingCode: bldg?.code ?? null,
			buildingName: bldg?.name ?? null,
			workProgram: row.workProgram,
		});
	}
	return result.sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export async function getAllDtUserIds(
	db: Database | DatabaseTransaction,
): Promise<Set<string>> {
	const rows = await db
		.select({ userId: dtMemberships.userId })
		.from(dtMemberships);
	return new Set(rows.map((r) => r.userId));
}

/** Banyaknya calon yang menunggu keputusan; `fresh` yang didaftarkan sejak `since`. */
export async function countCandidates(db: Database, since: Date) {
	const [row] = await db
		.select({
			total: count(),
			fresh: sql<number>`count(*) FILTER (WHERE ${gte(dtMemberships.createdAt, since)})::int`,
		})
		.from(dtMemberships)
		.where(eq(dtMemberships.status, "CANDIDATE"));
	return row ?? { total: 0, fresh: 0 };
}
