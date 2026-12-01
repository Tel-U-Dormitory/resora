import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type { ManagedRegistrationEventsInput } from "../modules/activity/activity.contracts";
import {
	listEventRegistrations,
	registrationReportTotals,
} from "../modules/activity/activity.public";
import { readEvent } from "../modules/events/events.public";
import { getUserDisplayNames } from "../modules/identity/identity.public";
import { csvCell } from "../utils/csv";
import { registrationDepartment, scopedConfig } from "./activity-registration";

const exportLimit = 10_000;

async function reportEventTitle(tx: DatabaseTransaction, eventId: string) {
	const [event] = await readEvent(tx, eventId);
	if (!event) throw new TRPCError({ code: "NOT_FOUND" });
	return event.title;
}

async function participantRows(
	tx: DatabaseTransaction,
	eventId: string,
	input: ManagedRegistrationEventsInput,
) {
	const rows = await listEventRegistrations(tx, eventId, input);
	const names = await getUserDisplayNames(
		tx,
		rows.map(({ userId }) => userId),
	);
	return rows.map(
		({ userId, registrationId, status, registeredAt, cancelledAt }) => ({
			registrationId,
			name: names.get(userId) ?? null,
			status,
			registeredAt,
			cancelledAt,
		}),
	);
}

export function getManagedRegistrationReport(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	input: ManagedRegistrationEventsInput,
) {
	registrationDepartment(identity);
	return db.transaction(
		async (tx) => {
			const config = await scopedConfig(tx, identity, eventId);
			const eventTitle = await reportEventTitle(tx, eventId);
			const totals = await registrationReportTotals(tx, eventId);
			const participants = await participantRows(tx, eventId, input);
			return {
				scope: {
					accountId: identity.userId,
					departmentCode: config.departmentCode,
					eventId: config.eventId,
				},
				totals,
				eventTitle,
				participants,
				hasMore: input.offset + input.limit < totals.active + totals.cancelled,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function exportManagedRegistrationReport(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
) {
	registrationDepartment(identity);
	return db.transaction(
		async (tx) => {
			const config = await scopedConfig(tx, identity, eventId);
			const eventTitle = await reportEventTitle(tx, eventId);
			const totals = await registrationReportTotals(tx, eventId);
			if (totals.active + totals.cancelled > exportLimit)
				throw new TRPCError({
					code: "PAYLOAD_TOO_LARGE",
					message: "REGISTRATION_REPORT_TOO_LARGE",
				});
			const participants = await participantRows(tx, eventId, {
				offset: 0,
				limit: exportLimit,
			});
			const rows = [
				["Event", eventTitle],
				["Pendaftar aktif", totals.active],
				["Pendaftaran dibatalkan", totals.cancelled],
				[],
				["Nama", "Status", "Waktu pendaftaran (UTC)", "Waktu pembatalan (UTC)"],
				...participants.map(({ name, status, registeredAt, cancelledAt }) => [
					name,
					status === "REGISTERED" ? "Terdaftar" : "Dibatalkan",
					registeredAt,
					cancelledAt,
				]),
			];
			return {
				scope: {
					accountId: identity.userId,
					departmentCode: config.departmentCode,
					eventId: config.eventId,
				},
				filename: `rekap-pendaftaran-${config.eventId}.csv`,
				content: `\uFEFF${rows.map((row) => row.map((cell) => csvCell(cell)).join(",")).join("\r\n")}\r\n`,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}
