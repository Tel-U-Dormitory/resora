import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type {
	ManagedRegistrationEventsInput,
	ParticipantRegistration,
} from "../modules/activity/activity.contracts";
import {
	cancelOwnParticipantRegistration,
	insertParticipantRegistration,
	listOwnRegistrations,
	readOwnRegistration,
	readOwnRegistrationAttempt,
	readRegistrationConfig,
} from "../modules/activity/activity.public";
import {
	type EventFact,
	lockEventForManagement,
	readEvent,
	readEventSummaries,
} from "../modules/events/events.public";
import { getLiveOperationalIdentity } from "../modules/identity/identity.public";

type ParticipantContext = {
	identity: ActiveIdentity;
	event: EventFact;
	config: NonNullable<Awaited<ReturnType<typeof readRegistrationConfig>>>;
	now: Date;
	registration: ParticipantRegistration | null;
};

// Only trusted server code can supply an approved policy. These writes have no tRPC routes.
type ParticipantPolicy = (
	context: ParticipantContext,
) => boolean | Promise<boolean>;

async function liveParticipant(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	if (!live) throw new TRPCError({ code: "FORBIDDEN" });
	return live;
}

export function getMyRegistration(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	return db.transaction(async (tx) => {
		const live = await liveParticipant(tx, identity);
		return readOwnRegistration(tx, eventId, live.userId);
	});
}

function canShowHistoricalEvent(
	event: Pick<EventFact, "status" | "visibility">,
) {
	return event.visibility === "VISIBLE" && event.status !== "DRAFT";
}

export function getMyRegistrationDetail(
	db: Database,
	identity: ActiveIdentity,
	registrationId: string,
) {
	return db.transaction(
		async (tx) => {
			const live = await liveParticipant(tx, identity);
			const owned = await readOwnRegistrationAttempt(
				tx,
				registrationId,
				live.userId,
			);
			if (!owned) throw new TRPCError({ code: "NOT_FOUND" });
			const { eventId, ...registration } = owned;
			const [event] = await readEvent(tx, eventId);
			return {
				accountId: live.userId,
				registration,
				event:
					event && canShowHistoricalEvent(event)
						? {
								title: event.title,
								description: event.description,
								startsAt: event.startsAt.toISOString(),
								endsAt: event.endsAt.toISOString(),
							}
						: null,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function getMyRegistrationHistory(
	db: Database,
	identity: ActiveIdentity,
	input: ManagedRegistrationEventsInput,
) {
	return db.transaction(
		async (tx) => {
			const live = await liveParticipant(tx, identity);
			const registrations = await listOwnRegistrations(tx, live.userId, input);
			const page = registrations.slice(0, input.limit);
			const events = page.length
				? await readEventSummaries(tx, [
						...new Set(page.map((row) => row.eventId)),
					])
				: [];
			const titles = new Map(
				events
					.filter(canShowHistoricalEvent)
					.map((event) => [event.id, event.title]),
			);
			return {
				accountId: live.userId,
				hasMore: registrations.length > input.limit,
				registrations: page.map(({ eventId, ...row }) => ({
					...row,
					eventTitle: titles.get(eventId) ?? null,
				})),
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

async function participantContext(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
	eventId: string,
	registrationId?: string,
): Promise<ParticipantContext> {
	const [event] = await lockEventForManagement(tx, eventId);
	const config = event && (await readRegistrationConfig(tx, eventId));
	if (!event || !config) throw new TRPCError({ code: "NOT_FOUND" });
	const live = await liveParticipant(tx, identity);
	const registration = await readOwnRegistration(
		tx,
		eventId,
		live.userId,
		registrationId,
	);
	return { identity: live, event, config, registration, now: new Date() };
}

export function registerParticipant(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	authorize?: ParticipantPolicy,
) {
	return db.transaction(async (tx) => {
		const context = await participantContext(tx, identity, eventId);
		const userId = context.identity.userId;
		const capacity = context.config.capacity;
		const registered = context.registration?.status === "REGISTERED";
		const registeredAt = new Date(context.now);
		if (
			context.event.status !== "PUBLISHED" ||
			context.event.visibility !== "VISIBLE"
		)
			throw new TRPCError({ code: "NOT_FOUND" });
		if (!context.config.enabled || !(await authorize?.(context)))
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "REGISTRATION_NOT_AUTHORIZED",
			});
		if (registered)
			throw new TRPCError({ code: "CONFLICT", message: "ALREADY_REGISTERED" });
		return insertParticipantRegistration(
			tx,
			eventId,
			userId,
			capacity,
			registeredAt,
		);
	});
}

export function cancelParticipantRegistration(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	registrationId: string,
	authorize?: ParticipantPolicy,
) {
	return db.transaction(async (tx) => {
		const context = await participantContext(
			tx,
			identity,
			eventId,
			registrationId,
		);
		if (!context.registration) throw new TRPCError({ code: "NOT_FOUND" });
		const userId = context.identity.userId;
		const cancelledAt = new Date(context.now);
		if (!(await authorize?.(context)))
			throw new TRPCError({
				code: "FORBIDDEN",
				message: "CANCELLATION_NOT_AUTHORIZED",
			});
		return cancelOwnParticipantRegistration(
			tx,
			eventId,
			registrationId,
			userId,
			cancelledAt,
		);
	});
}
