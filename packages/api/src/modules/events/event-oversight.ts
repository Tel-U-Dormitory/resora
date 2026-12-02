import type { Database, DatabaseTransaction } from "@resora/db";
import { events } from "@resora/db/schema/events";
import { and, desc, gte, inArray, lt, ne, sql } from "drizzle-orm";

export type OversightEventInput = {
	from: Date;
	to: Date;
	limit: number;
	offset: number;
};

// Read-only institutional view: published/closed, non-hidden events only. No roster,
// participant or creator data leaves Events. The schema has no location column, so
// none is returned.
export async function readEventOversight(
	db: Database | DatabaseTransaction,
	input: OversightEventInput,
) {
	const where = and(
		inArray(events.status, ["PUBLISHED", "CLOSED"]),
		ne(events.visibility, "HIDDEN"),
		gte(events.startsAt, input.from),
		lt(events.startsAt, input.to),
	);
	const [counts, items] = await Promise.all([
		db
			.select({ status: events.status, total: sql<number>`count(*)::int` })
			.from(events)
			.where(where)
			.groupBy(events.status),
		db
			.select({
				eventId: events.id,
				title: events.title,
				status: events.status,
				organizationContext: events.organizationContext,
				organizerName: events.snapshotCommitteeName,
				startsAt: events.startsAt,
				endsAt: events.endsAt,
			})
			.from(events)
			.where(where)
			.orderBy(desc(events.startsAt), desc(events.id))
			.limit(input.limit)
			.offset(input.offset),
	]);
	const total = (status: "PUBLISHED" | "CLOSED") =>
		counts.find((row) => row.status === status)?.total ?? 0;
	return {
		published: total("PUBLISHED"),
		closed: total("CLOSED"),
		total: total("PUBLISHED") + total("CLOSED"),
		items,
	};
}
