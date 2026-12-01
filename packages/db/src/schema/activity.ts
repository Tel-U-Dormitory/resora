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
import { events } from "./attendance";
import { user } from "./auth";
import { departments } from "./identity";

export const activityRegistrationConfigs = pgTable(
	"activity_registration_configs",
	{
		eventId: uuid("event_id")
			.primaryKey()
			.references(() => events.id, { onDelete: "cascade" }),
		departmentCode: text("department_code")
			.notNull()
			.references(() => departments.code),
		enabled: boolean("enabled").notNull(),
		waitingListEnabled: boolean("waiting_list_enabled")
			.notNull()
			.default(false),
		confirmationRequired: boolean("confirmation_required")
			.notNull()
			.default(false),
		opensAt: timestamp("opens_at", { withTimezone: true }),
		closesAt: timestamp("closes_at", { withTimezone: true }),
		capacity: integer("capacity"),
	},
	(t) => [
		index("activity_registration_configs_department_idx").on(t.departmentCode),
		check("activity_registration_configs_capacity", sql`${t.capacity} > 0`),
		check(
			"activity_registration_configs_confirmation_capacity",
			sql`NOT ${t.confirmationRequired} OR ${t.capacity} IS NOT NULL`,
		),
		check(
			"activity_registration_configs_window",
			sql`(${t.opensAt} IS NULL AND ${t.closesAt} IS NULL) OR (${t.opensAt} IS NOT NULL AND ${t.closesAt} IS NOT NULL AND ${t.opensAt} < ${t.closesAt})`,
		),
	],
).enableRLS();

export const activityRegistrations = pgTable(
	"activity_registrations",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		eventId: uuid("event_id")
			.notNull()
			.references(() => activityRegistrationConfigs.eventId),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		registeredAt: timestamp("registered_at", { withTimezone: true }).notNull(),
		cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
	},
	(t) => [
		uniqueIndex("activity_registrations_active_event_user_idx")
			.on(t.eventId, t.userId)
			.where(sql`${t.cancelledAt} IS NULL`),
		index("activity_registrations_event_idx").on(t.eventId),
		index("activity_registrations_user_event_idx").on(
			t.userId,
			t.eventId,
			t.registeredAt,
		),
		check(
			"activity_registrations_cancellation_time",
			sql`${t.cancelledAt} IS NULL OR ${t.cancelledAt} >= ${t.registeredAt}`,
		),
	],
).enableRLS();

export const activityRegistrationSessions = pgTable(
	"activity_registration_sessions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		eventId: uuid("event_id")
			.notNull()
			.references(() => activityRegistrationConfigs.eventId, {
				onDelete: "cascade",
			}),
		name: text("name").notNull(),
		capacity: integer("capacity"),
	},
	(t) => [
		index("activity_registration_sessions_event_idx").on(t.eventId, t.id),
		check(
			"activity_registration_sessions_name",
			sql`char_length(trim(${t.name})) BETWEEN 1 AND 150`,
		),
		check("activity_registration_sessions_capacity", sql`${t.capacity} > 0`),
	],
).enableRLS();
