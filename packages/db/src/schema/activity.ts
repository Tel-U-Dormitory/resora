import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { events } from "./attendance";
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
		opensAt: timestamp("opens_at", { withTimezone: true }),
		closesAt: timestamp("closes_at", { withTimezone: true }),
		capacity: integer("capacity"),
	},
	(t) => [
		index("activity_registration_configs_department_idx").on(t.departmentCode),
		check("activity_registration_configs_capacity", sql`${t.capacity} > 0`),
		check(
			"activity_registration_configs_window",
			sql`(${t.opensAt} IS NULL AND ${t.closesAt} IS NULL) OR (${t.opensAt} IS NOT NULL AND ${t.closesAt} IS NOT NULL AND ${t.opensAt} < ${t.closesAt})`,
		),
	],
).enableRLS();
