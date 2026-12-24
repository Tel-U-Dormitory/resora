import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type { ParticipantRegistration } from "../modules/activity/activity.contracts";
import {
	evaluateRegistrationFacts,
	insertParticipantRegistration,
	readOwnRegistration,
	readRegistrationConfig,
} from "../modules/activity/activity.public";
import {
	type EventFact,
	lockEventForManagement,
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

export function selfRegisterForEvent(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	return registerParticipant(db, identity, eventId, canSelfRegister);
}
