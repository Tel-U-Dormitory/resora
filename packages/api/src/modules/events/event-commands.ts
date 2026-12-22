import type { Database, DatabaseTransaction } from "@resora/db";
import {
	eventAuditLogs,
	eventDeletionAudits,
	events,
} from "@resora/db/schema/events";
import { TRPCError } from "@trpc/server";
import { and, eq, isNull } from "drizzle-orm";
import type { EventDetails } from "./event.inputs";
import type { EventAuditEvidence, EventFact } from "./event.types";
import {
	eventFactFields,
	eventHasDeletionReferences,
	lockEventForManagement,
} from "./event-queries";

type Db = Database | DatabaseTransaction;

export async function changeAttendanceScoringMode(
	db: Db,
	eventId: string,
	attendanceScoringMode: NonNullable<EventFact["attendanceScoringMode"]>,
	activityClassification?: NonNullable<EventFact["activityClassification"]>,
) {
	await db
		.update(events)
		.set(
			activityClassification
				? { attendanceScoringMode, activityClassification }
				: { attendanceScoringMode },
		)
		.where(eq(events.id, eventId));
}

/** A meeting can never stay the committee's main event. */
function categoryChange(category: EventDetails["evaluationCategory"]) {
	if (category === undefined) return {};
	return category === "NONE"
		? { evaluationCategory: category, isCommitteeMainEvent: false }
		: { evaluationCategory: category };
}

/** Keeps the event in step with the category HCO sets in an evaluation period. */
export async function setEventEvaluationCategory(
	db: Db,
	eventId: string,
	category: "ANNUAL" | "MONTHLY" | "WEEKLY",
	onlyIfUnset = false,
) {
	await db
		.update(events)
		.set({ evaluationCategory: category })
		.where(
			and(
				eq(events.id, eventId),
				onlyIfUnset ? isNull(events.evaluationCategory) : undefined,
			),
		);
}

/** Callers hold the committee row lock, so the partial unique index never races. */
export async function assignCommitteeMainEvent(
	db: Db,
	committeeId: string,
	eventId: string | null,
) {
	await db
		.update(events)
		.set({ isCommitteeMainEvent: false })
		.where(
			and(
				eq(events.committeeId, committeeId),
				eq(events.isCommitteeMainEvent, true),
			),
		);
	if (eventId)
		await db
			.update(events)
			.set({ isCommitteeMainEvent: true })
			.where(and(eq(events.id, eventId), eq(events.committeeId, committeeId)));
}

export async function amendPublishedConfiguration(
	db: Db,
	eventId: string,
	draft: EventDetails,
	rosterChanged: boolean,
) {
	await db
		.update(events)
		.set({
			title: draft.title,
			description: draft.description,
			startsAt: new Date(draft.startsAt),
			endsAt: new Date(draft.endsAt),
			...(rosterChanged ? { rosterCriteria: draft.rosterCriteria } : {}),
			...categoryChange(draft.evaluationCategory),
		})
		.where(eq(events.id, eventId));
}

export async function amendPublishedDetails(
	db: Db,
	eventId: string,
	data: { title: string; description: string; endsAt?: string },
) {
	await db
		.update(events)
		.set({
			title: data.title,
			description: data.description,
			...(data.endsAt !== undefined ? { endsAt: new Date(data.endsAt) } : {}),
		})
		.where(eq(events.id, eventId));
}

export async function appendEventAudit(db: Db, evidence: EventAuditEvidence) {
	await db.insert(eventAuditLogs).values(evidence);
}

export async function changeVisibility(
	db: Db,
	eventId: string,
	visibility: EventFact["visibility"],
) {
	await db
		.update(events)
		.set({ visibility: visibility })
		.where(eq(events.id, eventId));
}

export async function deleteUnusedDraft(
	db: DatabaseTransaction,
	eventId: string,
) {
	const [event] = await lockEventForManagement(db, eventId);
	const [references] = await eventHasDeletionReferences(db, eventId);
	if (
		event?.status !== "DRAFT" ||
		event.visibility !== "VISIBLE" ||
		references?.hasReferences !== false
	)
		throw new TRPCError({
			code: "CONFLICT",
			message: "DRAFT_DELETE_NOT_ALLOWED",
		});
	return await db
		.delete(events)
		.where(eq(events.id, eventId))
		.returning({ id: events.id });
}

export async function recordDraftDeletion(
	db: Db,
	event: EventFact,
	actorUserId: string,
	reason: string,
) {
	await db.insert(eventDeletionAudits).values({
		eventId: event.id,
		actorUserId: actorUserId,
		action: "EVENT_DRAFT_DELETED",
		reason: reason,
		eventSnapshot: {
			title: event.title,
			status: "DRAFT",
			startsAt: event.startsAt.toISOString(),
			endsAt: event.endsAt.toISOString(),
		},
	});
}

export async function createInternalDraft(
	db: Db,
	draft: EventDetails,
	actorUserId: string,
) {
	return await db
		.insert(events)
		.values({
			title: draft.title,
			description: draft.description,
			createdByUserId: actorUserId,
			startsAt: new Date(draft.startsAt),
			endsAt: new Date(draft.endsAt),
			rosterCriteria: draft.rosterCriteria,
			organizationContext: draft.organizationContext ?? "SR",
			committeeId: draft.committeeId ?? null,
			evaluationCategory: draft.evaluationCategory ?? null,
		})
		.returning(eventFactFields);
}

export async function replaceDraftDetails(
	db: Db,
	eventId: string,
	draft: EventDetails,
	committeeChanged: boolean,
) {
	await db
		.update(events)
		.set({
			title: draft.title,
			description: draft.description,
			startsAt: new Date(draft.startsAt),
			endsAt: new Date(draft.endsAt),
			rosterCriteria: draft.rosterCriteria,
			organizationContext: draft.organizationContext ?? "SR",
			committeeId: draft.committeeId ?? null,
			snapshotCommitteeName: null,
			...(committeeChanged ? { isCommitteeMainEvent: false } : {}),
			...categoryChange(draft.evaluationCategory),
		})
		.where(eq(events.id, eventId));
}

export async function editPublishedMetadata(
	db: Db,
	eventId: string,
	metadata: { title: string; description: string },
) {
	await db.update(events).set(metadata).where(eq(events.id, eventId));
}

export async function publishInternalDraft(
	db: Db,
	eventId: string,
	committeeName: string | null,
) {
	await db
		.update(events)
		.set({
			status: "PUBLISHED",
			publishedAt: new Date(),
			snapshotCommitteeName: committeeName,
		})
		.where(eq(events.id, eventId));
}

export async function closePublishedEvent(db: Db, eventId: string, now: Date) {
	await db
		.update(events)
		.set({ status: "CLOSED", closedAt: now })
		.where(eq(events.id, eventId));
}
