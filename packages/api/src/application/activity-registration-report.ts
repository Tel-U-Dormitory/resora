import type { ActiveIdentity } from "@resora/auth/sr-access";
import type { Database, DatabaseTransaction } from "@resora/db";
import { TRPCError } from "@trpc/server";
import type {
	ManagedRegistrationEventsInput,
	RegistrationReportStatus,
} from "../modules/activity/activity.contracts";
import {
	listEventRegistrations,
	registrationReportTotals,
} from "../modules/activity/activity.public";
import { readEvent } from "../modules/events/events.public";
import { getUserDisplayNames } from "../modules/identity/identity.public";
import { csvCell } from "../utils/csv";
import { registrationDepartment, scopedConfig } from "./activity-registration";

const exportLimit = 10_000;
const statusLabels = {
	ALL: "Semua status",
	REGISTERED: "Terdaftar",
	CANCELLED: "Dibatalkan",
};

function matchingCount(
	totals: { active: number; cancelled: number },
	status: RegistrationReportStatus,
) {
	if (status === "REGISTERED") return totals.active;
	if (status === "CANCELLED") return totals.cancelled;
	return totals.active + totals.cancelled;
}

async function reportEventTitle(tx: DatabaseTransaction, eventId: string) {
	const [event] = await readEvent(tx, eventId);
	if (!event) throw new TRPCError({ code: "NOT_FOUND" });
	return event.title;
}

async function participantRows(
	tx: DatabaseTransaction,
	eventId: string,
	input: ManagedRegistrationEventsInput & { status: RegistrationReportStatus },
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
	input: ManagedRegistrationEventsInput & { status: RegistrationReportStatus },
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
				status: input.status,
				hasMore:
					input.offset + input.limit < matchingCount(totals, input.status),
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}

export function exportManagedRegistrationReport(
	db: Database,
	identity: ActiveIdentity,
	eventId: string,
	status: RegistrationReportStatus,
) {
	registrationDepartment(identity);
	return db.transaction(
		async (tx) => {
			const config = await scopedConfig(tx, identity, eventId);
			const eventTitle = await reportEventTitle(tx, eventId);
			const totals = await registrationReportTotals(tx, eventId);
			if (matchingCount(totals, status) > exportLimit)
				throw new TRPCError({
					code: "PAYLOAD_TOO_LARGE",
					message: "REGISTRATION_REPORT_TOO_LARGE",
				});
			const participants = await participantRows(tx, eventId, {
				offset: 0,
				limit: exportLimit,
				status,
			});
			const rows = [
				["Event", eventTitle],
				["Pendaftar aktif", totals.active],
				["Pendaftaran dibatalkan", totals.cancelled],
				["Filter daftar peserta", statusLabels[status]],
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
				status,
				filename: `rekap-pendaftaran-${config.eventId}${status === "ALL" ? "" : `-${statusLabels[status].toLowerCase()}`}.csv`,
				content: `\uFEFF${rows.map((row) => row.map((cell) => csvCell(cell)).join(",")).join("\r\n")}\r\n`,
			};
		},
		{ isolationLevel: "repeatable read" },
	);
}
