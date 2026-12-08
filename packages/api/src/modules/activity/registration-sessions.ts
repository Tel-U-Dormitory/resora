import type { DatabaseTransaction } from "@resora/db";
import { activityRegistrationSessions as sessions } from "@resora/db/schema/activity";
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";

const fields = {
	id: sessions.id,
	name: sessions.name,
	capacity: sessions.capacity,
};

export async function listRegistrationSessions(
	tx: DatabaseTransaction,
	eventId: string,
	{ offset, limit }: { offset: number; limit: number },
) {
	const rows = await tx
		.select(fields)
		.from(sessions)
		.where(eq(sessions.eventId, eventId))
		.orderBy(sessions.id)
		.offset(offset)
		.limit(limit + 1);
	return { sessions: rows.slice(0, limit), hasMore: rows.length > limit };
}

export async function saveRegistrationSession(
	tx: DatabaseTransaction,
	eventId: string,
	{
		sessionId,
		name,
		capacity,
	}: { sessionId?: string; name: string; capacity: number | null },
) {
	const [row] = sessionId
		? await tx
				.update(sessions)
				.set({ name, capacity })
				.where(and(eq(sessions.eventId, eventId), eq(sessions.id, sessionId)))
				.returning(fields)
		: await tx
				.insert(sessions)
				.values({ eventId, name, capacity })
				.returning(fields);
	if (!row) throw new TRPCError({ code: "NOT_FOUND" });
	return row;
}
