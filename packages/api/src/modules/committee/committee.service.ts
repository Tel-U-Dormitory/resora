import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	committeeDivisions,
	committeeMembers,
	committeePositionCatalog,
	committees,
} from "@resora/db/schema/committee";
import { TRPCError } from "@trpc/server";
import { and, asc, count, desc, eq, ilike, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { notifyAttendanceDataChanged } from "../../utils/cache-invalidation";
import { escapeLike } from "../../utils/database";
import { getActiveDtCandidate, getActiveDtDirectory } from "../dt/dt.public";
import { countEventsByCommittee } from "../events/events.public";
import {
	canAccessPersonalDt,
	canAccessPersonalSr,
	canManageCommittee,
	canManageInternalEvent,
	canManageManualEvaluation,
	getActiveSrCandidate,
	getActiveSrDirectory,
	getLiveOperationalIdentity,
	getMemberIdentities,
	readOperationalIdentity,
} from "../identity/identity.public";
import {
	DEFAULT_POSITION_BONUS,
	resolvePositionBonus,
} from "./committee.bonus";
import {
	assertCanEditBonus,
	readCommitteeMainEvent,
	recordBonusChange,
} from "./committee.bonus.service";
import { readCommitteePositionCatalog } from "./committee.public";
import type {
	addMembersSchema,
	committeeFieldsSchema,
	createCommitteeSchema,
	listCommitteesSchema,
	memberSchema,
	togglePositionCatalogSchema,
	upsertPositionCatalogSchema,
} from "./committee.schema";

function authorize(identity: ActiveIdentity | null, write = false) {
	if (
		!canManageCommittee(identity) &&
		(write || !canManageInternalEvent(identity))
	)
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "COMMITTEE_ACCESS_DENIED",
		});
}

async function lockedCommittee(
	tx: DatabaseTransaction,
	committeeId: string,
	mode: "share" | "update",
) {
	const [row] = await tx
		.select({
			id: committees.id,
			name: committees.name,
			description: committees.description,
			eventCategory: committees.eventCategory,
			picBonus: committees.picBonus,
			createdAt: committees.createdAt,
			updatedAt: committees.updatedAt,
		})
		.from(committees)
		.where(eq(committees.id, committeeId))
		.for(mode);
	if (!row)
		throw new TRPCError({ code: "NOT_FOUND", message: "COMMITTEE_NOT_FOUND" });
	return row;
}

// Every mutation locks the committee first, then validates the live operator.
// This also serializes empty-delete checks against division/member writes.
async function write<T>(
	db: Database,
	identity: ActiveIdentity,
	committeeId: string | null,
	action: (tx: DatabaseTransaction) => Promise<T>,
) {
	authorize(identity, true);
	try {
		const result = await db.transaction(async (tx) => {
			if (committeeId) await lockedCommittee(tx, committeeId, "update");
			authorize(await getLiveOperationalIdentity(tx, identity.userId), true);
			const result = await action(tx);
			if (committeeId)
				await tx
					.update(committees)
					.set({ updatedAt: new Date() })
					.where(eq(committees.id, committeeId));
			return result;
		});
		// Position holders decide the position bonus in the Evaluation recap.
		if (committeeId) notifyAttendanceDataChanged();
		return result;
	} catch (error) {
		if (error instanceof TRPCError) throw error;
		const failure = error as { code?: string; cause?: { code?: string } };
		const code = failure.code ?? failure.cause?.code;
		if (code === "23505")
			throw new TRPCError({ code: "CONFLICT", message: "COMMITTEE_DUPLICATE" });
		if (code === "23503")
			throw new TRPCError({
				code: "CONFLICT",
				message: "COMMITTEE_REFERENCE_IN_USE",
			});
		throw new TRPCError({
			code: "INTERNAL_SERVER_ERROR",
			message: "COMMITTEE_REQUEST_FAILED",
		});
	}
}

export async function listCommittees(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof listCommitteesSchema>,
) {
	authorize(identity);
	const filter = input.search
		? ilike(committees.name, `%${escapeLike(input.search)}%`)
		: undefined;
	const rows = await db
		.select({
			id: committees.id,
			name: committees.name,
			description: committees.description,
			createdAt: committees.createdAt,
			updatedAt: committees.updatedAt,
			// Keep the outer ID qualified: divisions have their own id column.
			divisionCount: sql<number>`(select count(*)::int from ${committeeDivisions} where ${committeeDivisions.committeeId} = ${sql.identifier("committees")}.${sql.identifier("id")})`,
			memberCount: sql<number>`(select count(*)::int from ${committeeMembers} where ${committeeMembers.committeeId} = ${sql.identifier("committees")}.${sql.identifier("id")})`,
		})
		.from(committees)
		.where(filter)
		.orderBy(asc(committees.name), asc(committees.id))
		.limit(input.limit)
		.offset(input.offset);
	const [total] = await db
		.select({ count: count() })
		.from(committees)
		.where(filter);
	// Status kartu daftar: anggota yang tidak lagi aktif & kegiatan pemakai.
	const ids = rows.map((row) => row.id);
	const [memberRows, eventCounts, srDirectory, dtDirectory] = await Promise.all(
		[
			ids.length
				? db
						.select({
							committeeId: committeeMembers.committeeId,
							userId: committeeMembers.userId,
						})
						.from(committeeMembers)
						.where(inArray(committeeMembers.committeeId, ids))
				: Promise.resolve([]),
			countEventsByCommittee(db, ids),
			getActiveSrDirectory(db),
			getActiveDtDirectory(db),
		],
	);
	const eligibleIds = new Set([
		...srDirectory.candidates.map((row) => row.userId),
		...dtDirectory.map((row) => row.userId),
	]);
	const inactive = new Map<string, number>();
	for (const row of memberRows) {
		if (!eligibleIds.has(row.userId))
			inactive.set(row.committeeId, (inactive.get(row.committeeId) ?? 0) + 1);
	}
	return {
		committees: rows.map((row) => ({
			...row,
			inactiveCount: inactive.get(row.id) ?? 0,
			eventCount: eventCounts.get(row.id) ?? 0,
		})),
		total: total?.count ?? 0,
	};
}

export async function committeeDetail(
	db: Database,
	identity: ActiveIdentity,
	committeeId: string,
) {
	authorize(identity);
	return db.transaction(async (tx) => {
		const committee = await lockedCommittee(tx, committeeId, "share");
		const divisions = await tx
			.select({
				id: committeeDivisions.id,
				name: committeeDivisions.name,
				kadivBonus: committeeDivisions.kadivBonus,
			})
			.from(committeeDivisions)
			.where(eq(committeeDivisions.committeeId, committeeId))
			.orderBy(asc(committeeDivisions.name), asc(committeeDivisions.id));
		const memberships = await tx
			.select({
				userId: committeeMembers.userId,
				divisionId: committeeMembers.divisionId,
				positionCode: committeeMembers.positionCode,
			})
			.from(committeeMembers)
			.where(eq(committeeMembers.committeeId, committeeId));
		const identities = await getMemberIdentities(
			tx,
			memberships.map((row) => row.userId),
		);
		const [{ candidates }, dtCandidates] = await Promise.all([
			getActiveSrDirectory(tx),
			getActiveDtDirectory(tx),
		]);
		const eligibleIds = new Set([
			...candidates.map((row) => row.userId),
			...dtCandidates.map((row) => row.userId),
		]);
		const dtById = new Map(dtCandidates.map((row) => [row.userId, row]));
		const byId = new Map(identities.map((row) => [row.userId, row]));
		const members = memberships
			.map((row) => ({
				...row,
				name: byId.get(row.userId)?.name ?? "Anggota tidak tersedia",
				nim: byId.get(row.userId)?.nim ?? "",
				actorType:
					byId.get(row.userId)?.actor === "DT"
						? ("DT" as const)
						: ("SR" as const),
				buildingName: dtById.get(row.userId)?.buildingName ?? null,
				eligible: eligibleIds.has(row.userId),
			}))
			.sort(
				(a, b) =>
					a.name.localeCompare(b.name, "id") ||
					a.userId.localeCompare(b.userId),
			);
		const positionCatalog = await readCommitteePositionCatalog(tx, true);
		const { categoryFromEvent, category, mainEvent, mainEventOptions } =
			await readCommitteeMainEvent(tx, committeeId, committee.eventCategory);
		return {
			...committee,
			mainEvent,
			mainEventOptions,
			categoryFromEvent,
			category,
			bonusDefaults: DEFAULT_POSITION_BONUS,
			picBonusPoints: resolvePositionBonus("PIC", category, committee.picBonus),
			divisions: divisions.map((division) => ({
				...division,
				kadivBonusPoints: resolvePositionBonus(
					"KADIV",
					category,
					division.kadivBonus,
				),
			})),
			members,
			positions: positionCatalog.map((item) => item.code),
			positionCatalog,
		};
	});
}

export async function committeeCandidates(
	db: Database,
	identity: ActiveIdentity,
	committeeId: string,
	search: string,
) {
	authorize(identity, true);
	const [committee] = await db
		.select({ id: committees.id })
		.from(committees)
		.where(eq(committees.id, committeeId))
		.limit(1);
	if (!committee)
		throw new TRPCError({ code: "NOT_FOUND", message: "COMMITTEE_NOT_FOUND" });
	const [{ candidates }, dtCandidates] = await Promise.all([
		getActiveSrDirectory(db),
		getActiveDtDirectory(db),
	]);
	const members = await db
		.select({ userId: committeeMembers.userId })
		.from(committeeMembers)
		.where(eq(committeeMembers.committeeId, committeeId));
	const existing = new Set(members.map((row) => row.userId));
	const term = search.toLocaleLowerCase("id");
	const combined = [
		...candidates.map((row) => ({
			userId: row.userId,
			name: row.name,
			nim: row.nim,
			actorType: "SR" as const,
			buildingName: row.buildingName,
		})),
		...dtCandidates.map((row) => ({
			userId: row.userId,
			name: row.name,
			nim: row.nim,
			actorType: "DT" as const,
			buildingName: row.buildingName,
		})),
	];
	return combined
		.filter(
			(row) =>
				!existing.has(row.userId) &&
				`${row.name} ${row.nim} ${row.buildingName ?? ""} ${row.actorType === "DT" ? "dorm team dt" : "sr"}`
					.toLocaleLowerCase("id")
					.includes(term),
		)
		.sort(
			(a, b) =>
				a.name.localeCompare(b.name, "id") || a.userId.localeCompare(b.userId),
		)
		.slice(0, 20);
}

export function createCommittee(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof createCommitteeSchema>,
) {
	return write(db, identity, null, async (tx) => {
		const picBonus = input.picBonus ?? null;
		if (picBonus !== null)
			await assertCanEditBonus(
				tx,
				await getLiveOperationalIdentity(tx, identity.userId),
			);
		const [row] = await tx
			.insert(committees)
			.values({ ...input, createdByUserId: identity.userId })
			.returning({ id: committees.id });
		if (row && picBonus !== null)
			await recordBonusChange(tx, {
				committeeId: row.id,
				actorUserId: identity.userId,
				beforeState: {},
				afterState: { eventCategory: input.eventCategory ?? null, picBonus },
			});
		return row;
	});
}
export function updateCommittee(
	db: Database,
	identity: ActiveIdentity,
	committeeId: string,
	input: z.infer<typeof committeeFieldsSchema>,
) {
	return write(db, identity, committeeId, async (tx) => {
		await tx
			.update(committees)
			.set(input)
			.where(eq(committees.id, committeeId));
		return { success: true };
	});
}
export function deleteCommittee(
	db: Database,
	identity: ActiveIdentity,
	committeeId: string,
) {
	return write(db, identity, committeeId, async (tx) => {
		const [division] = await tx
			.select({ id: committeeDivisions.id })
			.from(committeeDivisions)
			.where(eq(committeeDivisions.committeeId, committeeId))
			.limit(1);
		const [member] = await tx
			.select({ userId: committeeMembers.userId })
			.from(committeeMembers)
			.where(eq(committeeMembers.committeeId, committeeId))
			.limit(1);
		if (division || member)
			throw new TRPCError({ code: "CONFLICT", message: "COMMITTEE_NOT_EMPTY" });
		await tx.delete(committees).where(eq(committees.id, committeeId));
		return { success: true };
	});
}

export function saveDivision(
	db: Database,
	identity: ActiveIdentity,
	input: {
		committeeId: string;
		name: string;
		divisionId?: string;
		kadivBonus?: number | null;
	},
) {
	return write(db, identity, input.committeeId, async (tx) => {
		if (!input.divisionId) {
			const kadivBonus = input.kadivBonus ?? null;
			if (kadivBonus !== null)
				await assertCanEditBonus(
					tx,
					await getLiveOperationalIdentity(tx, identity.userId),
				);
			const [row] = await tx
				.insert(committeeDivisions)
				.values({
					committeeId: input.committeeId,
					name: input.name,
					kadivBonus,
				})
				.returning({ id: committeeDivisions.id });
			if (row && kadivBonus !== null)
				await recordBonusChange(tx, {
					committeeId: input.committeeId,
					actorUserId: identity.userId,
					beforeState: {},
					afterState: {
						divisions: [{ id: row.id, name: input.name, kadivBonus }],
					},
				});
			return row;
		}
		const [row] = await tx
			.update(committeeDivisions)
			.set({ name: input.name })
			.where(
				and(
					eq(committeeDivisions.committeeId, input.committeeId),
					eq(committeeDivisions.id, input.divisionId),
				),
			)
			.returning({ id: committeeDivisions.id });
		if (!row)
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "COMMITTEE_DIVISION_NOT_FOUND",
			});
		return row;
	});
}
export function deleteDivision(
	db: Database,
	identity: ActiveIdentity,
	input: { committeeId: string; divisionId: string },
) {
	return write(db, identity, input.committeeId, async (tx) => {
		const [row] = await tx
			.delete(committeeDivisions)
			.where(
				and(
					eq(committeeDivisions.committeeId, input.committeeId),
					eq(committeeDivisions.id, input.divisionId),
				),
			)
			.returning({ id: committeeDivisions.id });
		if (!row)
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "COMMITTEE_DIVISION_NOT_FOUND",
			});
		return { success: true };
	});
}
export function saveMember(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof memberSchema>,
	update = false,
) {
	return write(db, identity, input.committeeId, async (tx) => {
		const eligible =
			(await getActiveSrCandidate(tx, input.userId)) ??
			(await getActiveDtCandidate(tx, input.userId));
		if (!eligible)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "COMMITTEE_MEMBER_INELIGIBLE",
			});
		const [division] = await tx
			.select({ id: committeeDivisions.id })
			.from(committeeDivisions)
			.where(
				and(
					eq(committeeDivisions.committeeId, input.committeeId),
					eq(committeeDivisions.id, input.divisionId),
				),
			);
		if (!division)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "COMMITTEE_DIVISION_NOT_FOUND",
			});
		const [position] = await tx
			.select({ code: committeePositionCatalog.code })
			.from(committeePositionCatalog)
			.where(
				and(
					eq(committeePositionCatalog.code, input.positionCode),
					eq(committeePositionCatalog.isActive, true),
				),
			)
			.limit(1);
		if (!position)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "COMMITTEE_POSITION_INVALID",
			});
		if (update) {
			const [row] = await tx
				.update(committeeMembers)
				.set({ divisionId: input.divisionId, positionCode: input.positionCode })
				.where(
					and(
						eq(committeeMembers.committeeId, input.committeeId),
						eq(committeeMembers.userId, input.userId),
					),
				)
				.returning({ userId: committeeMembers.userId });
			if (!row)
				throw new TRPCError({
					code: "NOT_FOUND",
					message: "COMMITTEE_MEMBER_NOT_FOUND",
				});
		} else await tx.insert(committeeMembers).values(input);
		return { success: true };
	});
}
export function addMembers(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof addMembersSchema>,
) {
	return write(db, identity, input.committeeId, async (tx) => {
		const [division] = await tx
			.select({ id: committeeDivisions.id })
			.from(committeeDivisions)
			.where(
				and(
					eq(committeeDivisions.committeeId, input.committeeId),
					eq(committeeDivisions.id, input.divisionId),
				),
			);
		if (!division)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "COMMITTEE_DIVISION_NOT_FOUND",
			});
		const [position] = await tx
			.select({ code: committeePositionCatalog.code })
			.from(committeePositionCatalog)
			.where(
				and(
					eq(committeePositionCatalog.code, input.positionCode),
					eq(committeePositionCatalog.isActive, true),
				),
			)
			.limit(1);
		if (!position)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "COMMITTEE_POSITION_INVALID",
			});
		// Keep candidate SHARE locks and their order consistent across batches.
		for (const userId of [...input.userIds].sort()) {
			const eligible =
				(await getActiveSrCandidate(tx, userId)) ??
				(await getActiveDtCandidate(tx, userId));
			if (!eligible)
				throw new TRPCError({
					code: "BAD_REQUEST",
					message: "COMMITTEE_MEMBER_INELIGIBLE",
				});
		}
		const [existing] = await tx
			.select({ userId: committeeMembers.userId })
			.from(committeeMembers)
			.where(
				and(
					eq(committeeMembers.committeeId, input.committeeId),
					inArray(committeeMembers.userId, input.userIds),
				),
			)
			.limit(1);
		if (existing)
			throw new TRPCError({ code: "CONFLICT", message: "COMMITTEE_DUPLICATE" });
		await tx.insert(committeeMembers).values(
			input.userIds.map((userId) => ({
				committeeId: input.committeeId,
				divisionId: input.divisionId,
				positionCode: input.positionCode,
				userId,
			})),
		);
		return { success: true, addedCount: input.userIds.length };
	});
}

export function removeMember(
	db: Database,
	identity: ActiveIdentity,
	input: { committeeId: string; userId: string },
) {
	return write(db, identity, input.committeeId, async (tx) => {
		const [row] = await tx
			.delete(committeeMembers)
			.where(
				and(
					eq(committeeMembers.committeeId, input.committeeId),
					eq(committeeMembers.userId, input.userId),
				),
			)
			.returning({ userId: committeeMembers.userId });
		if (!row)
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "COMMITTEE_MEMBER_NOT_FOUND",
			});
		return { success: true };
	});
}

export async function ownCommitteeMemberships(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canAccessPersonalSr(identity) && !canAccessPersonalDt(identity)) {
		return {
			totalCommittees: 0,
			items: [] as Array<{
				committeeId: string;
				committeeName: string;
				divisionName: string;
				positionCode: string;
			}>,
		};
	}

	// Read-only: one snapshot instead of row locks on the caller's identity.
	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canAccessPersonalSr(live) && !canAccessPersonalDt(live)) {
				return {
					totalCommittees: 0,
					items: [] as Array<{
						committeeId: string;
						committeeName: string;
						divisionName: string;
						positionCode: string;
					}>,
				};
			}

			const rows = await tx
				.select({
					committeeId: committees.id,
					committeeName: committees.name,
					divisionName: committeeDivisions.name,
					positionCode: committeeMembers.positionCode,
				})
				.from(committeeMembers)
				.innerJoin(committees, eq(committees.id, committeeMembers.committeeId))
				.innerJoin(
					committeeDivisions,
					eq(committeeDivisions.id, committeeMembers.divisionId),
				)
				.where(eq(committeeMembers.userId, identity.userId))
				.orderBy(desc(committees.updatedAt), asc(committees.name));

			return {
				totalCommittees: rows.length,
				items: rows,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function listPositionCatalog(
	db: Database,
	identity: ActiveIdentity,
) {
	if (!canAccessPersonalSr(identity) && !canManageCommittee(identity)) {
		throw new TRPCError({
			code: "FORBIDDEN",
			message: "COMMITTEE_ACCESS_DENIED",
		});
	}
	return readCommitteePositionCatalog(db, false);
}

export async function upsertPositionCatalog(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof upsertPositionCatalogSchema>,
) {
	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed = await canManageManualEvaluation(tx, live, true);
		if (!allowed) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "EVALUATION_MANUAL_MANAGE_REQUIRED",
			});
		}
		const [saved] = await tx
			.insert(committeePositionCatalog)
			.values({
				code: input.code,
				label: input.label,
				evaluationScope: input.evaluationScope,
				sortOrder: input.sortOrder,
				isSystemDefault: false,
				isActive: input.isActive,
				createdByUserId: identity.userId,
			})
			.onConflictDoUpdate({
				target: committeePositionCatalog.code,
				set: {
					label: input.label,
					evaluationScope: input.evaluationScope,
					sortOrder: input.sortOrder,
					isActive: input.isActive,
				},
			})
			.returning();
		return saved;
	});
}

export async function togglePositionCatalog(
	db: Database,
	identity: ActiveIdentity,
	input: z.infer<typeof togglePositionCatalogSchema>,
) {
	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed = await canManageManualEvaluation(tx, live, true);
		if (!allowed) {
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "EVALUATION_MANUAL_MANAGE_REQUIRED",
			});
		}
		const [updated] = await tx
			.update(committeePositionCatalog)
			.set({ isActive: input.isActive })
			.where(eq(committeePositionCatalog.code, input.code))
			.returning();
		if (!updated) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "COMMITTEE_POSITION_NOT_FOUND",
			});
		}
		return updated;
	});
}

/** Default bonus per category, shown while a committee is being created. */
export function committeeBonusDefaults(identity: ActiveIdentity) {
	authorize(identity);
	return DEFAULT_POSITION_BONUS;
}
