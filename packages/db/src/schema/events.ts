// Events owns these tables (ADR 0006). Attendance sessions reference events.id.
import { sql } from "drizzle-orm";
import {
	boolean,
	check,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import type { officialDepartments } from "../organization";
import type { attendanceSessions } from "./attendance";
import { user } from "./auth";
import { committees } from "./committee";

export type EventActivityClassification =
	| "REGULAR_EVENT"
	| "RAPAT_ALL_PANITIA"
	| "RAPAT_DEPARTEMEN"
	| "SIDAK";

/** Pedoman §10.3.6. NONE = a meeting or briefing, never scored as an event. */
export type EventEvaluationCategory = "ANNUAL" | "MONTHLY" | "WEEKLY" | "NONE";

/** Kelompok skor Dorm Team. */
export type DtAsas = "ADAPTIF" | "SOSIAL" | "AKADEMIK" | "SPIRITUAL";

export type RosterCriteria = {
	allSr: boolean;
	allDt?: boolean;
	departments: (typeof officialDepartments)[number]["code"][];
	inti: boolean;
	kadep: boolean;
	individuals: string[];
	include: string[];
	exclude: string[];
};
export type EventVisibility = "VISIBLE" | "HIDDEN" | "ARCHIVED";
export type AttendanceScoringMode = "INCLUDED" | "EXCLUDED";
export const events = pgTable(
	"events",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		title: text("title").notNull(),
		description: text("description").notNull().default(""),
		createdByUserId: text("created_by_user_id")
			.notNull()
			.references(() => user.id),
		status: text("status")
			.$type<"DRAFT" | "PUBLISHED" | "CLOSED">()
			.notNull()
			.default("DRAFT"),
		visibility: text("visibility")
			.$type<EventVisibility>()
			.notNull()
			.default("VISIBLE"),
		attendanceScoringMode: text(
			"attendance_scoring_mode",
		).$type<AttendanceScoringMode>(),
		activityClassification: text("activity_classification")
			.$type<EventActivityClassification>()
			.notNull()
			.default("REGULAR_EVENT"),
		startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
		endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
		rosterCriteria: jsonb("roster_criteria").$type<RosterCriteria>().notNull(),
		organizationContext: text("organization_context")
			.$type<"SR" | "COMMITTEE">()
			.notNull()
			.default("SR"),
		committeeId: uuid("committee_id").references(() => committees.id),
		snapshotCommitteeName: text("snapshot_committee_name"),
		/** Null = not chosen yet; Evaluation then falls back to title keywords. */
		evaluationCategory: text(
			"evaluation_category",
		).$type<EventEvaluationCategory>(),
		/** The one event that decides a committee's position bonus (Pedoman §8.2). */
		isCommitteeMainEvent: boolean("is_committee_main_event")
			.notNull()
			.default(false),
		/** Diisi berdua; kosong berarti kegiatan ini tidak dihitung di skor Dorm Team. */
		dtAsas: text("dt_asas").$type<DtAsas>(),
		dtPoints: integer("dt_points"),
		publishedAt: timestamp("published_at", { withTimezone: true }),
		closedAt: timestamp("closed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
	},
	(t) => [
		check(
			"events_organization_context",
			sql`(${t.organizationContext} = 'SR' AND ${t.committeeId} IS NULL AND ${t.snapshotCommitteeName} IS NULL) OR (${t.organizationContext} = 'COMMITTEE' AND ${t.committeeId} IS NOT NULL)`,
		),
		check(
			"events_committee_snapshot",
			sql`(${t.snapshotCommitteeName} IS NULL OR length(btrim(${t.snapshotCommitteeName})) > 0) AND (${t.organizationContext} <> 'COMMITTEE' OR ${t.status} = 'DRAFT' OR ${t.snapshotCommitteeName} IS NOT NULL)`,
		),
		index("events_committee_idx").on(t.committeeId),
		check(
			"events_evaluation_category",
			sql`${t.evaluationCategory} IN ('ANNUAL', 'MONTHLY', 'WEEKLY', 'NONE')`,
		),
		check(
			"events_committee_main_event",
			sql`NOT ${t.isCommitteeMainEvent} OR ${t.committeeId} IS NOT NULL`,
		),
		uniqueIndex("events_committee_main_event_idx")
			.on(t.committeeId)
			.where(sql`${t.isCommitteeMainEvent}`),
		check(
			"events_dt_score",
			sql`(${t.dtAsas} IS NULL AND ${t.dtPoints} IS NULL) OR (${t.dtAsas} IS NOT NULL AND ${t.dtPoints} IS NOT NULL AND ${t.dtAsas} IN ('ADAPTIF', 'SOSIAL', 'AKADEMIK', 'SPIRITUAL') AND ${t.dtPoints} BETWEEN 1 AND 100)`,
		),
		check("events_title_nonblank", sql`length(btrim(${t.title})) > 0`),
		check(
			"events_attendance_scoring_mode",
			sql`${t.attendanceScoringMode} IN ('INCLUDED', 'EXCLUDED')`,
		),
		check(
			"events_activity_classification",
			sql`${t.activityClassification} IN ('REGULAR_EVENT', 'RAPAT_ALL_PANITIA', 'RAPAT_DEPARTEMEN', 'SIDAK')`,
		),
		check(
			"events_visibility",
			sql`${t.visibility} IN ('VISIBLE', 'HIDDEN', 'ARCHIVED')`,
		),
		check(
			"events_visibility_lifecycle",
			sql`(${t.status} <> 'DRAFT' OR ${t.visibility} = 'VISIBLE') AND (${t.visibility} <> 'ARCHIVED' OR ${t.status} = 'CLOSED')`,
		),
		check("events_schedule_order", sql`${t.endsAt} > ${t.startsAt}`),
		check(
			"events_lifecycle",
			sql`(${t.status} = 'DRAFT' AND ${t.publishedAt} IS NULL AND ${t.closedAt} IS NULL) OR (${t.status} = 'PUBLISHED' AND ${t.publishedAt} IS NOT NULL AND ${t.closedAt} IS NULL) OR (${t.status} = 'CLOSED' AND ${t.publishedAt} IS NOT NULL AND ${t.closedAt} IS NOT NULL)`,
		),
		index("events_status_start_idx").on(t.status, t.startsAt),
	],
);
export const eventParticipants = pgTable(
	"event_participants",
	{
		eventId: uuid("event_id")
			.notNull()
			.references(() => events.id),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		nim: text("snapshot_nim").notNull(),
		name: text("snapshot_name").notNull(),
		departmentCode: text("snapshot_department").notNull(),
		positionCode: text("snapshot_position").notNull(),
		buildingCode: text("snapshot_building_code").notNull(),
		buildingName: text("snapshot_building_name").notNull(),
		committeeDivision: text("snapshot_committee_division"),
		committeePosition: text("snapshot_committee_position"),
		invitedAt: timestamp("invited_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.eventId, t.userId] }),
		check(
			"event_participants_committee_snapshot",
			sql`(${t.committeeDivision} IS NULL AND ${t.committeePosition} IS NULL) OR (${t.committeeDivision} IS NOT NULL AND length(btrim(${t.committeeDivision})) > 0 AND ${t.committeePosition} IS NOT NULL AND ${t.committeePosition} ~ '^[A-Z0-9_]{2,32}$')`,
		),
		index("event_participants_user_event_idx").on(t.userId, t.eventId),
	],
);
export type EventEditAuditState = {
	title: string;
	description: string;
	startsAt: string;
	endsAt: string;
	rosterCriteria?: RosterCriteria;
	evaluationCategory?: EventEvaluationCategory | null;
	session?: Pick<
		typeof attendanceSessions.$inferSelect,
		| "centerLat"
		| "centerLng"
		| "geofenceRadiusM"
		| "lateGraceMinutes"
		| "qrTtlMinutes"
	>;
	participants?: {
		count: number;
		addedUserIds?: string[];
		removedUserIds?: string[];
	};
};
export const eventAuditLogs = pgTable(
	"event_audit_logs",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		eventId: uuid("event_id")
			.notNull()
			.references(() => events.id),
		actorUserId: text("actor_user_id")
			.notNull()
			.references(() => user.id),
		action: text("action")
			.$type<
				| "PUBLISHED_CONFIGURATION_EDITED"
				| "PUBLISHED_DETAILS_EDITED"
				| "CLOSED_METADATA_EDITED"
				| "EVENT_HIDDEN"
				| "EVENT_UNHIDDEN"
				| "EVENT_ARCHIVED"
				| "EVENT_RESTORED"
				| "ATTENDANCE_SCORING_MODE_CHANGED"
				| "DT_SCORE_CHANGED"
			>()
			.notNull(),
		reason: text("reason").notNull(),
		beforeState: jsonb("before_state")
			.$type<
				| EventEditAuditState
				| { visibility: EventVisibility }
				| { attendanceScoringMode: AttendanceScoringMode | null }
				| { dtAsas: DtAsas | null; dtPoints: number | null }
			>()
			.notNull(),
		afterState: jsonb("after_state")
			.$type<
				| EventEditAuditState
				| { visibility: EventVisibility }
				| { attendanceScoringMode: AttendanceScoringMode | null }
				| { dtAsas: DtAsas | null; dtPoints: number | null }
			>()
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		index("event_audit_logs_event_time_idx").on(t.eventId, t.createdAt),
		check("event_audit_logs_reason", sql`length(btrim(${t.reason})) > 0`),
		check(
			"event_audit_logs_action",
			sql`${t.action} IN ('PUBLISHED_CONFIGURATION_EDITED', 'PUBLISHED_DETAILS_EDITED', 'CLOSED_METADATA_EDITED', 'EVENT_HIDDEN', 'EVENT_UNHIDDEN', 'EVENT_ARCHIVED', 'EVENT_RESTORED', 'ATTENDANCE_SCORING_MODE_CHANGED', 'DT_SCORE_CHANGED')`,
		),
		check(
			"event_audit_logs_states",
			sql`jsonb_typeof(${t.beforeState}) = 'object' AND jsonb_typeof(${t.afterState}) = 'object'`,
		),
	],
);
// No event FK: the immutable tombstone must outlive the deleted DRAFT.
// All nondeleted event audits keep their original FK in event_audit_logs.
export const eventDeletionAudits = pgTable(
	"event_deletion_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		eventId: uuid("event_id").notNull().unique(),
		actorUserId: text("actor_user_id")
			.notNull()
			.references(() => user.id),
		action: text("action").$type<"EVENT_DRAFT_DELETED">().notNull(),
		reason: text("reason").notNull(),
		eventSnapshot: jsonb("event_snapshot")
			.$type<{
				title: string;
				status: "DRAFT";
				startsAt: string;
				endsAt: string;
			}>()
			.notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"event_deletion_audits_action",
			sql`${t.action} = 'EVENT_DRAFT_DELETED'`,
		),
		check("event_deletion_audits_reason", sql`length(btrim(${t.reason})) > 0`),
		check(
			"event_deletion_audits_snapshot",
			sql`jsonb_typeof(${t.eventSnapshot}) = 'object'`,
		),
	],
);
