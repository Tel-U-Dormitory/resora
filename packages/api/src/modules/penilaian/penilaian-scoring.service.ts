import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import {
	evaluationAudits,
	evaluationDepartmentScores,
	evaluationEventScores,
	evaluationPeriodEvents,
	evaluationPeriods,
} from "@resora/db/schema/penilaian";
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { z } from "zod";
import { readCommitteePositionCatalog } from "../committee/committee.public";
import {
	invitationSnapshots,
	invitationSnapshotsForEvents,
	listEvaluatableEvents,
	readEvent,
	readEvents,
} from "../events/events.public";
import {
	canManageManualEvaluation,
	getLiveOperationalIdentity,
	readOperationalIdentity,
	readSrPeriod,
	readSrPeriodEvaluationRoster,
} from "../identity/identity.public";
import {
	configurePeriodEventSchema,
	evaluationPeriodIdSchema,
	eventEvaluationTaskSchema,
	listDepartmentTasksSchema,
	submitDepartmentEvaluationSchema,
	submitEventEvaluationSchema,
	upsertManualEvaluationScoreSchema,
} from "./penilaian.contracts";
import {
	canEvaluateDepartmentTarget,
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	resolveEventEvaluatorTargets,
} from "./penilaian-policy";

/**
 * Pedoman §3: an event is assessed on what happened, so peer scores open only
 * once the event has ended.
 */
export function hasEventEnded(endsAt: Date, now = new Date(), status?: string) {
	return status === "CLOSED" || endsAt.getTime() <= now.getTime();
}

function fail(
	code: "FORBIDDEN" | "NOT_FOUND" | "BAD_REQUEST" | "CONFLICT",
	message: string,
): never {
	throw new TRPCError({ code, message });
}

/**
 * Published/closed events of the SR tenure that have SR participants, with
 * their category if HCO already placed them in this evaluation period.
 */
export async function loadCandidateEvents(
	tx: DatabaseTransaction,
	period: {
		id: string;
		srPeriodId: string;
		startsOn?: string | null;
		endsOn?: string | null;
	},
) {
	const evaluationPeriodId = period.id;
	const srPeriod = await readSrPeriod(tx, period.srPeriodId);
	if (!srPeriod) fail("NOT_FOUND", "SR_PERIOD_NOT_FOUND");
	const rangeStart = period.startsOn ?? srPeriod.startsOn;
	const rangeEnd = period.endsOn ?? srPeriod.endsOn;

	const [events, configured] = await Promise.all([
		listEvaluatableEvents(tx, rangeStart, rangeEnd),
		tx
			.select({
				id: evaluationPeriodEvents.id,
				eventId: evaluationPeriodEvents.eventId,
				category: evaluationPeriodEvents.category,
				isMandatory: evaluationPeriodEvents.isMandatory,
				evaluationClosesAt: evaluationPeriodEvents.evaluationClosesAt,
			})
			.from(evaluationPeriodEvents)
			.where(eq(evaluationPeriodEvents.evaluationPeriodId, evaluationPeriodId)),
	]);
	const configuredByEventId = new Map(
		configured.map((row) => [row.eventId, row]),
	);
	// Pedoman §13.2: one event has one evaluation record, so an event already
	// placed in another evaluation period cannot be weighted again here.
	const elsewhere = events.length
		? await tx
				.select({
					eventId: evaluationPeriodEvents.eventId,
					periodName: evaluationPeriods.name,
				})
				.from(evaluationPeriodEvents)
				.innerJoin(
					evaluationPeriods,
					eq(evaluationPeriods.id, evaluationPeriodEvents.evaluationPeriodId),
				)
				.where(
					and(
						inArray(
							evaluationPeriodEvents.eventId,
							events.map((event) => event.eventId),
						),
						ne(evaluationPeriodEvents.evaluationPeriodId, evaluationPeriodId),
					),
				)
		: [];
	const otherPeriodByEventId = new Map(
		elsewhere.map((row) => [row.eventId, row.periodName]),
	);

	// Only events with SR participants are SR performance events; Dorm Team
	// activities are excluded (they are not evaluated in this module).
	const rosters = Map.groupBy(
		await invitationSnapshotsForEvents(
			tx,
			events.map((event) => event.eventId),
		),
		(member) => member.eventId,
	);
	const result = [];
	for (const event of events) {
		const roster = rosters.get(event.eventId) ?? [];
		const srParticipantCount = roster.filter(
			(member) => member.positionCode !== "DT",
		).length;
		const configured = configuredByEventId.get(event.eventId) ?? null;
		if (srParticipantCount === 0 && !configured) continue;
		result.push({
			...event,
			srParticipantCount,
			eventEnded: hasEventEnded(event.endsAt, undefined, event.status),
			otherPeriodName: otherPeriodByEventId.get(event.eventId) ?? null,
			configured,
		});
	}
	return result;
}

export async function listCandidateEventsForPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (!canManageRoutineEvaluation(identity)) fail("FORBIDDEN", "HCO_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (!canManageRoutineEvaluation(live)) fail("FORBIDDEN", "HCO_REQUIRED");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					srPeriodId: evaluationPeriods.srPeriodId,
					startsOn: evaluationPeriods.startsOn,
					endsOn: evaluationPeriods.endsOn,
					status: evaluationPeriods.status,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			return loadCandidateEvents(tx, period);
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function configurePeriodEvent(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof configurePeriodEventSchema>,
) {
	if (!canManageRoutineEvaluation(identity))
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = configurePeriodEventSchema.parse(input);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				status: evaluationPeriods.status,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		const [event] = await readEvent(tx, data.eventId);
		if (!event) fail("NOT_FOUND", "EVENT_NOT_FOUND");
		if (event.status !== "PUBLISHED" && event.status !== "CLOSED")
			fail("CONFLICT", "EVENT_NOT_PUBLISHED");

		const [existing] = await tx
			.select()
			.from(evaluationPeriodEvents)
			.where(
				and(
					eq(
						evaluationPeriodEvents.evaluationPeriodId,
						data.evaluationPeriodId,
					),
					eq(evaluationPeriodEvents.eventId, data.eventId),
				),
			)
			.for("update");
		if (!existing) {
			const [elsewhere] = await tx
				.select({ id: evaluationPeriodEvents.id })
				.from(evaluationPeriodEvents)
				.where(
					and(
						eq(evaluationPeriodEvents.eventId, data.eventId),
						ne(
							evaluationPeriodEvents.evaluationPeriodId,
							data.evaluationPeriodId,
						),
					),
				)
				.limit(1);
			if (elsewhere) fail("CONFLICT", "EVENT_IN_OTHER_PERIOD");
		}

		const closesAt =
			data.evaluationClosesAt !== undefined
				? data.evaluationClosesAt
					? new Date(data.evaluationClosesAt)
					: null
				: (existing?.evaluationClosesAt ?? null);

		const [saved] = existing
			? await tx
					.update(evaluationPeriodEvents)
					.set({
						category: data.category,
						isMandatory: data.isMandatory,
						evaluationClosesAt: closesAt,
						configuredByUserId: identity.userId,
					})
					.where(eq(evaluationPeriodEvents.id, existing.id))
					.returning()
			: await tx
					.insert(evaluationPeriodEvents)
					.values({
						evaluationPeriodId: data.evaluationPeriodId,
						eventId: data.eventId,
						category: data.category,
						isMandatory: data.isMandatory,
						evaluationClosesAt: closesAt,
						configuredByUserId: identity.userId,
					})
					.returning();

		if (!saved)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "EVALUATION_PERIOD_EVENT_SAVE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			entityType: "PERIOD_EVENT",
			entityId: saved.id,
			actorUserId: identity.userId,
			action: existing ? "PERIOD_EVENT_UPDATED" : "PERIOD_EVENT_ADDED",
			reason: data.reason,
			beforeState: existing
				? {
						category: existing.category,
						isMandatory: existing.isMandatory,
					}
				: null,
			afterState: {
				eventId: saved.eventId,
				category: saved.category,
				isMandatory: saved.isMandatory,
			},
		});

		return saved;
	});
}

export async function listMyEventEvaluationTasks(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (identity.actor !== "SR")
		fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (live?.actor !== "SR")
				fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					status: evaluationPeriods.status,
					evaluatorRulesConfig: evaluationPeriods.evaluatorRulesConfig,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			const [periodEvents, positionCatalog] = await Promise.all([
				tx
					.select({
						periodEventId: evaluationPeriodEvents.id,
						eventId: evaluationPeriodEvents.eventId,
						category: evaluationPeriodEvents.category,
						isMandatory: evaluationPeriodEvents.isMandatory,
						evaluationClosesAt: evaluationPeriodEvents.evaluationClosesAt,
					})
					.from(evaluationPeriodEvents)
					.where(
						eq(evaluationPeriodEvents.evaluationPeriodId, evaluationPeriodId),
					)
					.orderBy(asc(evaluationPeriodEvents.createdAt)),
				readCommitteePositionCatalog(tx, false),
			]);
			const scopeByCode = new Map(
				positionCatalog.map((item) => [item.code, item.evaluationScope]),
			);
			const labelByCode = new Map(
				positionCatalog.map((item) => [item.code, item.label]),
			);

			const submitted = await tx
				.select({
					periodEventId: evaluationEventScores.periodEventId,
					targetUserId: evaluationEventScores.targetUserId,
					commitment: evaluationEventScores.commitment,
					teamwork: evaluationEventScores.teamwork,
					attitude: evaluationEventScores.attitude,
					contribution: evaluationEventScores.contribution,
					submittedAt: evaluationEventScores.submittedAt,
				})
				.from(evaluationEventScores)
				.where(
					and(
						eq(evaluationEventScores.evaluationPeriodId, evaluationPeriodId),
						eq(evaluationEventScores.evaluatorUserId, live.userId),
					),
				);
			const submittedMap = new Map(
				submitted.map((row) => [
					`${row.periodEventId}:${row.targetUserId}`,
					row,
				]),
			);

			const eventIds = periodEvents.map((pe) => pe.eventId);
			const eventsById = new Map(
				(await readEvents(tx, eventIds)).map((event) => [event.id, event]),
			);
			const rosters = Map.groupBy(
				await invitationSnapshotsForEvents(tx, eventIds),
				(row) => row.eventId,
			);

			const tasks = [];
			for (const pe of periodEvents) {
				const event = eventsById.get(pe.eventId);
				if (
					!event ||
					(event.status !== "PUBLISHED" && event.status !== "CLOSED")
				)
					continue;
				const roster = rosters.get(pe.eventId) ?? [];
				const routing = resolveEventEvaluatorTargets(
					live.userId,
					roster,
					scopeByCode,
					period.evaluatorRulesConfig,
				);
				if (routing.roleScope === "NONE" && routing.targetUserIds.length === 0)
					continue;
				const allowedTargetSet = new Set(routing.targetUserIds);
				if (allowedTargetSet.size === 0) continue;

				const targets = roster
					.filter((member) => allowedTargetSet.has(member.userId))
					.map((member) => ({
						userId: member.userId,
						nim: member.nim,
						name: member.name,
						departmentCode: member.departmentCode,
						committeeDivision: member.committeeDivision,
						committeePosition: member.committeePosition,
						submission:
							submittedMap.get(`${pe.periodEventId}:${member.userId}`) ?? null,
					}));

				const evaluatorRoleLabel = routing.positionCode
					? `${labelByCode.get(routing.positionCode) ?? routing.positionCode}${routing.divisionName ? ` · ${routing.divisionName}` : ""}`
					: "Peserta Event";

				tasks.push({
					periodEventId: pe.periodEventId,
					eventId: pe.eventId,
					title: event.title,
					category: pe.category,
					isMandatory: pe.isMandatory,
					endsAt: event.endsAt.toISOString(),
					evaluationClosesAt: pe.evaluationClosesAt?.toISOString() ?? null,
					eventEnded: hasEventEnded(event.endsAt, undefined, event.status),
					canSubmit:
						period.status !== "FINAL" &&
						hasEventEnded(event.endsAt, undefined, event.status),
					evaluatorRoleLabel,
					targets,
				});
			}
			return tasks;
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function getEventEvaluationTaskForEvent(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof eventEvaluationTaskSchema>,
) {
	if (identity.actor !== "SR") return { isEvaluatable: false as const };
	const { eventId } = eventEvaluationTaskSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (live?.actor !== "SR") return { isEvaluatable: false as const };

			const [event] = await readEvent(tx, eventId);
			if (
				!event ||
				(event.status !== "PUBLISHED" && event.status !== "CLOSED")
			) {
				return { isEvaluatable: false as const };
			}

			const matched = await tx
				.select({
					evaluationPeriodId: evaluationPeriods.id,
					periodStatus: evaluationPeriods.status,
					evaluatorRulesConfig: evaluationPeriods.evaluatorRulesConfig,
					isActive: evaluationPeriods.isActive,
					periodEventId: evaluationPeriodEvents.id,
					category: evaluationPeriodEvents.category,
					isMandatory: evaluationPeriodEvents.isMandatory,
					evaluationClosesAt: evaluationPeriodEvents.evaluationClosesAt,
				})
				.from(evaluationPeriodEvents)
				.innerJoin(
					evaluationPeriods,
					eq(evaluationPeriods.id, evaluationPeriodEvents.evaluationPeriodId),
				)
				.where(eq(evaluationPeriodEvents.eventId, eventId))
				.orderBy(
					desc(evaluationPeriods.isActive),
					desc(evaluationPeriods.createdAt),
				)
				.limit(1);

			const entry = matched[0];
			if (!entry) return { isEvaluatable: false as const };

			const [roster, positionCatalog] = await Promise.all([
				invitationSnapshots(tx, eventId),
				readCommitteePositionCatalog(tx, false),
			]);
			const scopeByCode = new Map(
				positionCatalog.map((item) => [item.code, item.evaluationScope]),
			);
			const labelByCode = new Map(
				positionCatalog.map((item) => [item.code, item.label]),
			);
			const routing = resolveEventEvaluatorTargets(
				live.userId,
				roster,
				scopeByCode,
				entry.evaluatorRulesConfig,
			);
			const allowedTargetSet = new Set(routing.targetUserIds);
			if (allowedTargetSet.size === 0) {
				return { isEvaluatable: false as const };
			}

			const submitted = await tx
				.select({
					targetUserId: evaluationEventScores.targetUserId,
					commitment: evaluationEventScores.commitment,
					teamwork: evaluationEventScores.teamwork,
					attitude: evaluationEventScores.attitude,
					contribution: evaluationEventScores.contribution,
					submittedAt: evaluationEventScores.submittedAt,
				})
				.from(evaluationEventScores)
				.where(
					and(
						eq(
							evaluationEventScores.evaluationPeriodId,
							entry.evaluationPeriodId,
						),
						eq(evaluationEventScores.periodEventId, entry.periodEventId),
						eq(evaluationEventScores.evaluatorUserId, live.userId),
					),
				);
			const submittedMap = new Map(
				submitted.map((row) => [row.targetUserId, row]),
			);

			return {
				isEvaluatable: true as const,
				evaluationPeriodId: entry.evaluationPeriodId,
				periodEventId: entry.periodEventId,
				category: entry.category,
				isMandatory: entry.isMandatory,
				endsAt: event.endsAt.toISOString(),
				evaluationClosesAt: entry.evaluationClosesAt?.toISOString() ?? null,
				eventEnded: hasEventEnded(event.endsAt, undefined, event.status),
				canSubmit:
					entry.periodStatus !== "FINAL" &&
					hasEventEnded(event.endsAt, undefined, event.status),
				evaluatorRoleLabel: routing.positionCode
					? `${labelByCode.get(routing.positionCode) ?? routing.positionCode}${routing.divisionName ? ` · ${routing.divisionName}` : ""}`
					: "Peserta Event",
				targets: roster
					.filter((member) => allowedTargetSet.has(member.userId))
					.map((member) => ({
						userId: member.userId,
						nim: member.nim,
						name: member.name,
						departmentCode: member.departmentCode,
						committeeDivision: member.committeeDivision,
						committeePosition: member.committeePosition,
						submission: submittedMap.get(member.userId) ?? null,
					})),
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function submitEventEvaluation(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof submitEventEvaluationSchema>,
) {
	if (identity.actor !== "SR")
		fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");
	const data = submitEventEvaluationSchema.parse(input);
	if (data.targetUserId === identity.userId)
		fail("BAD_REQUEST", "SELF_EVALUATION_NOT_ALLOWED");

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (live?.actor !== "SR")
			fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				status: evaluationPeriods.status,
				evaluatorRulesConfig: evaluationPeriods.evaluatorRulesConfig,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("share");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		const [periodEvent] = await tx
			.select()
			.from(evaluationPeriodEvents)
			.where(
				and(
					eq(evaluationPeriodEvents.id, data.periodEventId),
					eq(
						evaluationPeriodEvents.evaluationPeriodId,
						data.evaluationPeriodId,
					),
				),
			)
			.for("share");
		if (!periodEvent) fail("NOT_FOUND", "EVALUATION_PERIOD_EVENT_NOT_FOUND");

		const [event] = await readEvent(tx, periodEvent.eventId);
		if (!event || (event.status !== "PUBLISHED" && event.status !== "CLOSED"))
			fail("CONFLICT", "EVENT_NOT_PUBLISHED");
		if (!hasEventEnded(event.endsAt, undefined, event.status))
			fail("CONFLICT", "EVENT_NOT_FINISHED");

		const [roster, positionCatalog] = await Promise.all([
			invitationSnapshots(tx, periodEvent.eventId),
			readCommitteePositionCatalog(tx, false),
		]);
		const evaluatorInRoster = roster.some(
			(member) => member.userId === live.userId,
		);
		const targetInRoster = roster.some(
			(member) => member.userId === data.targetUserId,
		);
		if (!evaluatorInRoster) fail("FORBIDDEN", "EVALUATOR_NOT_IN_EVENT_ROSTER");
		if (!targetInRoster) fail("BAD_REQUEST", "TARGET_NOT_IN_EVENT_ROSTER");
		const scopeByCode = new Map(
			positionCatalog.map((item) => [item.code, item.evaluationScope]),
		);
		const routing = resolveEventEvaluatorTargets(
			live.userId,
			roster,
			scopeByCode,
			period.evaluatorRulesConfig,
		);
		if (!routing.targetUserIds.includes(data.targetUserId)) {
			fail("FORBIDDEN", "EVENT_TARGET_OUT_OF_ROLE_SCOPE");
		}

		const [existing] = await tx
			.select({ id: evaluationEventScores.id })
			.from(evaluationEventScores)
			.where(
				and(
					eq(evaluationEventScores.periodEventId, data.periodEventId),
					eq(evaluationEventScores.evaluatorUserId, live.userId),
					eq(evaluationEventScores.targetUserId, data.targetUserId),
				),
			);
		if (existing) fail("CONFLICT", "EVALUATION_DUPLICATE_SUBMISSION");

		const [inserted] = await tx
			.insert(evaluationEventScores)
			.values({
				evaluationPeriodId: data.evaluationPeriodId,
				periodEventId: data.periodEventId,
				evaluatorUserId: live.userId,
				targetUserId: data.targetUserId,
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
				comment: data.comment ?? null,
			})
			.returning({
				id: evaluationEventScores.id,
				periodEventId: evaluationEventScores.periodEventId,
				targetUserId: evaluationEventScores.targetUserId,
				commitment: evaluationEventScores.commitment,
				teamwork: evaluationEventScores.teamwork,
				attitude: evaluationEventScores.attitude,
				contribution: evaluationEventScores.contribution,
				submittedAt: evaluationEventScores.submittedAt,
			});

		if (!inserted)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "EVENT_SCORE_SAVE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			targetUserId: data.targetUserId,
			entityType: "EVENT_SCORE",
			entityId: inserted.id,
			actorUserId: live.userId,
			action: "EVENT_SCORE_SUBMITTED",
			reason: "Pengiriman penilaian event SR",
			beforeState: null,
			afterState: {
				periodEventId: data.periodEventId,
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
			},
		});

		return inserted;
	});
}

export async function listMyDepartmentEvaluationTasks(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof listDepartmentTasksSchema>,
) {
	if (identity.actor !== "SR")
		fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");
	const { evaluationPeriodId, quarterNumber } =
		listDepartmentTasksSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (live?.actor !== "SR")
				fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					srPeriodId: evaluationPeriods.srPeriodId,
					startsOn: evaluationPeriods.startsOn,
					endsOn: evaluationPeriods.endsOn,
					status: evaluationPeriods.status,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");

			const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
			const submitted = await tx
				.select({
					targetUserId: evaluationDepartmentScores.targetUserId,
					commitment: evaluationDepartmentScores.commitment,
					teamwork: evaluationDepartmentScores.teamwork,
					attitude: evaluationDepartmentScores.attitude,
					contribution: evaluationDepartmentScores.contribution,
					submittedAt: evaluationDepartmentScores.submittedAt,
				})
				.from(evaluationDepartmentScores)
				.where(
					and(
						eq(
							evaluationDepartmentScores.evaluationPeriodId,
							evaluationPeriodId,
						),
						eq(evaluationDepartmentScores.quarterNumber, quarterNumber),
						eq(evaluationDepartmentScores.evaluatorUserId, live.userId),
					),
				);
			const submittedMap = new Map(
				submitted.map((row) => [row.targetUserId, row]),
			);

			const targets = roster
				.filter((member) =>
					canEvaluateDepartmentTarget(live, {
						userId: member.userId,
						departmentCode: member.currentDepartmentCode,
						positionCode: member.currentPositionCode,
					}),
				)
				.map((member) => ({
					userId: member.userId,
					nim: member.nim,
					name: member.name,
					departmentCode: member.currentDepartmentCode,
					positionCode: member.currentPositionCode,
					buildingName: member.currentBuildingName,
					submission: submittedMap.get(member.userId) ?? null,
				}));

			return {
				quarterNumber,
				canSubmit: period.status !== "FINAL",
				targets,
			};
		},
		{ isolationLevel: "repeatable read", accessMode: "read only" },
	);
}

export async function submitDepartmentEvaluation(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof submitDepartmentEvaluationSchema>,
) {
	if (identity.actor !== "SR")
		fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");
	const data = submitDepartmentEvaluationSchema.parse(input);
	if (data.targetUserId === identity.userId)
		fail("BAD_REQUEST", "SELF_EVALUATION_NOT_ALLOWED");

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (live?.actor !== "SR")
			fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				srPeriodId: evaluationPeriods.srPeriodId,
				status: evaluationPeriods.status,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("share");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
		const target = roster.find((member) => member.userId === data.targetUserId);
		if (!target) fail("NOT_FOUND", "TARGET_SR_NOT_IN_PERIOD_ROSTER");

		if (
			!canEvaluateDepartmentTarget(live, {
				userId: target.userId,
				departmentCode: target.currentDepartmentCode,
				positionCode: target.currentPositionCode,
			})
		)
			fail("FORBIDDEN", "DEPARTMENT_EVALUATION_NOT_AUTHORIZED");

		const [existing] = await tx
			.select({ id: evaluationDepartmentScores.id })
			.from(evaluationDepartmentScores)
			.where(
				and(
					eq(
						evaluationDepartmentScores.evaluationPeriodId,
						data.evaluationPeriodId,
					),
					eq(evaluationDepartmentScores.quarterNumber, data.quarterNumber),
					eq(evaluationDepartmentScores.evaluatorUserId, live.userId),
					eq(evaluationDepartmentScores.targetUserId, data.targetUserId),
				),
			);
		if (existing) fail("CONFLICT", "EVALUATION_DUPLICATE_SUBMISSION");

		const [inserted] = await tx
			.insert(evaluationDepartmentScores)
			.values({
				evaluationPeriodId: data.evaluationPeriodId,
				quarterNumber: data.quarterNumber,
				evaluatorUserId: live.userId,
				targetUserId: data.targetUserId,
				targetDepartmentCode: target.currentDepartmentCode,
				targetPositionCode: target.currentPositionCode,
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
				comment: data.comment ?? null,
			})
			.returning({
				id: evaluationDepartmentScores.id,
				quarterNumber: evaluationDepartmentScores.quarterNumber,
				targetUserId: evaluationDepartmentScores.targetUserId,
				commitment: evaluationDepartmentScores.commitment,
				teamwork: evaluationDepartmentScores.teamwork,
				attitude: evaluationDepartmentScores.attitude,
				contribution: evaluationDepartmentScores.contribution,
				submittedAt: evaluationDepartmentScores.submittedAt,
			});

		if (!inserted)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "DEPARTMENT_SCORE_SAVE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			targetUserId: data.targetUserId,
			entityType: "DEPARTMENT_SCORE",
			entityId: inserted.id,
			actorUserId: live.userId,
			action: "DEPARTMENT_SCORE_SUBMITTED",
			reason: "Pengiriman penilaian departemen triwulanan SR",
			beforeState: null,
			afterState: {
				quarterNumber: data.quarterNumber,
				targetDepartmentCode: target.currentDepartmentCode,
				targetPositionCode: target.currentPositionCode,
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
			},
		});

		return inserted;
	});
}

/**
 * Manual score input/override by Kadep HCO, SUPERADMIN, or HCO member granted
 * EVALUATION_MANUAL_MANAGE. Always records mandatory reason + audit trail.
 */
export async function upsertManualEvaluationScore(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof upsertManualEvaluationScoreSchema>,
) {
	if (!canManageRoutineEvaluation(identity))
		fail("FORBIDDEN", "EVALUATION_MANUAL_MANAGE_REQUIRED");
	const data = upsertManualEvaluationScoreSchema.parse(input);

	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!live || !allowed)
			fail("FORBIDDEN", "EVALUATION_MANUAL_MANAGE_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				srPeriodId: evaluationPeriods.srPeriodId,
				status: evaluationPeriods.status,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");

		if (data.targetKind === "EVENT") {
			const periodEventId = data.periodEventId!;
			const [periodEvent] = await tx
				.select({
					id: evaluationPeriodEvents.id,
					eventId: evaluationPeriodEvents.eventId,
				})
				.from(evaluationPeriodEvents)
				.where(
					and(
						eq(evaluationPeriodEvents.id, periodEventId),
						eq(evaluationPeriodEvents.evaluationPeriodId, period.id),
					),
				);
			if (!periodEvent) fail("NOT_FOUND", "EVALUATION_PERIOD_EVENT_NOT_FOUND");

			const [existing] = await tx
				.select()
				.from(evaluationEventScores)
				.where(
					and(
						eq(evaluationEventScores.periodEventId, periodEventId),
						eq(evaluationEventScores.evaluatorUserId, live.userId),
						eq(evaluationEventScores.targetUserId, data.targetUserId),
					),
				);

			const [saved] = existing
				? await tx
						.update(evaluationEventScores)
						.set({
							commitment: data.commitment,
							teamwork: data.teamwork,
							attitude: data.attitude,
							contribution: data.contribution,
							comment: data.comment ?? existing.comment,
							isManualOverride: true,
							overrideReason: data.reason,
							enteredByUserId: live.userId,
						})
						.where(eq(evaluationEventScores.id, existing.id))
						.returning()
				: await tx
						.insert(evaluationEventScores)
						.values({
							evaluationPeriodId: period.id,
							periodEventId,
							evaluatorUserId: live.userId,
							targetUserId: data.targetUserId,
							commitment: data.commitment,
							teamwork: data.teamwork,
							attitude: data.attitude,
							contribution: data.contribution,
							comment: data.comment ?? null,
							isManualOverride: true,
							overrideReason: data.reason,
							enteredByUserId: live.userId,
						})
						.returning();

			await tx.insert(evaluationAudits).values({
				evaluationPeriodId: period.id,
				targetUserId: data.targetUserId,
				entityType: "MANUAL_SCORE",
				entityId: saved?.id ?? null,
				actorUserId: live.userId,
				action: existing
					? "MANUAL_EVENT_SCORE_UPDATED"
					: "MANUAL_EVENT_SCORE_CREATED",
				reason: data.reason,
				beforeState: existing
					? {
							commitment: existing.commitment,
							teamwork: existing.teamwork,
							attitude: existing.attitude,
							contribution: existing.contribution,
						}
					: null,
				afterState: {
					periodEventId,
					commitment: data.commitment,
					teamwork: data.teamwork,
					attitude: data.attitude,
					contribution: data.contribution,
				},
			});

			return { kind: "EVENT" as const, id: saved!.id };
		}

		const quarterNumber = data.quarterNumber!;
		const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
		const target = roster.find((member) => member.userId === data.targetUserId);
		if (!target) fail("NOT_FOUND", "TARGET_SR_NOT_IN_PERIOD_ROSTER");

		const [existing] = await tx
			.select()
			.from(evaluationDepartmentScores)
			.where(
				and(
					eq(evaluationDepartmentScores.evaluationPeriodId, period.id),
					eq(evaluationDepartmentScores.quarterNumber, quarterNumber),
					eq(evaluationDepartmentScores.evaluatorUserId, live.userId),
					eq(evaluationDepartmentScores.targetUserId, data.targetUserId),
				),
			);

		const [saved] = existing
			? await tx
					.update(evaluationDepartmentScores)
					.set({
						commitment: data.commitment,
						teamwork: data.teamwork,
						attitude: data.attitude,
						contribution: data.contribution,
						comment: data.comment ?? existing.comment,
						isManualOverride: true,
						overrideReason: data.reason,
						enteredByUserId: live.userId,
					})
					.where(eq(evaluationDepartmentScores.id, existing.id))
					.returning()
			: await tx
					.insert(evaluationDepartmentScores)
					.values({
						evaluationPeriodId: period.id,
						quarterNumber,
						evaluatorUserId: live.userId,
						targetUserId: data.targetUserId,
						targetDepartmentCode: target.currentDepartmentCode,
						targetPositionCode: target.currentPositionCode,
						commitment: data.commitment,
						teamwork: data.teamwork,
						attitude: data.attitude,
						contribution: data.contribution,
						comment: data.comment ?? null,
						isManualOverride: true,
						overrideReason: data.reason,
						enteredByUserId: live.userId,
					})
					.returning();

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: period.id,
			targetUserId: data.targetUserId,
			entityType: "MANUAL_SCORE",
			entityId: saved?.id ?? null,
			actorUserId: live.userId,
			action: existing
				? "MANUAL_DEPARTMENT_SCORE_UPDATED"
				: "MANUAL_DEPARTMENT_SCORE_CREATED",
			reason: data.reason,
			beforeState: existing
				? {
						commitment: existing.commitment,
						teamwork: existing.teamwork,
						attitude: existing.attitude,
						contribution: existing.contribution,
					}
				: null,
			afterState: {
				quarterNumber,
				commitment: data.commitment,
				teamwork: data.teamwork,
				attitude: data.attitude,
				contribution: data.contribution,
			},
		});

		return { kind: "DEPARTMENT" as const, id: saved!.id };
	});
}
