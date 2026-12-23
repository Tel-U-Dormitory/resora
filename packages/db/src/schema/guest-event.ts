import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { departments } from "./identity";

// Kegiatan untuk peserta di luar SR dan DT. Tanpa akun, undangan, GPS, poin, atau
// penilaian, jadi sengaja terpisah dari `events`.
export const guestEvents = pgTable(
	"guest_events",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		// Bagian acak pada tautan pendaftaran; bukan ID supaya tidak membuka data dalam.
		token: text("token").notNull(),
		title: text("title").notNull(),
		description: text("description").notNull().default(""),
		location: text("location").notNull(),
		posterObjectKey: text("poster_object_key"),
		posterWidth: integer("poster_width"),
		posterHeight: integer("poster_height"),
		startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
		endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
		opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
		closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
		registrationEnabled: boolean("registration_enabled")
			.notNull()
			.default(true),
		// NULL berarti tanpa batas.
		capacity: integer("capacity"),
		departmentCode: text("department_code")
			.notNull()
			.references(() => departments.code),
		createdByUserId: text("created_by_user_id")
			.notNull()
			.references(() => user.id),
		cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
		cancelledByUserId: text("cancelled_by_user_id").references(() => user.id),
		cancelReason: text("cancel_reason"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("guest_events_token_idx").on(t.token),
		index("guest_events_starts_idx").on(t.startsAt),
		check(
			"guest_events_text_valid",
			sql`length(btrim(${t.title})) > 0 AND length(btrim(${t.location})) > 0`,
		),
		check("guest_events_window_valid", sql`${t.startsAt} < ${t.endsAt}`),
		check(
			"guest_events_registration_window_valid",
			sql`${t.opensAt} < ${t.closesAt}`,
		),
		check("guest_events_capacity_valid", sql`${t.capacity} > 0`),
		check(
			"guest_events_cancellation_consistent",
			sql`(${t.cancelledAt} IS NULL) = (${t.cancelledByUserId} IS NULL) AND (${t.cancelledAt} IS NULL) = (${t.cancelReason} IS NULL)`,
		),
	],
).enableRLS();

export const guestParticipants = pgTable(
	"guest_participants",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		eventId: uuid("event_id")
			.notNull()
			.references(() => guestEvents.id),
		name: text("name").notNull(),
		identityNumber: text("identity_number").notNull(),
		email: text("email").notNull(),
		phone: text("phone").notNull().default(""),
		// Tanda acak buatan browser peserta; tidak pernah dikirim ke tampilan.
		deviceKey: text("device_key"),
		ticketCode: text("ticket_code").notNull(),
		registeredAt: timestamp("registered_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
		attendedAt: timestamp("attended_at", { withTimezone: true }),
		attendedByUserId: text("attended_by_user_id").references(() => user.id),
		attendanceMethod: text("attendance_method"),
	},
	(t) => [
		uniqueIndex("guest_participants_ticket_code_idx").on(t.ticketCode),
		index("guest_participants_event_idx").on(t.eventId),
		// Satu email, satu nomor identitas, dan satu perangkat per kegiatan.
		uniqueIndex("guest_participants_active_email_idx")
			.on(t.eventId, sql`lower(${t.email})`)
			.where(sql`${t.cancelledAt} IS NULL`),
		uniqueIndex("guest_participants_active_identity_idx")
			.on(t.eventId, sql`lower(${t.identityNumber})`)
			.where(sql`${t.cancelledAt} IS NULL`),
		uniqueIndex("guest_participants_active_device_idx")
			.on(t.eventId, t.deviceKey)
			.where(sql`${t.cancelledAt} IS NULL AND ${t.deviceKey} IS NOT NULL`),
		check(
			"guest_participants_method_valid",
			sql`${t.attendanceMethod} IN ('QR', 'KODE', 'EMAIL', 'MANUAL')`,
		),
		check(
			"guest_participants_attendance_consistent",
			sql`(${t.attendedAt} IS NULL) = (${t.attendedByUserId} IS NULL) AND (${t.attendedAt} IS NULL) = (${t.attendanceMethod} IS NULL)`,
		),
	],
).enableRLS();

export const guestParticipantAudits = pgTable(
	"guest_participant_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		participantId: uuid("participant_id")
			.notNull()
			.references(() => guestParticipants.id),
		// NULL bila peserta melakukannya sendiri.
		actorUserId: text("actor_user_id").references(() => user.id),
		action: text("action").notNull(),
		note: text("note"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		index("guest_participant_audits_participant_idx").on(
			t.participantId,
			t.createdAt,
		),
	],
).enableRLS();
