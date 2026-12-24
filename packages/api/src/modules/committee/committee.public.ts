import type { Database, DatabaseTransaction } from "@resora/db";
import {
	type CommitteeEvaluationScope,
	committeeDivisions,
	committeeMembers,
	committeePositionCatalog,
	committees,
	DEFAULT_COMMITTEE_POSITION_CATALOG,
} from "@resora/db/schema/committee";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";

export {
	type BonusPosition,
	type CommitteeEventCategory,
	resolvePositionBonus,
	scoredCategory,
} from "./committee.bonus";
export {
	committeeBonusHolder,
	readCommitteeBonusSources,
	updateCommitteeBonus,
} from "./committee.bonus.service";
export { updateCommitteeBonusSchema } from "./committee.schema";
export type { CommitteeEvaluationScope };

export async function readCommitteePositionCatalog(
	db: Database | DatabaseTransaction,
	onlyActive = true,
) {
	const base = db
		.select({
			code: committeePositionCatalog.code,
			label: committeePositionCatalog.label,
			evaluationScope: committeePositionCatalog.evaluationScope,
			sortOrder: committeePositionCatalog.sortOrder,
			isSystemDefault: committeePositionCatalog.isSystemDefault,
			isActive: committeePositionCatalog.isActive,
		})
		.from(committeePositionCatalog);
	const rows = await (onlyActive
		? base.where(eq(committeePositionCatalog.isActive, true))
		: base);
	if (rows.length > 0) {
		return [...rows].sort(
			(a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code),
		);
	}
	return DEFAULT_COMMITTEE_POSITION_CATALOG.map((item) => ({
		...item,
		isSystemDefault: true,
		isActive: true,
	}));
}

// Backend-only attendance contract. Callers enforce event authorization.
// Committee SHARE precedes event/session/identity locks; CRUD takes committee UPDATE first.
export async function getCommitteeRoster(
	db: Database | DatabaseTransaction,
	committeeId: string,
	lock = false,
) {
	const query = db
		.select({ id: committees.id, name: committees.name })
		.from(committees)
		.where(eq(committees.id, committeeId));
	const [committee] = await (lock ? query.for("share") : query);
	if (!committee)
		throw new TRPCError({
			code: "BAD_REQUEST",
			message: "EVENT_COMMITTEE_UNAVAILABLE",
		});
	const members = await db
		.select({
			userId: committeeMembers.userId,
			committeeDivision: committeeDivisions.name,
			committeePosition: committeeMembers.positionCode,
		})
		.from(committeeMembers)
		.innerJoin(
			committeeDivisions,
			and(
				eq(committeeDivisions.id, committeeMembers.divisionId),
				eq(committeeDivisions.committeeId, committeeMembers.committeeId),
			),
		)
		.where(eq(committeeMembers.committeeId, committeeId));
	return { ...committee, members };
}

export async function listCommitteesForUsers(
	db: Database | DatabaseTransaction,
	userIds: readonly string[],
) {
	if (!userIds.length) return [];
	return db
		.select({
			userId: committeeMembers.userId,
			committeeId: committees.id,
			committeeName: committees.name,
			divisionName: committeeDivisions.name,
			positionCode: committeeMembers.positionCode,
		})
		.from(committeeMembers)
		.innerJoin(committees, eq(committees.id, committeeMembers.committeeId))
		.innerJoin(
			committeeDivisions,
			and(
				eq(committeeDivisions.id, committeeMembers.divisionId),
				eq(committeeDivisions.committeeId, committeeMembers.committeeId),
			),
		)
		.where(inArray(committeeMembers.userId, [...new Set(userIds)]))
		.orderBy(asc(committees.name), asc(committeeDivisions.name));
}

/** Kepanitiaan terakhir yang memuat pengguna. */
export async function readLatestMembership(
	db: Database,
	userId: string,
	since: Date,
) {
	const [row] = await db
		.select({ id: committees.id, name: committees.name })
		.from(committeeMembers)
		.innerJoin(committees, eq(committees.id, committeeMembers.committeeId))
		.where(
			and(
				eq(committeeMembers.userId, userId),
				gte(committees.updatedAt, since),
			),
		)
		.orderBy(desc(committees.updatedAt))
		.limit(1);
	return row ?? null;
}
