import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type { EventDraft } from "../contracts/attendance";
import type {
	ManagedRegistrationConfiguration,
	ManagedRegistrationEvent,
	ManagedRegistrationEventsInput,
	RegistrationCapacity,
	RegistrationConfig,
} from "../modules/activity/activity.contracts";
import {
	createRegistrationConfig,
	evaluateRegistrationFacts,
	listDepartmentRegistrationConfigs,
	listRegistrationSessions,
	readRegistrationConfig,
	registrationCapacity,
	saveRegistrationSession,
	updateRegistrationConfig,
} from "../modules/activity/activity.public";
import {
	type EventFact,
	lockEventForManagement,
	readEvent,
	readEventSummaries,
} from "../modules/events/events.public";
import {
	canAccessPersonalSr,
	getLiveOperationalIdentity,
} from "../modules/identity/identity.public";
import { insertInternalEventDraft } from "./internal-events/lifecycle";

export function registrationDepartment(identity: ActiveIdentity | null) {
	if (!canAccessPersonalSr(identity) || identity.positionCode !== "KADEP")
		throw new TRPCError({ code: "FORBIDDEN" });
	return identity.departmentCode;
}

export function listManagedRegistrationEvents(
	db: Database,
	identity: ActiveIdentity,
	input: ManagedRegistrationEventsInput,
) {
	registrationDepartment(identity);
	return db.transaction(
		async (tx) => {
			const department = registrationDepartment(
				await getLiveOperationalIdentity(tx, identity.userId),
			);
			const scope = { accountId: identity.userId, departmentCode: department };
			const configs = await listDepartmentRegistrationConfigs(
				tx,
				department,
				input,
			);
			const page = configs.slice(0, input.limit);
			if (!page.length) return { scope, events: [], hasMore: false };
			const summaries = await readEventSummaries(
				tx,
				page.map(({ eventId }) => eventId),
			);
			const byId = new Map(summaries.map((event) => [event.id, event]));
			const events: ManagedRegistrationEvent[] = page.map((config) => {
				const event = byId.get(config.eventId);
				if (!event) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
				return {
					...config,
					title: event.title,
					startsAt: event.startsAt.toISOString(),
					endsAt: event.endsAt.toISOString(),
					status: event.status,
					opensAt: config.opensAt?.toISOString() ?? null,
					closesAt: config.closesAt?.toISOString() ?? null,
				};
			});
			return { scope, events, hasMore: configs.length > input.limit };
		},
		{ isolationLevel: "repeatable read" },
	);
}

export async function createRegistrationEvent(
	db: Database,
	identity: ActiveIdentity,
	draft: EventDraft,
	config: RegistrationConfig,
) {
	registrationDepartment(identity);
	return db.transaction(async (tx) => {
		const live = await getLiveOperationalIdentity(tx, identity.userId);
		const department = registrationDepartment(live);
		const eventId = await insertInternalEventDraft(tx, draft, identity.userId);
		await createRegistrationConfig(tx, eventId, department, config);
		return { eventId };
	});
}

export async function scopedConfig(
	tx: DatabaseTransaction,
	identity: ActiveIdentity,
	eventId: string,
) {
	const live = await getLiveOperationalIdentity(tx, identity.userId);
	const department = registrationDepartment(live);
	const config = await readRegistrationConfig(tx, eventId);
	if (!config) throw new TRPCError({ code: "NOT_FOUND" });
	if (config.departmentCode !== department)
		throw new TRPCError({ code: "FORBIDDEN" });
	return config;
}

function configurationResponse(
	config: NonNullable<Awaited<ReturnType<typeof readRegistrationConfig>>>,
	event: Pick<EventFact, "status" | "visibility">,
	capacity: RegistrationCapacity,
): ManagedRegistrationConfiguration {
	return {
		...config,
		...capacity,
		opensAt: config.opensAt?.toISOString() ?? null,
		closesAt: config.closesAt?.toISOString() ?? null,
		facts: evaluateRegistrationFacts(config, event, new Date()),
	};
}

export function getEventRegistration(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	registrationDepartment(identity);
	return db.transaction(
		async (tx) => {
			const config = await scopedConfig(tx, identity, eventId);
			const [event] = await readEvent(tx, eventId);
			if (!event) throw new TRPCError({ code: "NOT_FOUND" });
			return configurationResponse(
				config,
				event,
				await registrationCapacity(tx, eventId, config.capacity),
			);
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function configureEventRegistration(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	config: RegistrationConfig,
) {
	registrationDepartment(identity);
	return db.transaction(async (tx) => {
		const [event] = await lockEventForManagement(tx, eventId);
		if (!event) throw new TRPCError({ code: "NOT_FOUND" });
		const saved = await scopedConfig(tx, identity, eventId);
		if (
			config.capacity === null &&
			(config.confirmationRequired ?? saved.confirmationRequired)
		)
			throw new TRPCError({
				code: "BAD_REQUEST",
				message: "CONFIRMATION_REQUIRES_LIMITED_CAPACITY",
			});
		const capacity = await registrationCapacity(tx, eventId, config.capacity);
		if (
			config.capacity !== null &&
			capacity.registrationCount > config.capacity
		)
			throw new TRPCError({
				code: "CONFLICT",
				message: "CAPACITY_BELOW_REGISTRATIONS",
			});
		const updated = await updateRegistrationConfig(tx, eventId, config);
		return configurationResponse(updated, event, capacity);
	});
}

export function getManagedRegistrationSessions(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	input: ManagedRegistrationEventsInput,
) {
	registrationDepartment(identity);
	return db.transaction(
		async (tx) => {
			const config = await scopedConfig(tx, identity, eventId);
			return {
				scope: {
					accountId: identity.userId,
					departmentCode: config.departmentCode,
					eventId: config.eventId,
				},
				...(await listRegistrationSessions(tx, eventId, input)),
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function configureRegistrationSession(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	input: Parameters<typeof saveRegistrationSession>[2],
) {
	registrationDepartment(identity);
	return db.transaction(async (tx) => {
		const [event] = await lockEventForManagement(tx, eventId);
		if (!event) throw new TRPCError({ code: "NOT_FOUND" });
		await scopedConfig(tx, identity, eventId);
		await saveRegistrationSession(tx, eventId, input);
	});
}
