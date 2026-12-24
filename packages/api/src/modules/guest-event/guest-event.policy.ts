import type { ActiveIdentity } from "@resora/auth/sr-access";
import type {
	guestEvents,
	guestParticipants,
} from "@resora/db/schema/guest-event";
import { jakartaDate } from "../../utils/date";
import {
	canAccessPersonalSr,
	hasSuperadminPrivilege,
} from "../identity/identity.public";
import type { RegistrationStatus } from "./guest-event.contracts";

export type GuestEvent = typeof guestEvents.$inferSelect;
export type Guest = typeof guestParticipants.$inferSelect;

/** INTI, KADEP, dan superadmin. */
export function canCreateGuestEvent(identity: ActiveIdentity) {
	return (
		hasSuperadminPrivilege(identity) ||
		(canAccessPersonalSr(identity) &&
			(identity.departmentCode === "INTI" || identity.positionCode === "KADEP"))
	);
}

/** INTI mengelola semuanya; KADEP hanya kegiatan departemennya. */
export function canManageGuestEvent(
	identity: ActiveIdentity,
	event: Pick<GuestEvent, "departmentCode">,
) {
	return (
		canCreateGuestEvent(identity) &&
		(hasSuperadminPrivilege(identity) ||
			(identity.actor === "SR" &&
				(identity.departmentCode === "INTI" ||
					identity.departmentCode === event.departmentCode)))
	);
}

export function registrationStatus(
	event: GuestEvent,
	registered: number,
	now: Date,
): RegistrationStatus {
	if (event.cancelledAt) return "BATAL";
	if (!event.registrationEnabled || event.closesAt <= now) return "TUTUP";
	if (event.opensAt > now) return "NANTI";
	return event.capacity !== null && registered >= event.capacity
		? "PENUH"
		: "BUKA";
}

/** Tiket hanya bisa discan pada hari kegiatannya. */
export function isEventDay(event: GuestEvent, now: Date) {
	const today = jakartaDate(now);
	return (
		!event.cancelledAt &&
		jakartaDate(event.startsAt) <= today &&
		today <= jakartaDate(event.endsAt)
	);
}

export function isPastEvent(event: GuestEvent, now: Date) {
	return Boolean(event.cancelledAt) || event.endsAt < now;
}

export function canCancelTicket(guest: Guest, status: RegistrationStatus) {
	return (
		!guest.cancelledAt &&
		!guest.attendedAt &&
		(status === "BUKA" || status === "PENUH")
	);
}

export type TicketQuery = { by: "id" | "email" | "code"; value: string };

/** QR berisi tautan tiket. Cadangannya kode pendek atau email yang didaftarkan. */
export function readTicketQuery(text: string): TicketQuery {
	const id = /\/tiket\/([\da-f-]{36})/i.exec(text)?.[1];
	if (id) return { by: "id", value: id.toLowerCase() };
	if (text.includes("@"))
		return { by: "email", value: text.trim().toLowerCase() };
	const code = text.toUpperCase().replace(/[^A-Z0-9]/g, "");
	return { by: "code", value: `${code.slice(0, 4)}-${code.slice(4)}` };
}
