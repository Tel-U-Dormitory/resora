import type { Database, DatabaseTransaction } from "@resora/db";
import { activityRegistrations as registrations } from "@resora/db/schema/activity";
import { TRPCError } from "@trpc/server";
import { and, count, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type {
	ParticipantRegistration,
	RegistrationCapacity,
	RegistrationReportStatus,
} from "./activity.contracts";

const facts = {
	id: registrations.id,
	eventId: registrations.eventId,
	registeredAt: registrations.registeredAt,
	cancelledAt: registrations.cancelledAt,
};
type RegistrationFact = {
	id: string;
	eventId: string;
	registeredAt: Date;
	cancelledAt: Date | null;
};

function registrationResponse(row: RegistrationFact): ParticipantRegistration {
	return {
		registrationId: row.id,
		eventId: row.eventId,
		status: row.cancelledAt ? "CANCELLED" : "REGISTERED",
		registeredAt: row.registeredAt.toISOString(),
		cancelledAt: row.cancelledAt?.toISOString() ?? null,
	};
}

export async function registrationCapacity(
	tx: DatabaseTransaction,
	eventId: string,
	capacity: number | null,
): Promise<RegistrationCapacity> {
	const [row] = await tx
		.select({ total: count() })
		.from(registrations)
		.where(
			and(
				eq(registrations.eventId, eventId),
				isNull(registrations.cancelledAt),
			),
		);
	const registrationCount = row?.total ?? 0;
	return {
		registrationCount,
		remainingCapacity:
			capacity === null ? null : Math.max(0, capacity - registrationCount),
	};
}

export async function readOwnRegistration(
	tx: Database | DatabaseTransaction,
	eventId: string,
	userId: string,
	registrationId?: string,
) {
	const [row] = await tx
		.select(facts)
		.from(registrations)
		.where(
			and(
				eq(registrations.eventId, eventId),
				eq(registrations.userId, userId),
				registrationId ? eq(registrations.id, registrationId) : undefined,
			),
		)
		.orderBy(
			desc(isNull(registrations.cancelledAt)),
			desc(registrations.registeredAt),
			desc(registrations.id),
		)
		.limit(1);
	return row ? registrationResponse(row) : null;
}

export async function listOwnRegistrations(
	tx: DatabaseTransaction,
	userId: string,
	{ offset, limit }: { offset: number; limit: number },
) {
	const rows = await tx
		.select(facts)
		.from(registrations)
		.where(eq(registrations.userId, userId))
		.orderBy(desc(registrations.registeredAt), desc(registrations.id))
		.limit(limit + 1)
		.offset(offset);
	return rows.map(registrationResponse);
}

export async function readOwnRegistrationAttempt(
	tx: DatabaseTransaction,
	registrationId: string,
	userId: string,
) {
	const [row] = await tx
		.select(facts)
		.from(registrations)
		.where(
			and(
				eq(registrations.id, registrationId),
				eq(registrations.userId, userId),
			),
		);
	return row ? registrationResponse(row) : null;
}

export async function registrationReportTotals(
	tx: DatabaseTransaction,
	eventId: string,
) {
	const [row] = await tx
		.select({
			active:
				sql<number>`count(*) FILTER (WHERE ${registrations.cancelledAt} IS NULL)`.mapWith(
					Number,
				),
			cancelled:
				sql<number>`count(*) FILTER (WHERE ${registrations.cancelledAt} IS NOT NULL)`.mapWith(
					Number,
				),
		})
		.from(registrations)
		.where(eq(registrations.eventId, eventId));
	return row ?? { active: 0, cancelled: 0 };
}

export async function listEventRegistrations(
	tx: DatabaseTransaction,
	eventId: string,
	{
		offset,
		limit,
		status,
	}: { offset: number; limit: number; status: RegistrationReportStatus },
) {
	const cancelledAt = registrations.cancelledAt;
	const filter =
		status === "REGISTERED"
			? isNull(cancelledAt)
			: status === "CANCELLED"
				? isNotNull(cancelledAt)
				: undefined;
	const rows = await tx
		.select({ ...facts, userId: registrations.userId })
		.from(registrations)
		.where(and(eq(registrations.eventId, eventId), filter))
		.orderBy(desc(registrations.registeredAt), desc(registrations.id))
		.offset(offset)
		.limit(limit);
	return rows.map((row) => ({
		...registrationResponse(row),
		userId: row.userId,
	}));
}

// Registration, cancellation and configuration writers hold the same Events row lock.
export async function insertParticipantRegistration(
	tx: DatabaseTransaction,
	eventId: string,
	userId: string,
	capacity: number | null,
	now: Date,
) {
	if (
		capacity !== null &&
		(await registrationCapacity(tx, eventId, capacity)).remainingCapacity === 0
	)
		throw new TRPCError({ code: "CONFLICT", message: "REGISTRATION_FULL" });
	const [row] = await tx
		.insert(registrations)
		.values({ eventId, userId, registeredAt: now })
		.onConflictDoNothing()
		.returning(facts);
	if (!row)
		throw new TRPCError({ code: "CONFLICT", message: "ALREADY_REGISTERED" });
	return registrationResponse(row);
}

export async function cancelOwnParticipantRegistration(
	tx: DatabaseTransaction,
	eventId: string,
	registrationId: string,
	userId: string,
	now: Date,
) {
	const [row] = await tx
		.update(registrations)
		.set({ cancelledAt: now })
		.where(
			and(
				eq(registrations.eventId, eventId),
				eq(registrations.id, registrationId),
				eq(registrations.userId, userId),
				isNull(registrations.cancelledAt),
			),
		)
		.returning(facts);
	if (!row)
		throw new TRPCError({
			code: "CONFLICT",
			message: "REGISTRATION_NOT_ACTIVE",
		});
	return registrationResponse(row);
}
