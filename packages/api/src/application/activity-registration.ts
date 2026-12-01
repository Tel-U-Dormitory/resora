import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type { EventDraft } from "../contracts/attendance";
import type { RegistrationConfig } from "../modules/activity/activity.contracts";
import {
	createRegistrationConfig,
	readRegistrationConfig,
	updateRegistrationConfig,
} from "../modules/activity/activity.public";
import { lockEventForManagement } from "../modules/events/events.public";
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

async function scopedConfig(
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

export function getEventRegistration(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	registrationDepartment(identity);
	return db.transaction((tx) => scopedConfig(tx, identity, eventId));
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
		await scopedConfig(tx, identity, eventId);
		return updateRegistrationConfig(tx, eventId, config);
	});
}
