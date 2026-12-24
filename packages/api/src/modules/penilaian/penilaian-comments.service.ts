import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database } from "@resora/db";
import {
	evaluationAudits,
	evaluationDepartmentScores,
	evaluationEventScores,
	evaluationGformResponses,
	evaluationPeriodEvents,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, isNotNull, ne } from "drizzle-orm";
import type { z } from "zod";
import { readEvents } from "../events/events.public";
import {
	canManageManualEvaluation,
	getLiveOperationalIdentity,
	getUserDisplayNames,
	readOperationalIdentity,
} from "../identity/identity.public";
import {
	evaluationPeriodIdSchema,
	listModerationCommentsSchema,
	moderateCommentSchema,
} from "./penilaian.contracts";
import {
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	canReadPenilaianModule,
	canViewCommentsAndEvaluatorIdentity,
} from "./penilaian-policy";

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

export async function listCommentsForModeration(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof listModerationCommentsSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const data = listModerationCommentsSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canManageRoutineEvaluation(live))
				fail("FORBIDDEN", "HCO_REQUIRED");
			const canSeeIdentity = canViewCommentsAndEvaluatorIdentity(live);

			const [eventRows, deptRows, gformRows] = await Promise.all([
				tx
					.select({
						id: evaluationEventScores.id,
						targetUserId: evaluationEventScores.targetUserId,
						evaluatorUserId: evaluationEventScores.evaluatorUserId,
						comment: evaluationEventScores.comment,
						status: evaluationEventScores.commentModerationStatus,
						moderatedAt: evaluationEventScores.commentModeratedAt,
						moderationReason: evaluationEventScores.commentModerationReason,
						createdAt: evaluationEventScores.submittedAt,
					})
					.from(evaluationEventScores)
					.where(
						and(
							eq(
								evaluationEventScores.evaluationPeriodId,
								data.evaluationPeriodId,
							),
							isNotNull(evaluationEventScores.comment),
							// Pedoman §9.1: comments about the viewer stay anonymous to them.
							ne(evaluationEventScores.targetUserId, live.userId),
						),
					)
					.orderBy(desc(evaluationEventScores.submittedAt)),
				tx
					.select({
						id: evaluationDepartmentScores.id,
						targetUserId: evaluationDepartmentScores.targetUserId,
						evaluatorUserId: evaluationDepartmentScores.evaluatorUserId,
						comment: evaluationDepartmentScores.comment,
						status: evaluationDepartmentScores.commentModerationStatus,
						moderatedAt: evaluationDepartmentScores.commentModeratedAt,
						moderationReason:
							evaluationDepartmentScores.commentModerationReason,
						createdAt: evaluationDepartmentScores.submittedAt,
					})
					.from(evaluationDepartmentScores)
					.where(
						and(
							eq(
								evaluationDepartmentScores.evaluationPeriodId,
								data.evaluationPeriodId,
							),
							isNotNull(evaluationDepartmentScores.comment),
							ne(evaluationDepartmentScores.targetUserId, live.userId),
						),
					)
					.orderBy(desc(evaluationDepartmentScores.submittedAt)),
				tx
					.select({
						id: evaluationGformResponses.id,
						targetUserId: evaluationGformResponses.targetUserId,
						respondentRole: evaluationGformResponses.respondentRole,
						comment: evaluationGformResponses.comment,
						status: evaluationGformResponses.commentModerationStatus,
						moderatedAt: evaluationGformResponses.commentModeratedAt,
						moderationReason: evaluationGformResponses.commentModerationReason,
						createdAt: evaluationGformResponses.importedAt,
					})
					.from(evaluationGformResponses)
					.where(
						and(
							eq(
								evaluationGformResponses.evaluationPeriodId,
								data.evaluationPeriodId,
							),
							isNotNull(evaluationGformResponses.comment),
							ne(evaluationGformResponses.targetUserId, live.userId),
						),
					)
					.orderBy(desc(evaluationGformResponses.importedAt)),
			]);

			const userIds = [
				...eventRows.flatMap((r) => [r.targetUserId, r.evaluatorUserId]),
				...deptRows.flatMap((r) => [r.targetUserId, r.evaluatorUserId]),
				...gformRows.map((r) => r.targetUserId),
			];
			const names = await getUserDisplayNames(tx, userIds);

			const combined = [
				...eventRows.map((r) => ({
					id: r.id,
					sourceKind: "EVENT_SCORE" as const,
					sourceLabel: "Penilaian Event",
					targetUserId: r.targetUserId,
					targetName: names.get(r.targetUserId) ?? r.targetUserId,
					authorLabel: canSeeIdentity
						? (names.get(r.evaluatorUserId) ?? r.evaluatorUserId)
						: "Anonim",
					comment: r.comment ?? "",
					status: r.status,
					moderatedAt: r.moderatedAt?.toISOString() ?? null,
					moderationReason: r.moderationReason,
					createdAt: r.createdAt.toISOString(),
				})),
				...deptRows.map((r) => ({
					id: r.id,
					sourceKind: "DEPARTMENT_SCORE" as const,
					sourceLabel: "Penilaian Departemen",
					targetUserId: r.targetUserId,
					targetName: names.get(r.targetUserId) ?? r.targetUserId,
					authorLabel: canSeeIdentity
						? (names.get(r.evaluatorUserId) ?? r.evaluatorUserId)
						: "Anonim",
					comment: r.comment ?? "",
					status: r.status,
					moderatedAt: r.moderatedAt?.toISOString() ?? null,
					moderationReason: r.moderationReason,
					createdAt: r.createdAt.toISOString(),
				})),
				...gformRows.map((r) => ({
					id: r.id,
					sourceKind: "GFORM_RESPONSE" as const,
					sourceLabel: `GForm / Spreadsheet (${r.respondentRole})`,
					targetUserId: r.targetUserId,
					targetName: names.get(r.targetUserId) ?? r.targetUserId,
					authorLabel: r.respondentRole,
					comment: r.comment ?? "",
					status: r.status,
					moderatedAt: r.moderatedAt?.toISOString() ?? null,
					moderationReason: r.moderationReason,
					createdAt: r.createdAt.toISOString(),
				})),
			].filter((item) => item.comment.trim().length > 0);

			return combined
				.filter((item) => (!data.status ? true : item.status === data.status))
				.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function moderateComment(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof moderateCommentSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const data = moderateCommentSchema.parse(input);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true)) ||
			canManageRoutineEvaluation(live);
		if (!live || !allowed) fail("FORBIDDEN", "HCO_REQUIRED");

		const table =
			data.sourceKind === "EVENT_SCORE"
				? evaluationEventScores
				: data.sourceKind === "DEPARTMENT_SCORE"
					? evaluationDepartmentScores
					: evaluationGformResponses;

		const [existing] = await tx
			.select({
				id: table.id,
				targetUserId: table.targetUserId,
				status: table.commentModerationStatus,
			})
			.from(table)
			.where(
				and(
					eq(table.id, data.recordId),
					eq(table.evaluationPeriodId, data.evaluationPeriodId),
				),
			)
			.for("update");
		if (!existing) fail("NOT_FOUND", "COMMENT_RECORD_NOT_FOUND");
		if (existing.targetUserId === live.userId)
			fail("FORBIDDEN", "SELF_MODERATION_NOT_ALLOWED");

		await tx
			.update(table)
			.set({
				commentModerationStatus: data.status,
				commentModeratedByUserId: live.userId,
				commentModeratedAt: new Date(),
				commentModerationReason: data.reason,
			})
			.where(eq(table.id, existing.id));

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			targetUserId: existing.targetUserId,
			entityType: "COMMENT_MODERATION",
			entityId: existing.id,
			actorUserId: live.userId,
			action: data.status === "HIDDEN" ? "COMMENT_HIDDEN" : "COMMENT_RESTORED",
			reason: data.reason,
			beforeState: { status: existing.status },
			afterState: { status: data.status, sourceKind: data.sourceKind },
		});

		return { success: true, status: data.status };
	});
}

/**
 * Pedoman §9: SR views only VISIBLE comments targeting themselves,
 * strictly stripped of evaluator / respondent identity.
 */
export async function listOwnAnonymousComments(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (!canReadPenilaianModule(identity))
		fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!live || !canReadPenilaianModule(live))
				fail("FORBIDDEN", "EVALUATION_ACCESS_DENIED");

			const [eventRows, deptRows, gformRows] = await Promise.all([
				tx
					.select({
						id: evaluationEventScores.id,
						comment: evaluationEventScores.comment,
						createdAt: evaluationEventScores.submittedAt,
						eventId: evaluationPeriodEvents.eventId,
					})
					.from(evaluationEventScores)
					.innerJoin(
						evaluationPeriodEvents,
						eq(evaluationPeriodEvents.id, evaluationEventScores.periodEventId),
					)
					.where(
						and(
							eq(evaluationEventScores.evaluationPeriodId, evaluationPeriodId),
							eq(evaluationEventScores.targetUserId, live.userId),
							eq(evaluationEventScores.commentModerationStatus, "VISIBLE"),
							isNotNull(evaluationEventScores.comment),
						),
					),
				tx
					.select({
						id: evaluationDepartmentScores.id,
						comment: evaluationDepartmentScores.comment,
						createdAt: evaluationDepartmentScores.submittedAt,
						quarterNumber: evaluationDepartmentScores.quarterNumber,
					})
					.from(evaluationDepartmentScores)
					.where(
						and(
							eq(
								evaluationDepartmentScores.evaluationPeriodId,
								evaluationPeriodId,
							),
							eq(evaluationDepartmentScores.targetUserId, live.userId),
							eq(evaluationDepartmentScores.commentModerationStatus, "VISIBLE"),
							isNotNull(evaluationDepartmentScores.comment),
						),
					),
				tx
					.select({
						id: evaluationGformResponses.id,
						comment: evaluationGformResponses.comment,
						createdAt: evaluationGformResponses.importedAt,
					})
					.from(evaluationGformResponses)
					.where(
						and(
							eq(
								evaluationGformResponses.evaluationPeriodId,
								evaluationPeriodId,
							),
							eq(evaluationGformResponses.targetUserId, live.userId),
							eq(evaluationGformResponses.commentModerationStatus, "VISIBLE"),
							isNotNull(evaluationGformResponses.comment),
						),
					),
			]);

			// Konteks kelompok untuk tampilan masukan (judul kegiatan / triwulan).
			// Penilai tidak pernah ikut dikirim; waktu persis juga tidak dipakai UI.
			const eventFacts = await readEvents(tx, [
				...new Set(eventRows.map((r) => r.eventId)),
			]);
			const eventById = new Map(eventFacts.map((e) => [e.id, e]));

			return [
				...eventRows.map((r) => {
					const event = eventById.get(r.eventId);
					return {
						id: r.id,
						sourceKind: "EVENT" as const,
						sourceLabel: "Penilaian Event",
						groupKey: `event:${r.eventId}`,
						groupLabel: event?.title ?? "Kegiatan",
						groupDate: event?.startsAt.toISOString() ?? null,
						comment: r.comment ?? "",
						createdAt: r.createdAt.toISOString(),
					};
				}),
				...deptRows.map((r) => ({
					id: r.id,
					sourceKind: "DEPARTMENT" as const,
					sourceLabel: "Penilaian Departemen",
					groupKey: `dept:${r.quarterNumber}`,
					groupLabel: `Departemen · Triwulan ${r.quarterNumber}`,
					groupDate: null,
					comment: r.comment ?? "",
					createdAt: r.createdAt.toISOString(),
				})),
				...gformRows.map((r) => ({
					id: r.id,
					sourceKind: "EXTERNAL" as const,
					sourceLabel: "Masukan Sesama SR / Eksternal",
					groupKey: "external",
					groupLabel: "Masukan sesama SR & eksternal",
					groupDate: null,
					comment: r.comment ?? "",
					createdAt: r.createdAt.toISOString(),
				})),
			]
				.filter((item) => item.comment.trim().length > 0)
				.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}
