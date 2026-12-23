import type { Database, DatabaseTransaction } from "@resora/db";
import { eventParticipants, events } from "@resora/db/schema/events";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { isCancelledEvent } from "./event.policy";

/** Kegiatan yang sudah terbit pada satu rentang waktu, tanpa nama peserta atau pembuatnya. */
export async function readEventOversight(
	db: Database | DatabaseTransaction,
	{ from, until }: { from: Date; until: Date },
) {
	const rows = await db
		.select({
			eventId: events.id,
			title: events.title,
			status: events.status,
			organizerName: events.snapshotCommitteeName,
			startsAt: events.startsAt,
			endsAt: events.endsAt,
			closedAt: events.closedAt,
			invited: sql<number>`count(${eventParticipants.userId})::int`,
		})
		.from(events)
		.leftJoin(eventParticipants, eq(eventParticipants.eventId, events.id))
		.where(
			and(
				inArray(events.status, ["PUBLISHED", "CLOSED"]),
				eq(events.visibility, "VISIBLE"),
				gte(events.startsAt, from),
				lt(events.startsAt, until),
			),
		)
		.groupBy(events.id)
		.orderBy(desc(events.startsAt), desc(events.id));
	return rows.filter((event) => !isCancelledEvent(event));
}
