import { sql } from "drizzle-orm";
import {
	check,
	foreignKey,
	index,
	integer,
	pgTable,
	primaryKey,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { buildings, srProfiles } from "./identity";

export const cleanDormFloors = pgTable(
	"clean_dorm_floors",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		buildingId: uuid("building_id")
			.notNull()
			.references(() => buildings.id),
		label: text("label").notNull(),
	},
	(t) => [
		unique("clean_dorm_floors_building_label_key").on(t.buildingId, t.label),
		check(
			"clean_dorm_floors_label_nonblank",
			sql`length(btrim(${t.label})) > 0`,
		),
	],
).enableRLS();

export const cleanDormRooms = pgTable(
	"clean_dorm_rooms",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		floorId: uuid("floor_id")
			.notNull()
			.references(() => cleanDormFloors.id),
		label: text("label").notNull(),
	},
	(t) => [
		unique("clean_dorm_rooms_floor_label_key").on(t.floorId, t.label),
		check(
			"clean_dorm_rooms_label_nonblank",
			sql`length(btrim(${t.label})) > 0`,
		),
	],
).enableRLS();

export const cleanDormPeriods = pgTable(
	"clean_dorm_periods",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		name: text("name").notNull(),
		startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
		endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
		version: integer("version").default(1).notNull(),
	},
	(t) => [
		check(
			"clean_dorm_periods_name_nonblank",
			sql`length(btrim(${t.name})) > 0`,
		),
		check("clean_dorm_periods_time_window", sql`${t.startsAt} < ${t.endsAt}`),
	],
).enableRLS();

export const cleanDormRoomTargets = pgTable(
	"clean_dorm_room_targets",
	{
		periodId: uuid("period_id")
			.notNull()
			.references(() => cleanDormPeriods.id),
		roomId: uuid("room_id")
			.notNull()
			.references(() => cleanDormRooms.id),
		buildingId: uuid("building_id")
			.notNull()
			.references(() => buildings.id),
		buildingName: text("building_name").notNull(),
		floorId: uuid("floor_id").notNull(),
		floorLabel: text("floor_label").notNull(),
		roomLabel: text("room_label").notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.periodId, t.roomId] }),
		index("clean_dorm_targets_building_period_idx").on(
			t.buildingId,
			t.periodId,
		),
		index("clean_dorm_targets_room_idx").on(t.roomId),
	],
).enableRLS();

export const cleanDormInspections = pgTable(
	"clean_dorm_inspections",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		periodId: uuid("period_id").notNull(),
		roomId: uuid("room_id").notNull(),
		inspectorUserId: text("inspector_user_id")
			.notNull()
			.references(() => srProfiles.userId),
		bathroom: integer("bathroom"),
		room: integer("room"),
		mattress: integer("mattress"),
		odor: integer("odor"),
		description: text("description"),
		version: integer("version").default(1).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		finalizedAt: timestamp("finalized_at", { withTimezone: true }),
	},
	(t) => [
		foreignKey({
			name: "clean_dorm_inspections_target_fkey",
			columns: [t.periodId, t.roomId],
			foreignColumns: [
				cleanDormRoomTargets.periodId,
				cleanDormRoomTargets.roomId,
			],
		}),
		unique("clean_dorm_inspections_owner_target_key").on(
			t.periodId,
			t.roomId,
			t.inspectorUserId,
		),
		check(
			"clean_dorm_inspections_ratings_range",
			sql`
			${t.bathroom} BETWEEN 1 AND 5 AND ${t.room} BETWEEN 1 AND 5
			AND ${t.mattress} BETWEEN 1 AND 5 AND ${t.odor} BETWEEN 1 AND 5
		`,
		),
	],
).enableRLS();
