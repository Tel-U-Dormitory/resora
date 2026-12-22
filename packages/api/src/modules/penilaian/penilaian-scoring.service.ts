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
import {
	committeeBonusHolder,
	readCommitteePositionCatalog,
} from "../committee/committee.public";
import {
	invitationSnapshots,
	invitationSnapshotsForEvents,
	isCancelledEvent,
	listEvaluatableEvents,
	readEvent,
	readEvents,
	setEventEvaluationCategory,
} from "../events/events.public";
import {
	canManageEvaluationSetup,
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
	manualEvaluatorOptionsSchema,
	submitDepartmentEvaluationSchema,
	submitEventEvaluationSchema,
	upsertManualEvaluationScoreSchema,
} from "./penilaian.contracts";
import { invalidatePeriodRecapCache } from "./penilaian-cache";
import {
	buildEventEvaluationMatrix,
	canEvaluateDepartmentTarget,
	canManagePeriodGovernance,
	canManageRoutineEvaluation,
	departmentEvaluatorRole,
	deriveEventEvaluationCategory,
	fixedQuarterForPeriod,
	isIntiMember,
	resolveEventEvaluatorTargets,
} from "./penilaian-policy";

function isEvaluationWindowClosed(closesAt: Date | null, now = new Date()) {
	return closesAt instanceof Date && now.getTime() > closesAt.getTime();
}

/** Inti SR assess the committee PIC (keputusan PM 11 Des 2026). */
function ownIntiSet(identity: Parameters<typeof isIntiMember>[0]) {
	return identity && isIntiMember(identity)
		? new Set([identity.userId])
		: undefined;
}

function evaluatorLabel(
	routing: ReturnType<typeof resolveEventEvaluatorTargets>,
	labelByCode: ReadonlyMap<string, string>,
) {
	if (routing.roleScope === "INTI_SR") return "Inti SR · penilai PIC";
	return routing.positionCode
		? `${labelByCode.get(routing.positionCode) ?? routing.positionCode}${routing.divisionName ? ` · ${routing.divisionName}` : ""}`
		: "Peserta Event";
}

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
		const derivedCategory = deriveEventEvaluationCategory(event);
		result.push({
			...event,
			srParticipantCount,
			eventEnded: hasEventEnded(event.endsAt, undefined, event.status),
			otherPeriodName: otherPeriodByEventId.get(event.eventId) ?? null,
			derivedCategory,
			configured,
		});
	}
	return result;
}

/**
 * A-9: Automatically registers evaluatable REGULAR_EVENT activities whose
 * metadata matches an auto-category rule (ANNUAL/MONTHLY/WEEKLY) into an OPEN
 * evaluation period without requiring manual setup. Uncategorized events are
 * never inserted and are reported instead. Idempotent and audited as SYSTEM.
 */
export async function syncAutoDerivedPeriodEvents(
	db: Database,
	evaluationPeriodId: string,
) {
	let insertedAny = false;
	const inserted = await db.transaction(async (tx) => {
		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				srPeriodId: evaluationPeriods.srPeriodId,
				startsOn: evaluationPeriods.startsOn,
				endsOn: evaluationPeriods.endsOn,
				status: evaluationPeriods.status,
				configVersion: evaluationPeriods.configVersion,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, evaluationPeriodId))
			.for("update");
		if (!period || period.status !== "OPEN") return [];

		const candidates = await loadCandidateEvents(tx, period);
		const toAutoRegister = candidates.filter(
			(candidate) =>
				!candidate.configured &&
				!candidate.otherPeriodName &&
				candidate.derivedCategory !== null,
		);
		if (toAutoRegister.length === 0) return [];

		const created: Array<typeof evaluationPeriodEvents.$inferSelect> = [];
		for (const candidate of toAutoRegister) {
			const category = candidate.derivedCategory!;
			const [saved] = await tx
				.insert(evaluationPeriodEvents)
				.values({
					evaluationPeriodId: period.id,
					eventId: candidate.eventId,
					category,
					isMandatory: true,
					evaluationClosesAt: null,
					configuredByUserId: null,
				})
				.onConflictDoNothing()
				.returning();
			if (!saved) continue;
			await setEventEvaluationCategory(tx, candidate.eventId, category, true);
			created.push(saved);
			await tx.insert(evaluationAudits).values({
				evaluationPeriodId: period.id,
				entityType: "PERIOD_EVENT",
				entityId: saved.id,
				actorUserId: null,
				action: "PERIOD_EVENT_AUTO_CATEGORIZED",
				reason: `Kategorisasi otomatis event oleh SYSTEM (${candidate.title} → ${category})`,
				beforeState: null,
				afterState: {
					actor: "SYSTEM",
					eventId: saved.eventId,
					category: saved.category,
					isMandatory: saved.isMandatory,
					configVersion: period.configVersion ?? 1,
				},
			});
		}
		return created;
	});
	insertedAny = inserted.length > 0;
	if (insertedAny) {
		invalidatePeriodRecapCache(evaluationPeriodId);
	}
	return inserted;
}

export async function listCandidateEventsForPeriod(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (
		!canManageRoutineEvaluation(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			const allowed =
				canManageRoutineEvaluation(live) ||
				(await canManageEvaluationSetup(tx, live));
			if (!allowed) fail("FORBIDDEN", "HCO_REQUIRED");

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
	if (
		!canManageRoutineEvaluation(identity) &&
		!(await canManageEvaluationSetup(db, identity))
	)
		fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");
	const data = configurePeriodEventSchema.parse(input);

	const saved = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageEvaluationSetup(tx, live, true)) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!allowed) fail("FORBIDDEN", "HCO_KADEP_OR_SUPERADMIN_REQUIRED");

		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				status: evaluationPeriods.status,
				configVersion: evaluationPeriods.configVersion,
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

		if (event.evaluationCategory !== data.category) {
			// The main event's category decides the bonus (Pedoman §8.2).
			if (
				event.isCommitteeMainEvent &&
				event.committeeId &&
				(await committeeBonusHolder(tx, event.committeeId, identity.userId))
			)
				fail("FORBIDDEN", "COMMITTEE_BONUS_SELF_EDIT_DENIED");
			await setEventEvaluationCategory(tx, event.id, data.category);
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

		const prevConfigVersion = period.configVersion ?? 1;
		const nextConfigVersion = prevConfigVersion + 1;
		await tx
			.update(evaluationPeriods)
			.set({ configVersion: nextConfigVersion })
			.where(eq(evaluationPeriods.id, period.id));

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: data.evaluationPeriodId,
			entityType: "PERIOD_EVENT",
			entityId: saved.id,
			actorUserId: identity.userId,
			action: existing ? "PERIOD_EVENT_UPDATED" : "PERIOD_EVENT_ADDED",
			reason: data.reason,
			beforeState: existing
				? {
						configVersion: prevConfigVersion,
						category: existing.category,
						isMandatory: existing.isMandatory,
					}
				: { configVersion: prevConfigVersion },
			afterState: {
				configVersion: nextConfigVersion,
				eventId: saved.eventId,
				category: saved.category,
				isMandatory: saved.isMandatory,
			},
		});

		return saved;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return saved;
}

export async function listMyEventEvaluationTasks(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof evaluationPeriodIdSchema>,
) {
	if (identity.actor !== "SR")
		fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");
	const { evaluationPeriodId } = evaluationPeriodIdSchema.parse(input);
	await syncAutoDerivedPeriodEvents(db, evaluationPeriodId);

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
					communication: evaluationEventScores.communication,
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
					isCancelledEvent(event) ||
					(event.status !== "PUBLISHED" && event.status !== "CLOSED")
				)
					continue;
				const roster = rosters.get(pe.eventId) ?? [];
				const routing = resolveEventEvaluatorTargets(
					live.userId,
					roster,
					scopeByCode,
					period.evaluatorRulesConfig,
					{ intiUserIds: ownIntiSet(live), category: pe.category },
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

				const evaluatorRoleLabel = evaluatorLabel(routing, labelByCode);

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
						period.status === "OPEN" &&
						hasEventEnded(event.endsAt, undefined, event.status) &&
						!isEvaluationWindowClosed(pe.evaluationClosesAt),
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
				isCancelledEvent(event) ||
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
				{ intiUserIds: ownIntiSet(live), category: entry.category },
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
					communication: evaluationEventScores.communication,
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
					entry.periodStatus === "OPEN" &&
					hasEventEnded(event.endsAt, undefined, event.status) &&
					!isEvaluationWindowClosed(entry.evaluationClosesAt),
				evaluatorRoleLabel: evaluatorLabel(routing, labelByCode),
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

	const saved = await db.transaction(async (tx) => {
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
		// FR-EVAL-037: a reopened period only accepts audited HCO corrections.
		if (period.status === "REVISING")
			fail("CONFLICT", "EVALUATION_PERIOD_IN_REVISION");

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
		if (isEvaluationWindowClosed(periodEvent.evaluationClosesAt))
			fail("CONFLICT", "EVENT_EVALUATION_CLOSED");

		const [event] = await readEvent(tx, periodEvent.eventId);
		if (!event || (event.status !== "PUBLISHED" && event.status !== "CLOSED"))
			fail("CONFLICT", "EVENT_NOT_PUBLISHED");
		if (isCancelledEvent(event)) fail("CONFLICT", "EVENT_CANCELLED");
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
		if (!evaluatorInRoster && !isIntiMember(live))
			fail("FORBIDDEN", "EVALUATOR_NOT_IN_EVENT_ROSTER");
		if (!targetInRoster) fail("BAD_REQUEST", "TARGET_NOT_IN_EVENT_ROSTER");
		const scopeByCode = new Map(
			positionCatalog.map((item) => [item.code, item.evaluationScope]),
		);
		const routing = resolveEventEvaluatorTargets(
			live.userId,
			roster,
			scopeByCode,
			period.evaluatorRulesConfig,
			{ intiUserIds: ownIntiSet(live), category: periodEvent.category },
		);
		if (!evaluatorInRoster && routing.targetUserIds.length === 0)
			fail("FORBIDDEN", "EVALUATOR_NOT_IN_EVENT_ROSTER");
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
				communication: data.communication,
				contribution: data.contribution,
				comment: data.comment ?? null,
			})
			.returning({
				id: evaluationEventScores.id,
				periodEventId: evaluationEventScores.periodEventId,
				targetUserId: evaluationEventScores.targetUserId,
				commitment: evaluationEventScores.commitment,
				teamwork: evaluationEventScores.teamwork,
				communication: evaluationEventScores.communication,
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
				communication: data.communication,
				contribution: data.contribution,
			},
		});

		return inserted;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return saved;
}

export async function listMyDepartmentEvaluationTasks(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof listDepartmentTasksSchema>,
) {
	if (identity.actor !== "SR")
		fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");
	const parsed = listDepartmentTasksSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await readOperationalIdentity(tx, identity.userId);
			if (live?.actor !== "SR")
				fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");

			const [period] = await tx
				.select({
					id: evaluationPeriods.id,
					srPeriodId: evaluationPeriods.srPeriodId,
					periodKind: evaluationPeriods.periodKind,
					quarterNumber: evaluationPeriods.quarterNumber,
					status: evaluationPeriods.status,
				})
				.from(evaluationPeriods)
				.where(eq(evaluationPeriods.id, parsed.evaluationPeriodId));
			if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
			const lockedQuarter = fixedQuarterForPeriod(period);
			const quarterNumber = lockedQuarter ?? parsed.quarterNumber;

			const roster = await readSrPeriodEvaluationRoster(tx, period.srPeriodId);
			// Pedoman §4.1: one department evaluation per SR per quarter, whoever
			// filled it (own KADEP, or KADEP HCO as substitute).
			const filled = await tx
				.select({
					targetUserId: evaluationDepartmentScores.targetUserId,
					evaluatorUserId: evaluationDepartmentScores.evaluatorUserId,
					commitment: evaluationDepartmentScores.commitment,
					teamwork: evaluationDepartmentScores.teamwork,
					communication: evaluationDepartmentScores.communication,
					contribution: evaluationDepartmentScores.contribution,
					submittedAt: evaluationDepartmentScores.submittedAt,
				})
				.from(evaluationDepartmentScores)
				.where(
					and(
						eq(
							evaluationDepartmentScores.evaluationPeriodId,
							parsed.evaluationPeriodId,
						),
						lockedQuarter === null
							? eq(evaluationDepartmentScores.quarterNumber, quarterNumber)
							: undefined,
					),
				);
			const filledMap = new Map(filled.map((row) => [row.targetUserId, row]));

			const targets = roster
				.filter((member) =>
					canEvaluateDepartmentTarget(live, {
						userId: member.userId,
						departmentCode: member.currentDepartmentCode,
						positionCode: member.currentPositionCode,
					}),
				)
				.map((member) => {
					const row = filledMap.get(member.userId) ?? null;
					return {
						userId: member.userId,
						nim: member.nim,
						name: member.name,
						departmentCode: member.currentDepartmentCode,
						positionCode: member.currentPositionCode,
						buildingName: member.currentBuildingName,
						// Another evaluator's scores stay private; only the fact is shown.
						submission:
							row && row.evaluatorUserId === live.userId
								? {
										commitment: row.commitment,
										teamwork: row.teamwork,
										communication: row.communication,
										contribution: row.contribution,
										submittedAt: row.submittedAt,
									}
								: null,
						filledByOther: Boolean(row && row.evaluatorUserId !== live.userId),
					};
				});

			return {
				quarterNumber,
				quarterLocked: lockedQuarter !== null,
				canSubmit: period.status === "OPEN",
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

	const saved = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		if (live?.actor !== "SR")
			fail("FORBIDDEN", "SR_EVALUATOR_IDENTITY_REQUIRED");

		// UPDATE lock serializes concurrent submissions for the same target.
		const [period] = await tx
			.select({
				id: evaluationPeriods.id,
				srPeriodId: evaluationPeriods.srPeriodId,
				periodKind: evaluationPeriods.periodKind,
				quarterNumber: evaluationPeriods.quarterNumber,
				status: evaluationPeriods.status,
			})
			.from(evaluationPeriods)
			.where(eq(evaluationPeriods.id, data.evaluationPeriodId))
			.for("update");
		if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		if (period.status === "REVISING")
			fail("CONFLICT", "EVALUATION_PERIOD_IN_REVISION");
		const lockedQuarter = fixedQuarterForPeriod(period);
		const quarterNumber = lockedQuarter ?? data.quarterNumber;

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

		const existing = await findDepartmentScore(
			tx,
			period.id,
			data.targetUserId,
			lockedQuarter === null ? quarterNumber : null,
		);
		if (existing)
			fail(
				"CONFLICT",
				existing.evaluatorUserId === live.userId
					? "EVALUATION_DUPLICATE_SUBMISSION"
					: "DEPARTMENT_EVALUATION_ALREADY_FILLED",
			);

		const [inserted] = await tx
			.insert(evaluationDepartmentScores)
			.values({
				evaluationPeriodId: data.evaluationPeriodId,
				quarterNumber,
				evaluatorUserId: live.userId,
				targetUserId: data.targetUserId,
				targetDepartmentCode: target.currentDepartmentCode,
				targetPositionCode: target.currentPositionCode,
				commitment: data.commitment,
				teamwork: data.teamwork,
				communication: data.communication,
				contribution: data.contribution,
				comment: data.comment ?? null,
			})
			.returning({
				id: evaluationDepartmentScores.id,
				quarterNumber: evaluationDepartmentScores.quarterNumber,
				targetUserId: evaluationDepartmentScores.targetUserId,
				commitment: evaluationDepartmentScores.commitment,
				teamwork: evaluationDepartmentScores.teamwork,
				communication: evaluationDepartmentScores.communication,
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
				quarterNumber,
				targetDepartmentCode: target.currentDepartmentCode,
				targetPositionCode: target.currentPositionCode,
				commitment: data.commitment,
				teamwork: data.teamwork,
				communication: data.communication,
				contribution: data.contribution,
			},
		});

		return inserted;
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return saved;
}

/** Quarter `null` = any quarter (quarterly periods hold a single evaluation). */
async function findDepartmentScore(
	tx: DatabaseTransaction,
	evaluationPeriodId: string,
	targetUserId: string,
	quarterNumber: number | null,
) {
	const rows = await tx
		.select()
		.from(evaluationDepartmentScores)
		.where(
			and(
				eq(evaluationDepartmentScores.evaluationPeriodId, evaluationPeriodId),
				eq(evaluationDepartmentScores.targetUserId, targetUserId),
				quarterNumber === null
					? undefined
					: eq(evaluationDepartmentScores.quarterNumber, quarterNumber),
			),
		);
	return (
		rows.sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime())[0] ??
		null
	);
}

type ManualPeriod = {
	id: string;
	srPeriodId: string;
	periodKind: string;
	quarterNumber: number | null;
	evaluatorRulesConfig: Parameters<typeof resolveEventEvaluatorTargets>[3];
};

async function readManualPeriod(
	tx: DatabaseTransaction,
	evaluationPeriodId: string,
	lock: boolean,
) {
	const query = tx
		.select({
			id: evaluationPeriods.id,
			srPeriodId: evaluationPeriods.srPeriodId,
			periodKind: evaluationPeriods.periodKind,
			quarterNumber: evaluationPeriods.quarterNumber,
			status: evaluationPeriods.status,
			evaluatorRulesConfig: evaluationPeriods.evaluatorRulesConfig,
		})
		.from(evaluationPeriods)
		.where(eq(evaluationPeriods.id, evaluationPeriodId));
	const [period] = await (lock ? query.for("update") : query);
	if (!period) fail("NOT_FOUND", "EVALUATION_PERIOD_NOT_FOUND");
	return period;
}

/** Valid evaluators of one target on one period event (same rules as the recap). */
async function eventEvaluatorsForTarget(
	tx: DatabaseTransaction,
	period: ManualPeriod,
	periodEventId: string,
	targetUserId: string,
	periodRoster: Awaited<ReturnType<typeof readSrPeriodEvaluationRoster>>,
) {
	const [periodEvent] = await tx
		.select({
			id: evaluationPeriodEvents.id,
			eventId: evaluationPeriodEvents.eventId,
			category: evaluationPeriodEvents.category,
		})
		.from(evaluationPeriodEvents)
		.where(
			and(
				eq(evaluationPeriodEvents.id, periodEventId),
				eq(evaluationPeriodEvents.evaluationPeriodId, period.id),
			),
		);
	if (!periodEvent) fail("NOT_FOUND", "EVALUATION_PERIOD_EVENT_NOT_FOUND");
	const [[event], roster, positionCatalog] = await Promise.all([
		readEvent(tx, periodEvent.eventId),
		invitationSnapshots(tx, periodEvent.eventId),
		readCommitteePositionCatalog(tx, false),
	]);
	if (event && isCancelledEvent(event)) fail("CONFLICT", "EVENT_CANCELLED");
	const eventRoster = roster.filter((member) => member.positionCode !== "DT");
	if (!eventRoster.some((member) => member.userId === targetUserId))
		fail("BAD_REQUEST", "TARGET_NOT_IN_EVENT_ROSTER");
	const matrix = buildEventEvaluationMatrix(
		eventRoster,
		new Map(positionCatalog.map((item) => [item.code, item.evaluationScope])),
		period.evaluatorRulesConfig,
		{
			intiUserIds: new Set(
				periodRoster
					.filter((member) => member.currentDepartmentCode === "INTI")
					.map((member) => member.userId),
			),
			category: periodEvent.category,
		},
	);
	return {
		periodEvent,
		evaluatorUserIds: matrix.evaluatorsByTarget.get(targetUserId) ?? [],
	};
}

/**
 * Options for HCO backfill: who the score can be recorded on behalf of, and
 * whether that evaluator already has a score.
 */
export async function listManualEvaluatorOptions(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof manualEvaluatorOptionsSchema>,
) {
	if (!canManageRoutineEvaluation(identity))
		fail("FORBIDDEN", "EVALUATION_MANUAL_MANAGE_REQUIRED");
	const data = manualEvaluatorOptionsSchema.parse(input);

	return db.transaction(
		async (tx) => {
			const live = await getLiveOperationalIdentity(tx, identity.userId);
			const allowed =
				canManagePeriodGovernance(live) ||
				(await canManageManualEvaluation(tx, live));
			if (!live || !allowed)
				fail("FORBIDDEN", "EVALUATION_MANUAL_MANAGE_REQUIRED");
			const period = await readManualPeriod(tx, data.evaluationPeriodId, false);
			const periodRoster = await readSrPeriodEvaluationRoster(
				tx,
				period.srPeriodId,
			);
			const byId = new Map(
				periodRoster.map((member) => [member.userId, member]),
			);
			const describe = (userId: string) => {
				const member = byId.get(userId);
				return {
					userId,
					name: member?.name ?? userId,
					nim: member?.nim ?? "",
					departmentCode: member?.currentDepartmentCode ?? "",
				};
			};

			if (data.targetKind === "EVENT") {
				if (!data.periodEventId)
					fail("BAD_REQUEST", "MANUAL_EVALUATION_TARGET_INCOMPLETE");
				const { evaluatorUserIds } = await eventEvaluatorsForTarget(
					tx,
					period,
					data.periodEventId,
					data.targetUserId,
					periodRoster,
				);
				const filled = new Set(
					(
						await tx
							.select({
								evaluatorUserId: evaluationEventScores.evaluatorUserId,
							})
							.from(evaluationEventScores)
							.where(
								and(
									eq(evaluationEventScores.periodEventId, data.periodEventId),
									eq(evaluationEventScores.targetUserId, data.targetUserId),
								),
							)
					).map((row) => row.evaluatorUserId),
				);
				return {
					fixedQuarter: null,
					evaluators: evaluatorUserIds.map((userId) => ({
						...describe(userId),
						hasScore: filled.has(userId),
					})),
				};
			}

			const target = byId.get(data.targetUserId);
			if (!target) fail("NOT_FOUND", "TARGET_SR_NOT_IN_PERIOD_ROSTER");
			const primary = periodRoster.filter(
				(member) =>
					member.userId !== target.userId &&
					departmentEvaluatorRole(
						{
							departmentCode: member.currentDepartmentCode,
							positionCode: member.currentPositionCode,
						},
						{
							departmentCode: target.currentDepartmentCode,
							positionCode: target.currentPositionCode,
						},
					) === "primary",
			);
			return {
				fixedQuarter: fixedQuarterForPeriod(period),
				evaluators: primary.map((member) => ({
					...describe(member.userId),
					hasScore: false,
				})),
			};
		},
		// Not "read only": the live-identity check reads with FOR SHARE.
		{ isolationLevel: "repeatable read" },
	);
}

/**
 * HCO backfill (Kadep HCO, SUPERADMIN, or HCO member granted
 * EVALUATION_MANUAL_MANAGE): records scores from HCO backup data on behalf of
 * the real evaluator so every calculation lives in RESORA. The HCO user is kept
 * as `enteredByUserId`; HCO never becomes an extra evaluator. Reason + audit
 * are mandatory.
 */
export async function upsertManualEvaluationScore(
	db: Database,
	identity: ActiveIdentity,
	input: z.input<typeof upsertManualEvaluationScoreSchema>,
) {
	if (!canManageRoutineEvaluation(identity))
		fail("FORBIDDEN", "EVALUATION_MANUAL_MANAGE_REQUIRED");
	const data = upsertManualEvaluationScoreSchema.parse(input);

	const result = await db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const allowed =
			canManagePeriodGovernance(live) ||
			(await canManageManualEvaluation(tx, live, true));
		if (!live || !allowed)
			fail("FORBIDDEN", "EVALUATION_MANUAL_MANAGE_REQUIRED");

		const period = await readManualPeriod(tx, data.evaluationPeriodId, true);
		if (period.status === "FINAL")
			fail("CONFLICT", "EVALUATION_PERIOD_FINALIZED");
		if (data.targetUserId === live.userId)
			fail("FORBIDDEN", "SELF_CORRECTION_NOT_ALLOWED");
		const periodRoster = await readSrPeriodEvaluationRoster(
			tx,
			period.srPeriodId,
		);
		const scores = {
			commitment: data.commitment,
			teamwork: data.teamwork,
			communication: data.communication,
			contribution: data.contribution,
		};

		if (data.targetKind === "EVENT") {
			const periodEventId = data.periodEventId;
			const evaluatorUserId = data.evaluatorUserId;
			if (!periodEventId || !evaluatorUserId)
				fail("BAD_REQUEST", "MANUAL_EVALUATION_TARGET_INCOMPLETE");
			const { evaluatorUserIds } = await eventEvaluatorsForTarget(
				tx,
				period,
				periodEventId,
				data.targetUserId,
				periodRoster,
			);
			if (!evaluatorUserIds.includes(evaluatorUserId))
				fail("BAD_REQUEST", "MANUAL_EVALUATOR_NOT_VALID_FOR_TARGET");

			const [existing] = await tx
				.select()
				.from(evaluationEventScores)
				.where(
					and(
						eq(evaluationEventScores.periodEventId, periodEventId),
						eq(evaluationEventScores.evaluatorUserId, evaluatorUserId),
						eq(evaluationEventScores.targetUserId, data.targetUserId),
					),
				)
				.for("update");

			const [saved] = existing
				? await tx
						.update(evaluationEventScores)
						.set({
							...scores,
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
							evaluatorUserId,
							targetUserId: data.targetUserId,
							...scores,
							comment: data.comment ?? null,
							isManualOverride: true,
							overrideReason: data.reason,
							enteredByUserId: live.userId,
						})
						.returning();
			if (!saved)
				throw new TRPCError({
					code: "INTERNAL_SERVER_ERROR",
					message: "EVENT_SCORE_SAVE_FAILED",
				});

			await tx.insert(evaluationAudits).values({
				evaluationPeriodId: period.id,
				targetUserId: data.targetUserId,
				entityType: "MANUAL_SCORE",
				entityId: saved.id,
				actorUserId: live.userId,
				action: existing
					? "MANUAL_EVENT_SCORE_UPDATED"
					: "MANUAL_EVENT_SCORE_CREATED",
				reason: data.reason,
				beforeState: existing
					? {
							commitment: existing.commitment,
							teamwork: existing.teamwork,
							communication: existing.communication,
							contribution: existing.contribution,
						}
					: null,
				afterState: {
					periodEventId,
					onBehalfOfUserId: evaluatorUserId,
					...scores,
				},
			});

			return { kind: "EVENT" as const, id: saved.id };
		}

		const target = periodRoster.find(
			(member) => member.userId === data.targetUserId,
		);
		if (!target) fail("NOT_FOUND", "TARGET_SR_NOT_IN_PERIOD_ROSTER");
		const lockedQuarter = fixedQuarterForPeriod(period);
		const quarterNumber = lockedQuarter ?? data.quarterNumber;
		if (!quarterNumber)
			fail("BAD_REQUEST", "MANUAL_EVALUATION_TARGET_INCOMPLETE");

		const primaryEvaluators = periodRoster.filter(
			(member) =>
				member.userId !== target.userId &&
				departmentEvaluatorRole(
					{
						departmentCode: member.currentDepartmentCode,
						positionCode: member.currentPositionCode,
					},
					{
						departmentCode: target.currentDepartmentCode,
						positionCode: target.currentPositionCode,
					},
				) === "primary",
		);
		if (
			data.evaluatorUserId &&
			!primaryEvaluators.some((m) => m.userId === data.evaluatorUserId)
		)
			fail("BAD_REQUEST", "MANUAL_EVALUATOR_NOT_VALID_FOR_TARGET");

		// Pedoman §4.1: one department value per SR per quarter — update it in place.
		const existing = await findDepartmentScore(
			tx,
			period.id,
			data.targetUserId,
			lockedQuarter === null ? quarterNumber : null,
		);
		const evaluatorUserId =
			existing?.evaluatorUserId ??
			data.evaluatorUserId ??
			primaryEvaluators[0]?.userId ??
			live.userId;

		const [saved] = existing
			? await tx
					.update(evaluationDepartmentScores)
					.set({
						...scores,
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
						evaluatorUserId,
						targetUserId: data.targetUserId,
						targetDepartmentCode: target.currentDepartmentCode,
						targetPositionCode: target.currentPositionCode,
						...scores,
						comment: data.comment ?? null,
						isManualOverride: true,
						overrideReason: data.reason,
						enteredByUserId: live.userId,
					})
					.returning();
		if (!saved)
			throw new TRPCError({
				code: "INTERNAL_SERVER_ERROR",
				message: "DEPARTMENT_SCORE_SAVE_FAILED",
			});

		await tx.insert(evaluationAudits).values({
			evaluationPeriodId: period.id,
			targetUserId: data.targetUserId,
			entityType: "MANUAL_SCORE",
			entityId: saved.id,
			actorUserId: live.userId,
			action: existing
				? "MANUAL_DEPARTMENT_SCORE_UPDATED"
				: "MANUAL_DEPARTMENT_SCORE_CREATED",
			reason: data.reason,
			beforeState: existing
				? {
						commitment: existing.commitment,
						teamwork: existing.teamwork,
						communication: existing.communication,
						contribution: existing.contribution,
					}
				: null,
			afterState: {
				quarterNumber: saved.quarterNumber,
				onBehalfOfUserId: saved.evaluatorUserId,
				...scores,
			},
		});

		return { kind: "DEPARTMENT" as const, id: saved.id };
	});
	invalidatePeriodRecapCache(data.evaluationPeriodId);
	return result;
}
