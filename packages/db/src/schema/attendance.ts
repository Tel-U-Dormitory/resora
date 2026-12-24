import { defineRelationsPart, sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { committees } from "./committee";
import {
	eventAuditLogs,
	eventDeletionAudits,
	eventParticipants,
	events,
} from "./events";

export const attendanceSessions = pgTable(
	"attendance_sessions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		internalEventId: uuid("internal_event_id")
			.notNull()
			.unique()
			.references(() => events.id),
		status: text("status")
			.$type<"INACTIVE" | "ACTIVE" | "CLOSED">()
			.notNull()
			.default("INACTIVE"),
		centerLat: doublePrecision("center_lat").notNull(),
		centerLng: doublePrecision("center_lng").notNull(),
		geofenceRadiusM: integer("geofence_radius_m").notNull().default(20),
		lateGraceMinutes: integer("late_grace_minutes").notNull().default(15),
		qrTtlMinutes: integer("qr_ttl_minutes").notNull().default(360),
		activatedAt: timestamp("activated_at", { withTimezone: true }),
		closedAt: timestamp("closed_at", { withTimezone: true }),
	},
	(t) => [
		check(
			"attendance_sessions_coordinates",
			sql`${t.centerLat} BETWEEN -90 AND 90 AND ${t.centerLng} BETWEEN -180 AND 180`,
		),
		check(
			"attendance_sessions_policy",
			sql`${t.geofenceRadiusM} > 0 AND ${t.lateGraceMinutes} >= 0 AND ${t.qrTtlMinutes} > 0`,
		),
		check(
			"attendance_sessions_lifecycle",
			sql`(${t.status} = 'INACTIVE' AND ${t.activatedAt} IS NULL AND ${t.closedAt} IS NULL) OR (${t.status} = 'ACTIVE' AND ${t.activatedAt} IS NOT NULL AND ${t.closedAt} IS NULL) OR (${t.status} = 'CLOSED' AND ${t.closedAt} IS NOT NULL)`,
		),
	],
);
export const qrChallenges = pgTable(
	"qr_challenges",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		sessionId: uuid("session_id")
			.notNull()
			.references(() => attendanceSessions.id),
		activatedAt: timestamp("activated_at", { withTimezone: true }).notNull(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		revokedAt: timestamp("revoked_at", { withTimezone: true }),
		isCurrent: boolean("is_current").notNull().default(true),
		issuedByUserId: text("issued_by_user_id")
			.notNull()
			.references(() => user.id),
	},
	(t) => [
		uniqueIndex("qr_challenges_current_session_idx")
			.on(t.sessionId)
			.where(sql`${t.isCurrent} = true`),
		check("qr_challenges_expiry", sql`${t.expiresAt} > ${t.activatedAt}`),
	],
);
export const attendanceRecords = pgTable(
	"attendance_records",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		sessionId: uuid("session_id")
			.notNull()
			.references(() => attendanceSessions.id),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		attendanceAt: timestamp("attendance_at", { withTimezone: true }).notNull(),
		recordedAt: timestamp("recorded_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		source: text("source").$type<"QR" | "MANUAL">().notNull(),
		timingClass: text("timing_class")
			.$type<"EARLY" | "ON_TIME" | "LATE">()
			.notNull(),
		recordedByUserId: text("recorded_by_user_id")
			.notNull()
			.references(() => user.id),
		manualReason: text("manual_reason"),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
		scanLat: doublePrecision("scan_lat"),
		scanLng: doublePrecision("scan_lng"),
		gpsAccuracyM: doublePrecision("gps_accuracy_m"),
	},
	(t) => [
		unique("attendance_records_session_user_unique").on(t.sessionId, t.userId),
		index("attendance_records_user_time_idx").on(
			t.userId,
			t.attendanceAt.desc(),
		),
		check("attendance_records_source", sql`${t.source} IN ('QR', 'MANUAL')`),
		check(
			"attendance_records_timing",
			sql`${t.timingClass} IN ('EARLY', 'ON_TIME', 'LATE')`,
		),
		check(
			"attendance_records_manual_reason",
			sql`${t.source} <> 'MANUAL' OR (${t.manualReason} IS NOT NULL AND length(btrim(${t.manualReason})) > 0)`,
		),
		check(
			"attendance_records_gps_package",
			sql`(${t.source} = 'QR' AND ${t.scanLat} IS NOT NULL AND ${t.scanLng} IS NOT NULL AND ${t.gpsAccuracyM} IS NOT NULL AND ${t.scanLat} BETWEEN -90 AND 90 AND ${t.scanLng} BETWEEN -180 AND 180 AND ${t.gpsAccuracyM} > 0 AND ${t.gpsAccuracyM} < 'Infinity'::double precision) OR (${t.source} = 'MANUAL' AND ${t.scanLat} IS NULL AND ${t.scanLng} IS NULL AND ${t.gpsAccuracyM} IS NULL)`,
		),
	],
);
export type AttendanceAuditState = {
	attendanceAt: string;
	timingClass: "EARLY" | "ON_TIME" | "LATE";
};
export const attendanceAuditLogs = pgTable(
	"attendance_audit_logs",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		attendanceId: uuid("attendance_id")
			.notNull()
			.references(() => attendanceRecords.id),
		sessionId: uuid("session_id")
			.notNull()
			.references(() => attendanceSessions.id),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		actorUserId: text("actor_user_id")
			.notNull()
			.references(() => user.id),
		action: text("action")
			.$type<"MANUAL_CREATED" | "ATTENDANCE_CORRECTED">()
			.notNull(),
		beforeState: jsonb("before_state").$type<AttendanceAuditState>(),
		afterState: jsonb("after_state").$type<AttendanceAuditState>().notNull(),
		reason: text("reason").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		index("attendance_audit_logs_attendance_time_idx").on(
			t.attendanceId,
			t.createdAt,
		),
		index("attendance_audit_logs_session_time_idx").on(
			t.sessionId,
			t.createdAt,
		),
		check("attendance_audit_logs_reason", sql`length(btrim(${t.reason})) > 0`),
		check(
			"attendance_audit_logs_action_state",
			sql`(${t.action} = 'MANUAL_CREATED' AND ${t.beforeState} IS NULL) OR (${t.action} = 'ATTENDANCE_CORRECTED' AND ${t.beforeState} IS NOT NULL)`,
		),
	],
);
export type AttendanceExcuseKind =
	| "LATE_EXCUSED"
	| "ABSENT_5K"
	| "ABSENT_NON_5K";
export type AttendanceExcuseStatus = "PENDING" | "APPROVED" | "REJECTED";

export const attendanceExcuseRequests = pgTable(
	"attendance_excuse_requests",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		eventId: uuid("event_id")
			.notNull()
			.references(() => events.id),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		excuseKind: text("excuse_kind").$type<AttendanceExcuseKind>().notNull(),
		category5k: text("category_5k"),
		reason: text("reason").notNull(),
		evidenceUrl: text("evidence_url"),
		status: text("status")
			.$type<AttendanceExcuseStatus>()
			.notNull()
			.default("PENDING"),
		submittedAt: timestamp("submitted_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
		reviewedByUserId: text("reviewed_by_user_id").references(() => user.id),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
		reviewNote: text("review_note"),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date()),
	},
	(t) => [
		unique("attendance_excuse_requests_event_user_unique").on(
			t.eventId,
			t.userId,
		),
		index("attendance_excuse_requests_event_status_idx").on(
			t.eventId,
			t.status,
		),
		index("attendance_excuse_requests_user_time_idx").on(
			t.userId,
			t.submittedAt.desc(),
		),
		check(
			"attendance_excuse_requests_kind_valid",
			sql`${t.excuseKind} IN ('LATE_EXCUSED', 'ABSENT_5K', 'ABSENT_NON_5K')`,
		),
		check(
			"attendance_excuse_requests_status_valid",
			sql`${t.status} IN ('PENDING', 'APPROVED', 'REJECTED')`,
		),
		check(
			"attendance_excuse_requests_reason_nonblank",
			sql`length(btrim(${t.reason})) > 0`,
		),
		check(
			"attendance_excuse_requests_category5k_consistent",
			sql`(${t.excuseKind} = 'ABSENT_5K' AND ${t.category5k} IS NOT NULL AND length(btrim(${t.category5k})) > 0) OR (${t.excuseKind} <> 'ABSENT_5K' AND ${t.category5k} IS NULL)`,
		),
		check(
			"attendance_excuse_requests_review_consistent",
			sql`(${t.status} = 'PENDING' AND ${t.reviewedByUserId} IS NULL AND ${t.reviewedAt} IS NULL) OR (${t.status} IN ('APPROVED', 'REJECTED') AND ${t.reviewedByUserId} IS NOT NULL AND ${t.reviewedAt} IS NOT NULL)`,
		),
	],
).enableRLS();

export type AttendanceAdjustmentKind = "POINTS" | "EXCUSE";

/**
 * Append-only history of HCO edits (Pedoman §7.5). For POINTS the newest row
 * per event and member is the effective value; null points restores the rule.
 */
export const attendanceAdjustments = pgTable(
	"attendance_adjustments",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		sequence: bigint("sequence", { mode: "number" })
			.generatedAlwaysAsIdentity()
			.notNull(),
		eventId: uuid("event_id")
			.notNull()
			.references(() => events.id),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		kind: text("kind").$type<AttendanceAdjustmentKind>().notNull(),
		points: doublePrecision("points"),
		beforeState: jsonb("before_state")
			.$type<Record<string, unknown>>()
			.notNull(),
		afterState: jsonb("after_state").$type<Record<string, unknown>>().notNull(),
		reason: text("reason").notNull(),
		actorUserId: text("actor_user_id")
			.notNull()
			.references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		uniqueIndex("attendance_adjustments_event_user_sequence_idx").on(
			t.eventId,
			t.userId,
			t.sequence.desc(),
		),
		check(
			"attendance_adjustments_kind_valid",
			sql`${t.kind} IN ('POINTS', 'EXCUSE')`,
		),
		check(
			"attendance_adjustments_points_valid",
			sql`${t.points} IS NULL OR (${t.kind} = 'POINTS' AND ${t.points} BETWEEN 0 AND 100)`,
		),
		check(
			"attendance_adjustments_reason_nonblank",
			sql`length(btrim(${t.reason})) > 0`,
		),
		check(
			"attendance_adjustments_not_self",
			sql`${t.actorUserId} <> ${t.userId}`,
		),
	],
).enableRLS();

export type AttendanceExcuseMediaKind = "IMAGE" | "VIDEO";

/**
 * Evidence files (photo/video) for an excuse request, stored in the private
 * object-storage bucket. A row is created when an upload is verified and stays
 * unattached (`excuse_request_id` NULL) until the request is submitted.
 */
export const attendanceExcuseMedia = pgTable(
	"attendance_excuse_media",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		excuseRequestId: uuid("excuse_request_id").references(
			() => attendanceExcuseRequests.id,
			{ onDelete: "cascade" },
		),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => user.id),
		mediaKind: text("media_kind").$type<AttendanceExcuseMediaKind>().notNull(),
		privateObjectKey: text("private_object_key").notNull(),
		contentType: text("content_type").notNull(),
		sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
		width: integer("width"),
		height: integer("height"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		uniqueIndex("attendance_excuse_media_private_key_idx").on(
			t.privateObjectKey,
		),
		index("attendance_excuse_media_request_idx").on(t.excuseRequestId),
		index("attendance_excuse_media_uploader_idx").on(
			t.uploaderUserId,
			t.createdAt,
		),
		check(
			"attendance_excuse_media_kind_valid",
			sql`${t.mediaKind} IN ('IMAGE', 'VIDEO')`,
		),
		check("attendance_excuse_media_size_positive", sql`${t.sizeBytes} > 0`),
	],
).enableRLS();

export const attendanceExcuseUploadIntents = pgTable(
	"attendance_excuse_upload_intents",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => user.id),
		temporaryObjectKey: text("temporary_object_key").notNull(),
		contentType: text("content_type").notNull(),
		resultMediaId: uuid("result_media_id").references(
			() => attendanceExcuseMedia.id,
			{ onDelete: "set null" },
		),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		consumedAt: timestamp("consumed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.notNull()
			.defaultNow(),
	},
	(t) => [
		uniqueIndex("attendance_excuse_upload_intents_temporary_key_idx").on(
			t.temporaryObjectKey,
		),
		index("attendance_excuse_upload_intents_uploader_expiry_idx").on(
			t.uploaderUserId,
			t.expiresAt,
		),
	],
).enableRLS();

export const attendanceRelations = defineRelationsPart(
	{
		events,
		attendanceSessions,
		eventParticipants,
		qrChallenges,
		attendanceRecords,
		attendanceAuditLogs,
		attendanceExcuseRequests,
		attendanceExcuseMedia,
		attendanceExcuseUploadIntents,
		eventAuditLogs,
		eventDeletionAudits,
		user,
		committees,
	},
	(r) => ({
		events: {
			committee: r.one.committees({
				from: r.events.committeeId,
				to: r.committees.id,
			}),
			audits: r.many.eventAuditLogs({
				from: r.events.id,
				to: r.eventAuditLogs.eventId,
			}),
			session: r.one.attendanceSessions({
				from: r.events.id,
				to: r.attendanceSessions.internalEventId,
				optional: false,
			}),
			participants: r.many.eventParticipants({
				from: r.events.id,
				to: r.eventParticipants.eventId,
			}),
		},
		attendanceSessions: {
			event: r.one.events({
				from: r.attendanceSessions.internalEventId,
				to: r.events.id,
				optional: false,
			}),
			challenges: r.many.qrChallenges({
				from: r.attendanceSessions.id,
				to: r.qrChallenges.sessionId,
			}),
			records: r.many.attendanceRecords({
				from: r.attendanceSessions.id,
				to: r.attendanceRecords.sessionId,
			}),
		},
		eventParticipants: {
			event: r.one.events({
				from: r.eventParticipants.eventId,
				to: r.events.id,
				optional: false,
			}),
		},
		qrChallenges: {
			session: r.one.attendanceSessions({
				from: r.qrChallenges.sessionId,
				to: r.attendanceSessions.id,
				optional: false,
			}),
		},
		attendanceRecords: {
			audits: r.many.attendanceAuditLogs({
				from: r.attendanceRecords.id,
				to: r.attendanceAuditLogs.attendanceId,
			}),
			session: r.one.attendanceSessions({
				from: r.attendanceRecords.sessionId,
				to: r.attendanceSessions.id,
				optional: false,
			}),
			participant: r.one.user({
				from: r.attendanceRecords.userId,
				to: r.user.id,
				optional: false,
			}),
			recorder: r.one.user({
				from: r.attendanceRecords.recordedByUserId,
				to: r.user.id,
				optional: false,
			}),
		},
		attendanceAuditLogs: {
			record: r.one.attendanceRecords({
				from: r.attendanceAuditLogs.attendanceId,
				to: r.attendanceRecords.id,
				optional: false,
			}),
			session: r.one.attendanceSessions({
				from: r.attendanceAuditLogs.sessionId,
				to: r.attendanceSessions.id,
				optional: false,
			}),
			participant: r.one.user({
				from: r.attendanceAuditLogs.userId,
				to: r.user.id,
				optional: false,
			}),
			actor: r.one.user({
				from: r.attendanceAuditLogs.actorUserId,
				to: r.user.id,
				optional: false,
			}),
		},
		eventAuditLogs: {
			event: r.one.events({
				from: r.eventAuditLogs.eventId,
				to: r.events.id,
				optional: false,
			}),
			actor: r.one.user({
				from: r.eventAuditLogs.actorUserId,
				to: r.user.id,
				optional: false,
			}),
		},
		eventDeletionAudits: {
			actor: r.one.user({
				from: r.eventDeletionAudits.actorUserId,
				to: r.user.id,
				optional: false,
			}),
		},
		attendanceExcuseRequests: {
			event: r.one.events({
				from: r.attendanceExcuseRequests.eventId,
				to: r.events.id,
				optional: false,
			}),
			participant: r.one.user({
				from: r.attendanceExcuseRequests.userId,
				to: r.user.id,
				optional: false,
			}),
			reviewer: r.one.user({
				from: r.attendanceExcuseRequests.reviewedByUserId,
				to: r.user.id,
				optional: true,
			}),
		},
	}),
);
