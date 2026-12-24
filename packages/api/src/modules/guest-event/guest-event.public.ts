import type { Database } from "@resora/db";
import { guestEvents, guestParticipants } from "@resora/db/schema/guest-event";
import { and, count, gte, isNull, lt } from "drizzle-orm";

/** Jumlah kegiatan umum dan peserta yang hadir, tanpa data dirinya. */
export async function readGuestAggregate(
	db: Database,
	{ from, until }: { from: Date; until: Date },
) {
	const [[events], [attended]] = await Promise.all([
		db
			.select({ total: count() })
			.from(guestEvents)
			.where(
				and(
					isNull(guestEvents.cancelledAt),
					gte(guestEvents.startsAt, from),
					lt(guestEvents.startsAt, until),
				),
			),
		db
			.select({ total: count() })
			.from(guestParticipants)
			.where(
				and(
					gte(guestParticipants.attendedAt, from),
					lt(guestParticipants.attendedAt, until),
				),
			),
	]);
	return { events: events?.total ?? 0, attended: attended?.total ?? 0 };
}
