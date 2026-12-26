import type { Database, DatabaseTransaction } from "@resora/db";
import {
	eventAuditLogs,
	eventParticipants,
	events,
} from "@resora/db/schema/events";
import {
	and,
	asc,
	desc,
	eq,
	gt,
	gte,
	inArray,
	isNotNull,
	isNull,
	lt,
	lte,
	ne,
	or,
	sql,
} from "drizzle-orm";
import type { EventListInput } from "./event.inputs";
import type { EventFact } from "./event.types";

type Db = Database | DatabaseTransaction;

/** SQL twin of `isCancelledEvent`: keeps events that were not cancelled. */
const notCancelled = or(
	isNull(events.closedAt),
	gte(events.closedAt, events.startsAt),
);

export async function closedEventsForScoring(
	db: Db,
	startsOn: string,
	endsOn: string,
) {
	return db
		.select({
			eventId: events.id,
			title: events.title,
			startsAt: events.startsAt,
			closedAt: events.closedAt,
			scoringMode: events.attendanceScoringMode,
			activityClassification: events.activityClassification,
			visibility: events.visibility,
			organizationContext: events.organizationContext,
			committeeName: events.snapshotCommitteeName,
			evaluationCategory: events.evaluationCategory,
			rosterCriteria: events.rosterCriteria,
		})
		.from(events)
		.where(
			and(
				eq(events.status, "CLOSED"),
				notCancelled,
				or(
					eq(events.attendanceScoringMode, "INCLUDED"),
					isNull(events.attendanceScoringMode),
				),
				gte(
					events.startsAt,
					sql`(${startsOn}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`,
				),
				lt(
					events.startsAt,
					sql`((${endsOn}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`,
				),
			),
		)
		.orderBy(asc(events.startsAt), asc(events.id));
}

export const eventFactFields = {
	id: events.id,
	title: events.title,
	description: events.description,
	createdByUserId: events.createdByUserId,
	status: events.status,
	visibility: events.visibility,
	startsAt: events.startsAt,
	endsAt: events.endsAt,
	rosterCriteria: events.rosterCriteria,
	organizationContext: events.organizationContext,
	committeeId: events.committeeId,
	snapshotCommitteeName: events.snapshotCommitteeName,
	attendanceScoringMode: events.attendanceScoringMode,
	activityClassification: events.activityClassification,
	evaluationCategory: events.evaluationCategory,
	isCommitteeMainEvent: events.isCommitteeMainEvent,
	dtAsas: events.dtAsas,
	dtPoints: events.dtPoints,
	publishedAt: events.publishedAt,
	closedAt: events.closedAt,
	createdAt: events.createdAt,
	updatedAt: events.updatedAt,
};
const eventListFields = {
	id: events.id,
	title: events.title,
	description: events.description,
	status: events.status,
	startsAt: events.startsAt,
	endsAt: events.endsAt,
	visibility: events.visibility,
};
/** Jumlah kegiatan (belum dihapus) per kepanitiaan, untuk status daftar kepanitiaan. */
export async function countEventsByCommittee(db: Db, committeeIds: string[]) {
	if (!committeeIds.length) return new Map<string, number>();
	const rows = await db
		.select({
			committeeId: events.committeeId,
			total: sql<number>`count(*)::int`,
		})
		.from(events)
		.where(inArray(events.committeeId, committeeIds))
		.groupBy(events.committeeId);
	return new Map(
		rows.flatMap((row) =>
			row.committeeId ? [[row.committeeId, row.total] as const] : [],
		),
	);
}

/** Every event of one committee, newest first. */
export async function listCommitteeEvents(db: Db, committeeId: string) {
	return await db
		.select({
			id: events.id,
			title: events.title,
			endsAt: events.endsAt,
			evaluationCategory: events.evaluationCategory,
			isMainEvent: events.isCommitteeMainEvent,
		})
		.from(events)
		.where(eq(events.committeeId, committeeId))
		.orderBy(desc(events.startsAt), asc(events.id));
}

/**
 * Committee events that were held and finished inside the range (by end time).
 * An event that is still open, or was closed before it started, is cancelled.
 * Archiving only hides an event, so it does not matter here (audit K8).
 */
export async function finishedCommitteeEvents(
	db: Db,
	startsOn: string,
	endsOn: string,
) {
	const rows = await db
		.select({
			eventId: events.id,
			title: events.title,
			committeeId: events.committeeId,
			committeeName: events.snapshotCommitteeName,
			evaluationCategory: events.evaluationCategory,
			isMainEvent: events.isCommitteeMainEvent,
			/** Any main event of the committee, also one outside this range. */
			hasMainEvent: sql<boolean>`EXISTS (SELECT 1 FROM ${events} AS main_event WHERE main_event.committee_id = ${sql.identifier("events")}.${sql.identifier("committee_id")} AND main_event.is_committee_main_event)`,
		})
		.from(events)
		.where(
			and(
				isNotNull(events.committeeId),
				eq(events.status, "CLOSED"),
				notCancelled,
				eq(events.activityClassification, "REGULAR_EVENT"),
				gte(
					events.endsAt,
					sql`(${startsOn}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`,
				),
				lt(
					events.endsAt,
					sql`((${endsOn}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`,
				),
			),
		)
		.orderBy(asc(events.endsAt), asc(events.id));
	return rows.flatMap((row) =>
		row.committeeId ? [{ ...row, committeeId: row.committeeId }] : [],
	);
}

export async function eventOrganizationHint(db: Db, eventId: string) {
	return await db
		.select({ committeeId: events.committeeId })
		.from(events)
		.where(eq(events.id, eventId));
}

export async function lockEventForManagement(
	db: Db,
	eventId: string,
): Promise<EventFact[]> {
	return await db
		.select(eventFactFields)
		.from(events)
		.where(eq(events.id, eventId))
		.for("update");
}

export async function eventHasDeletionReferences(db: Db, eventId: string) {
	return await db
		.select({
			hasReferences: sql<boolean>`EXISTS (SELECT 1 FROM ${eventParticipants} WHERE ${eventParticipants.eventId} = ${eventId}) OR EXISTS (SELECT 1 FROM ${eventAuditLogs} WHERE ${eventAuditLogs.eventId} = ${eventId})`,
		})
		.from(events)
		.where(eq(events.id, eventId));
}

export async function listManagedEvents(db: Db, filter: EventListInput) {
	return await db
		.select({
			...eventListFields,
			rosterCriteria: events.rosterCriteria,
			organizationContext: events.organizationContext,
			// Klasifikasi poin: null = belum diklasifikasi (tugas HCO di Beranda).
			attendanceScoringMode: events.attendanceScoringMode,
		})
		.from(events)
		.where(
			filter.visibility === "NON_ARCHIVED"
				? ne(events.visibility, "ARCHIVED")
				: eq(events.visibility, filter.visibility),
		)
		.orderBy(desc(events.startsAt));
}

export async function listInvitedEvents(db: Db, userId: string) {
	return await db
		.select(eventListFields)
		.from(events)
		.innerJoin(eventParticipants, eq(eventParticipants.eventId, events.id))
		.where(
			and(
				eq(events.status, "PUBLISHED"),
				eq(events.visibility, "VISIBLE"),
				eq(eventParticipants.userId, userId),
			),
		)
		.orderBy(desc(events.startsAt));
}

export async function readEvent(db: Db, eventId: string): Promise<EventFact[]> {
	return await db
		.select(eventFactFields)
		.from(events)
		.where(eq(events.id, eventId));
}

// Event IDs are already scoped by the calling application workflow.
export function readEventSummaries(db: Db, eventIds: string[]) {
	return db
		.select({
			id: eventListFields.id,
			title: eventListFields.title,
			startsAt: eventListFields.startsAt,
			endsAt: eventListFields.endsAt,
			status: eventListFields.status,
			visibility: eventListFields.visibility,
		})
		.from(events)
		.where(inArray(events.id, eventIds));
}

export async function lockEventForCheckIn(
	db: Db,
	eventId: string,
): Promise<EventFact[]> {
	return await db
		.select(eventFactFields)
		.from(events)
		.where(eq(events.id, eventId))
		.for("share");
}

export async function eventHasDtParticipants(db: Db, eventId: string) {
	const [row] = await db
		.select({ userId: eventParticipants.userId })
		.from(eventParticipants)
		.where(
			and(
				eq(eventParticipants.eventId, eventId),
				eq(eventParticipants.positionCode, "DT"),
			),
		)
		.limit(1);
	return Boolean(row);
}

export async function listEventIdsWithDtParticipants(db: Db) {
	const rows = await db
		.select({ eventId: eventParticipants.eventId })
		.from(eventParticipants)
		.where(eq(eventParticipants.positionCode, "DT"));
	return new Set(rows.map((r) => r.eventId));
}

export async function listEvaluatableEvents(
	db: Db,
	startsOn: string,
	endsOn: string,
) {
	return db
		.select({
			eventId: events.id,
			title: events.title,
			status: events.status,
			visibility: events.visibility,
			startsAt: events.startsAt,
			endsAt: events.endsAt,
			activityClassification: events.activityClassification,
			organizationContext: events.organizationContext,
			committeeName: events.snapshotCommitteeName,
			evaluationCategory: events.evaluationCategory,
		})
		.from(events)
		.where(
			and(
				or(eq(events.status, "PUBLISHED"), eq(events.status, "CLOSED")),
				ne(events.visibility, "ARCHIVED"),
				notCancelled,
				gte(
					events.startsAt,
					sql`(${startsOn}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`,
				),
				lt(
					events.startsAt,
					sql`((${endsOn}::date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')`,
				),
			),
		)
		.orderBy(asc(events.startsAt), asc(events.id));
}

export async function listInvitedEventsForUsers(
	db: Db,
	userIds: readonly string[],
) {
	if (!userIds.length) return [];
	return db
		.select({
			userId: eventParticipants.userId,
			eventId: events.id,
			title: events.title,
			status: events.status,
			visibility: events.visibility,
			startsAt: events.startsAt,
			endsAt: events.endsAt,
			closedAt: events.closedAt,
			organizationContext: events.organizationContext,
			committeeName: events.snapshotCommitteeName,
			committeePosition: eventParticipants.committeePosition,
			dtAsas: events.dtAsas,
			dtPoints: events.dtPoints,
		})
		.from(eventParticipants)
		.innerJoin(events, eq(events.id, eventParticipants.eventId))
		.where(
			and(
				inArray(eventParticipants.userId, [...new Set(userIds)]),
				or(eq(events.status, "PUBLISHED"), eq(events.status, "CLOSED")),
				ne(events.visibility, "ARCHIVED"),
			),
		)
		.orderBy(desc(events.startsAt), asc(events.id));
}

export async function readEvents(
	db: Db,
	eventIds: string[],
): Promise<EventFact[]> {
	if (!eventIds.length) return [];
	return await db
		.select(eventFactFields)
		.from(events)
		.where(inArray(events.id, eventIds));
}

export async function listDuePublishedEvents(db: Db, now: Date) {
	return db
		.select({ id: events.id })
		.from(events)
		.where(
			and(
				eq(events.status, "PUBLISHED"),
				eq(events.visibility, "VISIBLE"),
				lte(events.startsAt, now),
			),
		);
}

/** Undangan yang belum selesai dan baru terbit, segera mulai, atau sedang berjalan. */
export function listReminderInvitations(
	db: Db,
	userIds: readonly string[],
	window: { now: Date; publishedSince: Date; startsBefore: Date },
) {
	return db
		.select({
			userId: eventParticipants.userId,
			id: events.id,
			title: events.title,
			startsAt: events.startsAt,
			endsAt: events.endsAt,
			publishedAt: events.publishedAt,
		})
		.from(eventParticipants)
		.innerJoin(events, eq(events.id, eventParticipants.eventId))
		.where(
			and(
				inArray(eventParticipants.userId, [...userIds]),
				eq(events.status, "PUBLISHED"),
				eq(events.visibility, "VISIBLE"),
				gt(events.endsAt, window.now),
				or(
					gte(events.publishedAt, window.publishedSince),
					lte(events.startsAt, window.startsBefore),
				),
			),
		);
}
