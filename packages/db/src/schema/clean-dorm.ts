import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	foreignKey,
	index,
	integer,
	pgTable,
	primaryKey,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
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
		isActive: boolean("is_active").default(true).notNull(),
		inactiveReason: text("inactive_reason"),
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
		createdByUserId: text("created_by_user_id").references(() => user.id),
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
		// Satu kamar satu laporan; SR segedung boleh meneruskan draf rekannya.
		updatedByUserId: text("updated_by_user_id").references(() => user.id),
		bathroom: integer("bathroom"),
		bathroomDescription: text("bathroom_description"),
		room: integer("room"),
		roomDescription: text("room_description"),
		odor: integer("odor"),
		odorDescription: text("odor_description"),
		hasResidentConflict: boolean("has_resident_conflict"),
		conflictDescription: text("conflict_description"),
		notes: text("notes"),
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
			AND ${t.odor} BETWEEN 1 AND 5
		`,
		),
		check(
			"clean_dorm_inspections_finalized_complete",
			sql`
			${t.finalizedAt} IS NULL OR (
				${t.bathroom} IS NOT NULL
				AND ${t.room} IS NOT NULL
				AND ${t.odor} IS NOT NULL
				AND ${t.hasResidentConflict} IS NOT NULL
				AND (${t.hasResidentConflict} = false OR coalesce(length(btrim(${t.conflictDescription})), 0) > 0)
			)
		`,
		),
	],
).enableRLS();

export const cleanDormMedia = pgTable(
	"clean_dorm_media",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => srProfiles.userId),
		inspectionId: uuid("inspection_id").references(
			() => cleanDormInspections.id,
		),
		section: text("section"),
		position: integer("position"),
		mediaKind: text("media_kind").notNull(),
		privateObjectKey: text("private_object_key").notNull(),
		contentType: text("content_type").notNull(),
		sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
		width: integer("width"),
		height: integer("height"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("clean_dorm_media_private_key_idx").on(t.privateObjectKey),
		uniqueIndex("clean_dorm_media_slot_idx").on(
			t.inspectionId,
			t.section,
			t.position,
		),
		index("clean_dorm_media_uploader_idx").on(t.uploaderUserId, t.createdAt),
		check(
			"clean_dorm_media_kind_valid",
			sql`${t.mediaKind} IN ('IMAGE', 'VIDEO')`,
		),
		check(
			"clean_dorm_media_section_valid",
			sql`${t.section} IS NULL OR ${t.section} IN ('BATHROOM', 'BEDROOM', 'ODOR')`,
		),
		check(
			"clean_dorm_media_attachment_consistent",
			sql`(${t.inspectionId} IS NULL) = (${t.section} IS NULL) AND (${t.inspectionId} IS NULL) = (${t.position} IS NULL) AND (${t.position} IS NULL OR ${t.position} BETWEEN 0 AND 1)`,
		),
		check(
			"clean_dorm_media_size_valid",
			sql`${t.sizeBytes} > 0 AND ${t.sizeBytes} <= 10485760`,
		),
		check(
			"clean_dorm_media_dimensions_valid",
			sql`(${t.width} IS NULL AND ${t.height} IS NULL) OR (${t.width} > 0 AND ${t.height} > 0)`,
		),
	],
).enableRLS();

export const cleanDormUploadIntents = pgTable(
	"clean_dorm_upload_intents",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => srProfiles.userId),
		temporaryObjectKey: text("temporary_object_key").notNull(),
		contentType: text("content_type").notNull(),
		resultMediaId: uuid("result_media_id").references(() => cleanDormMedia.id),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		consumedAt: timestamp("consumed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("clean_dorm_upload_intents_temporary_key_idx").on(
			t.temporaryObjectKey,
		),
		index("clean_dorm_upload_intents_uploader_expiry_idx").on(
			t.uploaderUserId,
			t.expiresAt,
		),
		check(
			"clean_dorm_upload_intents_consumption_consistent",
			sql`(${t.consumedAt} IS NULL AND ${t.resultMediaId} IS NULL) OR (${t.consumedAt} IS NOT NULL AND ${t.resultMediaId} IS NOT NULL)`,
		),
	],
).enableRLS();
