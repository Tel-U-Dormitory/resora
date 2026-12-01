import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type {
	ManagedRegistrationEventsInput,
	ParticipantRegistration,
} from "../modules/activity/activity.contracts";
import {
	cancelOwnParticipantRegistration,
	evaluateRegistrationFacts,
	insertParticipantRegistration,
	listOwnRegistrations,
	readOwnRegistration,
	readOwnRegistrationAttempt,
	readRegistrationConfig,
	registrationCapacity,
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

export function isEligibleInternalParticipant(identity: ActiveIdentity) {
	return identity.actor === "SR" || identity.actor === "DT";
}

type SelfActionContext = Pick<
	ParticipantContext,
	"identity" | "config" | "registration" | "now"
> & {
	event: Pick<EventFact, "status" | "visibility" | "startsAt">;
};

export function canSelfRegister(context: SelfActionContext) {
	if (!isEligibleInternalParticipant(context.identity)) return false;
	if (
		context.event.status !== "PUBLISHED" ||
		context.event.visibility !== "VISIBLE"
	)
		return false;
	if (!context.config.enabled) return false;
	const facts = evaluateRegistrationFacts(
		context.config,
		context.event,
		context.now,
	);
	if (facts.openingReached === false) return false;
	if (facts.closingReached === true) return false;
	return true;
}

export function canSelfCancel(context: SelfActionContext) {
	if (!isEligibleInternalParticipant(context.identity)) return false;
	if (context.registration?.status !== "REGISTERED") return false;
	if (
		context.event.status !== "PUBLISHED" ||
		context.event.visibility !== "VISIBLE"
	)
		return false;
	if (context.config.closesAt && context.now >= context.config.closesAt) {
		return false;
	}
	if (!context.config.closesAt && context.now >= context.event.startsAt) {
		return false;
	}
	return true;
}

export function getParticipantRegistrationState(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	return db.transaction(
		async (tx) => {
			const live = await liveParticipant(tx, identity);
			const [event] = await readEvent(tx, eventId);
			if (event?.visibility !== "VISIBLE" || event.status === "DRAFT") {
				return null;
			}
			const config = await readRegistrationConfig(tx, eventId);
			if (!config) return null;
			const myRegistration = await readOwnRegistration(
				tx,
				eventId,
				live.userId,
			);
			if (!config.enabled && !myRegistration) return null;

			const now = new Date();
			const facts = evaluateRegistrationFacts(config, event, now);
			const capacity = await registrationCapacity(tx, eventId, config.capacity);
			const context: ParticipantContext = {
				identity: live,
				event,
				config,
				registration: myRegistration,
				now,
			};
			const isRegistered = myRegistration?.status === "REGISTERED";
			const isFull =
				capacity.remainingCapacity !== null && capacity.remainingCapacity <= 0;
			const eligible = isEligibleInternalParticipant(live);
			const canRegister = !isRegistered && !isFull && canSelfRegister(context);
			const canCancel = isRegistered && canSelfCancel(context);

			let unavailableReason:
				| "NOT_ELIGIBLE"
				| "DISABLED"
				| "NOT_OPEN_YET"
				| "CLOSED"
				| "FULL"
				| null = null;
			if (!isRegistered) {
				if (!eligible) unavailableReason = "NOT_ELIGIBLE";
				else if (!config.enabled) unavailableReason = "DISABLED";
				else if (event.status !== "PUBLISHED") unavailableReason = "CLOSED";
				else if (facts.openingReached === false)
					unavailableReason = "NOT_OPEN_YET";
				else if (facts.closingReached === true) unavailableReason = "CLOSED";
				else if (isFull) unavailableReason = "FULL";
			}

			return {
				eventId,
				enabled: config.enabled,
				capacity: config.capacity,
				registrationCount: capacity.registrationCount,
				remainingCapacity: capacity.remainingCapacity,
				window:
					config.opensAt && config.closesAt
						? {
								opensAt: config.opensAt.toISOString(),
								closesAt: config.closesAt.toISOString(),
							}
						: null,
				facts,
				myRegistration,
				canRegister,
				canCancel,
				unavailableReason,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function selfRegisterForEvent(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	return registerParticipant(db, identity, eventId, canSelfRegister);
}

export function selfCancelRegistration(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	registrationId: string,
) {
	return cancelParticipantRegistration(
		db,
		identity,
		eventId,
		registrationId,
		canSelfCancel,
	);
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
