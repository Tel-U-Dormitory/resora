import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	type CommitteeBonusAuditState,
	committeeBonusAudits,
	committeeDivisions,
	committeeMembers,
	committees,
} from "@resora/db/schema/committee";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray } from "drizzle-orm";
import type { z } from "zod";
import {
	assignCommitteeMainEvent,
	listCommitteeEvents,
} from "../events/events.public";
import {
	canManageEvaluationSetup,
	getLiveOperationalIdentity,
} from "../identity/identity.public";
import { type BonusPosition, scoredCategory } from "./committee.bonus";
import type { updateCommitteeBonusSchema } from "./committee.schema";

type Db = Database | DatabaseTransaction;

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

/** Pedoman §8.2: Kadep HCO, Superadmin and granted HCO members only. */
export async function assertCanEditBonus(
	tx: DatabaseTransaction,
	identity: ActiveIdentity | null,
) {
	if (!(await canManageEvaluationSetup(tx, identity, true)))
		fail("FORBIDDEN", "COMMITTEE_BONUS_MANAGE_REQUIRED");
}

export async function recordBonusChange(
	tx: DatabaseTransaction,
	entry: {
		committeeId: string;
		actorUserId: string;
		beforeState: CommitteeBonusAuditState;
		afterState: CommitteeBonusAuditState;
	},
) {
	await tx.insert(committeeBonusAudits).values(entry);
}

/** The bonus position a user holds in one committee, or null. */
export async function committeeBonusHolder(
	db: Db,
	committeeId: string,
	userId: string,
) {
	const [row] = await db
		.select({
			positionCode: committeeMembers.positionCode,
			divisionId: committeeMembers.divisionId,
		})
		.from(committeeMembers)
		.where(
			and(
				eq(committeeMembers.committeeId, committeeId),
				eq(committeeMembers.userId, userId),
				inArray(committeeMembers.positionCode, ["PIC", "KADIV"]),
			),
		);
	return row
		? { ...row, positionCode: row.positionCode as BonusPosition }
		: null;
}

/** Stored bonus settings and current holders. Callers enforce authorization. */
export async function readCommitteeBonusSources(
	db: Db,
	committeeIds: readonly string[],
) {
	if (!committeeIds.length) return [];
	const ids = [...new Set(committeeIds)];
	const [rows, holders] = await Promise.all([
		db
			.select({
				committeeId: committees.id,
				committeeName: committees.name,
				eventCategory: committees.eventCategory,
				picBonus: committees.picBonus,
			})
			.from(committees)
			.where(inArray(committees.id, ids)),
		db
			.select({
				committeeId: committeeMembers.committeeId,
				userId: committeeMembers.userId,
				positionCode: committeeMembers.positionCode,
				divisionName: committeeDivisions.name,
				kadivBonus: committeeDivisions.kadivBonus,
			})
			.from(committeeMembers)
			.innerJoin(
				committeeDivisions,
				and(
					eq(committeeDivisions.id, committeeMembers.divisionId),
					eq(committeeDivisions.committeeId, committeeMembers.committeeId),
				),
			)
			.where(
				and(
					inArray(committeeMembers.committeeId, ids),
					inArray(committeeMembers.positionCode, ["PIC", "KADIV"]),
				),
			),
	]);
	const byCommittee = Map.groupBy(holders, (row) => row.committeeId);
	return rows.map((row) => ({
		...row,
		holders: (byCommittee.get(row.committeeId) ?? []).map((holder) => ({
			userId: holder.userId,
			position: holder.positionCode as BonusPosition,
			divisionName: holder.divisionName,
			override:
				holder.positionCode === "PIC" ? row.picBonus : holder.kadivBonus,
		})),
	}));
}

/**
 * Changes who gets how much. `assertUnlocked` comes from Evaluation through the
 * transport layer: a locked period only changes through a revision (§8.2).
 */
export async function updateCommitteeBonus(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof updateCommitteeBonusSchema>,
	assertUnlocked: (tx: DatabaseTransaction, finishedAt: Date) => Promise<void>,
) {
	return db.transaction(async (tx) => {
		const [committee] = await tx
			.select({
				id: committees.id,
				eventCategory: committees.eventCategory,
				picBonus: committees.picBonus,
			})
			.from(committees)
			.where(eq(committees.id, input.committeeId))
			.for("update");
		if (!committee) fail("NOT_FOUND", "COMMITTEE_NOT_FOUND");
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		await assertCanEditBonus(tx, live);

		const events = await listCommitteeEvents(tx, committee.id);
		const current = events.find((event) => event.isMainEvent) ?? null;
		const next =
			input.mainEventId === undefined
				? current
				: input.mainEventId === null
					? null
					: (events.find((event) => event.id === input.mainEventId) ??
						fail("BAD_REQUEST", "COMMITTEE_MAIN_EVENT_INVALID"));
		if (next && next !== current && next.evaluationCategory === "NONE")
			fail("BAD_REQUEST", "COMMITTEE_MAIN_EVENT_INVALID");

		const stored = new Map(
			(
				await tx
					.select({
						id: committeeDivisions.id,
						name: committeeDivisions.name,
						kadivBonus: committeeDivisions.kadivBonus,
					})
					.from(committeeDivisions)
					.where(eq(committeeDivisions.committeeId, committee.id))
			).map((row) => [row.id, row]),
		);
		const divisionChanges = input.divisions.flatMap((row) => {
			const before =
				stored.get(row.divisionId) ??
				fail("NOT_FOUND", "COMMITTEE_DIVISION_NOT_FOUND");
			return before.kadivBonus === row.kadivBonus
				? []
				: [{ before, after: { ...before, kadivBonus: row.kadivBonus } }];
		});

		const mainChanged = (next?.id ?? null) !== (current?.id ?? null);
		const categoryChanged =
			input.eventCategory !== undefined &&
			input.eventCategory !== committee.eventCategory;
		const picChanged =
			input.picBonus !== undefined && input.picBonus !== committee.picBonus;
		const kadivChanged = divisionChanges.length > 0;
		if (!mainChanged && !categoryChanged && !picChanged && !kadivChanged)
			return { success: true, changed: false };

		// Pedoman §8.2: nobody changes a bonus they receive themselves.
		const own = await committeeBonusHolder(tx, committee.id, identity.userId);
		if (
			own &&
			(mainChanged ||
				categoryChanged ||
				(picChanged && own.positionCode === "PIC") ||
				(own.positionCode === "KADIV" &&
					divisionChanges.some(({ before }) => before.id === own.divisionId)))
		)
			fail("FORBIDDEN", "COMMITTEE_BONUS_SELF_EDIT_DENIED");

		for (const event of new Set([current, next]))
			if (event) await assertUnlocked(tx, event.endsAt);

		if (mainChanged)
			await assignCommitteeMainEvent(tx, committee.id, next?.id ?? null);
		if (categoryChanged || picChanged)
			await tx
				.update(committees)
				.set({
					...(categoryChanged ? { eventCategory: input.eventCategory } : {}),
					...(picChanged ? { picBonus: input.picBonus } : {}),
				})
				.where(eq(committees.id, committee.id));
		for (const { after } of divisionChanges)
			await tx
				.update(committeeDivisions)
				.set({ kadivBonus: after.kadivBonus })
				.where(eq(committeeDivisions.id, after.id));

		await recordBonusChange(tx, {
			committeeId: committee.id,
			actorUserId: identity.userId,
			beforeState: {
				...(mainChanged ? { mainEventId: current?.id ?? null } : {}),
				...(categoryChanged ? { eventCategory: committee.eventCategory } : {}),
				...(picChanged ? { picBonus: committee.picBonus } : {}),
				...(kadivChanged
					? { divisions: divisionChanges.map((row) => row.before) }
					: {}),
			},
			afterState: {
				...(mainChanged ? { mainEventId: next?.id ?? null } : {}),
				...(categoryChanged ? { eventCategory: input.eventCategory } : {}),
				...(picChanged ? { picBonus: input.picBonus } : {}),
				...(kadivChanged
					? { divisions: divisionChanges.map((row) => row.after) }
					: {}),
			},
		});
		return { success: true, changed: true };
	});
}

/** Main event, candidates and the category that decides the default bonus. */
export async function readCommitteeMainEvent(
	db: Db,
	committeeId: string,
	plannedCategory: "ANNUAL" | "MONTHLY" | "WEEKLY" | null,
) {
	const events = await listCommitteeEvents(db, committeeId);
	const main = events.find((event) => event.isMainEvent) ?? null;
	const mainCategory = scoredCategory(main?.evaluationCategory);
	return {
		mainEvent: main ? { id: main.id, title: main.title } : null,
		/** True when the category comes from the event, not from the committee. */
		categoryFromEvent: mainCategory !== null,
		category: mainCategory ?? plannedCategory,
		mainEventOptions: events
			.filter((event) => event.evaluationCategory !== "NONE")
			.map((event) => ({ id: event.id, title: event.title })),
	};
}
