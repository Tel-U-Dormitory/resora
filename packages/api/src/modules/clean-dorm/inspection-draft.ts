import type { Database, DatabaseTransaction } from "@resora/db";
import {
	cleanDormInspections,
	cleanDormPeriods,
	cleanDormRoomTargets,
} from "@resora/db/schema/clean-dorm";
import { TRPCError } from "@trpc/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { z } from "zod";
import {
	getLiveOperationalIdentity,
	readOperationalIdentity,
} from "../identity/identity.public";
import type {
	finalizeInspectionInput,
	inspectionTargetInput,
	saveInspectionDraftInput,
} from "./clean-dorm.contracts";
import { requireInspector } from "./clean-dorm.policy";
import { periodFields } from "./clean-dorm.service";
import { inspectionScore } from "./inspection-scoring";

type Target = z.infer<typeof inspectionTargetInput>;

function ownedDraft({ periodId, roomId }: Target, userId: string) {
	return and(
		eq(cleanDormInspections.periodId, periodId),
		eq(cleanDormInspections.roomId, roomId),
		eq(cleanDormInspections.inspectorUserId, userId),
	);
}

async function readTarget(
	tx: DatabaseTransaction,
	{ periodId, roomId }: Target,
	lock = false,
) {
	const query = tx
		.select({
			buildingId: cleanDormRoomTargets.buildingId,
			buildingName: cleanDormRoomTargets.buildingName,
			floorLabel: cleanDormRoomTargets.floorLabel,
			roomLabel: cleanDormRoomTargets.roomLabel,
			period: periodFields,
		})
		.from(cleanDormRoomTargets)
		.innerJoin(
			cleanDormPeriods,
			eq(cleanDormPeriods.id, cleanDormRoomTargets.periodId),
		)
		.where(
			and(
				eq(cleanDormRoomTargets.periodId, periodId),
				eq(cleanDormRoomTargets.roomId, roomId),
			),
		);
	const [target] = await (lock
		? query.for("share", { of: cleanDormPeriods })
		: query);
	if (!target)
		throw new TRPCError({
			code: "NOT_FOUND",
			message: "Kamar tidak terdaftar dalam periode ini.",
		});
	return target;
}

function presentDraft(draft: typeof cleanDormInspections.$inferSelect) {
	const {
		id,
		version,
		bathroom,
		room,
		mattress,
		odor,
		description,
		createdAt,
		updatedAt,
		finalizedAt,
	} = draft;
	const ratings = { bathroom, room, mattress, odor };
	return {
		id,
		version,
		ratings,
		score: inspectionScore(ratings),
		description,
		createdAt,
		updatedAt,
		finalizedAt,
	};
}

export function readInspectionDraft(
	db: Database,
	userId: string,
	input: Target,
) {
	return db.transaction(
		async (tx) => {
			const identity = requireInspector(
				await readOperationalIdentity(tx, userId),
			);
			const { buildingId, ...target } = await readTarget(tx, input);
			requireInspector(identity, buildingId);
			const [draft] = await tx
				.select()
				.from(cleanDormInspections)
				.where(ownedDraft(input, userId));
			return { ...target, draft: draft ? presentDraft(draft) : null };
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export function saveInspectionDraft(
	db: Database,
	userId: string,
	input: z.infer<typeof saveInspectionDraftInput>,
) {
	return db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const { buildingId } = await readTarget(tx, input, true);
		requireInspector(identity, buildingId);
		// Serialize the absent-row case for this inspector and target only.
		const lockKey = JSON.stringify([
			"clean-dorm-inspection",
			input.periodId,
			input.roomId,
			userId,
		]);
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
		);
		const owner = ownedDraft(input, userId);
		const [existing] = await tx
			.select()
			.from(cleanDormInspections)
			.where(owner)
			.for("update");
		// Tenure and the period window must still be current after all lock waits.
		requireInspector(await readOperationalIdentity(tx, userId), buildingId);
		const [period] = await tx
			.select({ status: periodFields.status })
			.from(cleanDormPeriods)
			.where(eq(cleanDormPeriods.id, input.periodId));
		if (period?.status !== "OPEN" || existing?.finalizedAt) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "Draf hanya dapat disimpan selama periode berlangsung.",
			});
		}
		if (input.version !== (existing?.version ?? null)) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Draf sudah berubah. Muat ulang draf sebelum menyimpan.",
			});
		}
		const values = { ...input.ratings, description: input.description || null };
		const [saved] = existing
			? await tx
					.update(cleanDormInspections)
					.set({
						...values,
						version: existing.version + 1,
						updatedAt: sql`statement_timestamp()`,
					})
					.where(and(owner, isNull(cleanDormInspections.finalizedAt)))
					.returning()
			: await tx
					.insert(cleanDormInspections)
					.values({
						...values,
						periodId: input.periodId,
						roomId: input.roomId,
						inspectorUserId: userId,
						createdAt: sql`statement_timestamp()`,
						updatedAt: sql`statement_timestamp()`,
					})
					.onConflictDoNothing({
						target: [
							cleanDormInspections.periodId,
							cleanDormInspections.roomId,
							cleanDormInspections.inspectorUserId,
						],
					})
					.returning();
		if (!saved)
			throw new TRPCError({
				code: "CONFLICT",
				message: "Muat ulang draf sebelum menyimpan.",
			});
		return presentDraft(saved);
	});
}

export function finalizeInspection(
	db: Database,
	userId: string,
	input: z.infer<typeof finalizeInspectionInput>,
) {
	return db.transaction(async (tx) => {
		const identity = requireInspector(
			await getLiveOperationalIdentity(tx, userId),
		);
		const { buildingId } = await readTarget(tx, input, true);
		requireInspector(identity, buildingId);
		const lockKey = JSON.stringify([
			"clean-dorm-inspection",
			input.periodId,
			input.roomId,
			userId,
		]);
		await tx.execute(
			sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
		);
		const owner = ownedDraft(input, userId);
		const [existing] = await tx
			.select()
			.from(cleanDormInspections)
			.where(owner)
			.for("update");
		requireInspector(await readOperationalIdentity(tx, userId), buildingId);
		const [period] = await tx
			.select({ status: periodFields.status })
			.from(cleanDormPeriods)
			.where(eq(cleanDormPeriods.id, input.periodId));
		if (period?.status !== "OPEN") {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "Finalisasi hanya dapat dilakukan selama periode berlangsung.",
			});
		}
		if (!existing) {
			throw new TRPCError({
				code: "NOT_FOUND",
				message: "Simpan draf terlebih dahulu sebelum finalisasi.",
			});
		}
		if (existing.finalizedAt) {
			throw new TRPCError({
				code: "PRECONDITION_FAILED",
				message: "Laporan ini sudah difinalisasi.",
			});
		}
		if (existing.version !== input.version) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Draf sudah berubah. Muat ulang draf sebelum finalisasi.",
			});
		}
		const score = inspectionScore({
			bathroom: existing.bathroom,
			room: existing.room,
			mattress: existing.mattress,
			odor: existing.odor,
		});
		if (score === null) {
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "Lengkapi keempat kriteria penilaian sebelum finalisasi.",
			});
		}
		const [finalized] = await tx
			.update(cleanDormInspections)
			.set({
				finalizedAt: sql`statement_timestamp()`,
				updatedAt: sql`statement_timestamp()`,
				version: existing.version + 1,
			})
			.where(and(owner, isNull(cleanDormInspections.finalizedAt)))
			.returning();
		if (!finalized) {
			throw new TRPCError({
				code: "CONFLICT",
				message: "Muat ulang draf sebelum finalisasi.",
			});
		}
		return presentDraft(finalized);
	});
}
