import type { Database, DatabaseTransaction } from "@resora/db";
import { activityRegistrationConfigs } from "@resora/db/schema/activity";
import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import type {
	ManagedRegistrationEventsInput,
	RegistrationConfig,
} from "./activity.contracts";

export {
	cancelOwnParticipantRegistration,
	insertParticipantRegistration,
	listEventRegistrations,
	listOwnRegistrations,
	readOwnRegistration,
	readOwnRegistrationAttempt,
	registrationCapacity,
	registrationReportTotals,
} from "./participant-registrations";
export { evaluateRegistrationFacts } from "./registration-facts";
export {
	listRegistrationSessions,
	saveRegistrationSession,
} from "./registration-sessions";

// The application caller owns the transaction and verifies the operator's department.
function configValues(config: RegistrationConfig) {
	return {
		enabled: config.enabled,
		waitingListEnabled: config.waitingListEnabled,
		confirmationRequired: config.confirmationRequired,
		opensAt: config.window ? new Date(config.window.opensAt) : null,
		closesAt: config.window ? new Date(config.window.closesAt) : null,
		capacity: config.capacity,
	};
}

const configFields = {
	eventId: activityRegistrationConfigs.eventId,
	departmentCode: activityRegistrationConfigs.departmentCode,
	enabled: activityRegistrationConfigs.enabled,
	waitingListEnabled: activityRegistrationConfigs.waitingListEnabled,
	confirmationRequired: activityRegistrationConfigs.confirmationRequired,
	opensAt: activityRegistrationConfigs.opensAt,
	closesAt: activityRegistrationConfigs.closesAt,
	capacity: activityRegistrationConfigs.capacity,
};

export function listDepartmentRegistrationConfigs(
	tx: DatabaseTransaction,
	departmentCode: string,
	{ offset, limit }: ManagedRegistrationEventsInput,
) {
	return tx
		.select({
			eventId: configFields.eventId,
			enabled: configFields.enabled,
			opensAt: configFields.opensAt,
			closesAt: configFields.closesAt,
			capacity: configFields.capacity,
		})
		.from(activityRegistrationConfigs)
		.where(eq(activityRegistrationConfigs.departmentCode, departmentCode))
		.orderBy(asc(activityRegistrationConfigs.eventId))
		.limit(limit + 1)
		.offset(offset);
}

export async function createRegistrationConfig(
	tx: DatabaseTransaction,
	eventId: string,
	departmentCode: string,
	config: RegistrationConfig,
) {
	await tx.insert(activityRegistrationConfigs).values({
		eventId,
		departmentCode,
		...configValues(config),
	});
}

export async function readRegistrationConfig(
	tx: Database | DatabaseTransaction,
	eventId: string,
) {
	const [config] = await tx
		.select(configFields)
		.from(activityRegistrationConfigs)
		.where(eq(activityRegistrationConfigs.eventId, eventId));
	return config;
}

export async function updateRegistrationConfig(
	tx: DatabaseTransaction,
	eventId: string,
	config: RegistrationConfig,
) {
	const [updated] = await tx
		.update(activityRegistrationConfigs)
		.set(configValues(config))
		.where(eq(activityRegistrationConfigs.eventId, eventId))
		.returning(configFields);
	if (!updated) throw new TRPCError({ code: "NOT_FOUND" });
	return updated;
}
