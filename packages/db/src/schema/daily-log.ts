import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	date,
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
import { user } from "./auth";
import { events } from "./events";
import { buildings } from "./identity";

// PX-03 Berita Acara Harian SR (FR-LOG-001..018, 023, 024). Internal activity
// reports; nothing here is served publicly. Code lists are validated in
// daily-log.contracts.ts and mirrored by the CHECK constraints below.
export const dailyLogs = pgTable(
	"daily_logs",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		authorUserId: text("author_user_id")
			.notNull()
			.references(() => user.id),
		// Assignment snapshot at creation, so history and scope survive later
		// reassignment or deactivation of the author (FR-LOG-023).
		authorDepartmentCode: text("author_department_code").notNull(),
		authorBuildingId: uuid("author_building_id")
			.notNull()
			.references(() => buildings.id),
		contextType: text("context_type").notNull(),
		contextBuildingId: uuid("context_building_id").references(
			() => buildings.id,
		),
		contextDepartmentCode: text("context_department_code"),
		contextEventId: uuid("context_event_id").references(() => events.id),
		// Title snapshot keeps the feed readable without reading the events module.
		contextEventTitle: text("context_event_title"),
		activityDate: date("activity_date").notNull(),
		activityType: text("activity_type").notNull(),
		location: text("location").notNull(),
		summary: text("summary").notNull(),
		body: text("body").notNull(),
		// Restricted reports are only visible to the author and supervisors.
		isRestricted: boolean("is_restricted").notNull().default(false),
		status: text("status").notNull().default("DRAFT"),
		reviewStatus: text("review_status"),
		reviewedByUserId: text("reviewed_by_user_id").references(() => user.id),
		reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
		publicationCandidate: boolean("publication_candidate")
			.notNull()
			.default(false),
		version: integer("version").notNull().default(1),
		submittedAt: timestamp("submitted_at", { withTimezone: true }),
		correctedAt: timestamp("corrected_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"daily_logs_context_valid",
			sql`(${t.contextType} = 'GEDUNG' AND ${t.contextBuildingId} IS NOT NULL AND ${t.contextDepartmentCode} IS NULL AND ${t.contextEventId} IS NULL AND ${t.contextEventTitle} IS NULL) OR (${t.contextType} = 'DEPARTEMEN' AND ${t.contextBuildingId} IS NULL AND ${t.contextDepartmentCode} IS NOT NULL AND ${t.contextEventId} IS NULL AND ${t.contextEventTitle} IS NULL) OR (${t.contextType} = 'KEGIATAN' AND ${t.contextBuildingId} IS NULL AND ${t.contextDepartmentCode} IS NULL AND ${t.contextEventId} IS NOT NULL AND ${t.contextEventTitle} IS NOT NULL)`,
		),
		check(
			"daily_logs_activity_type_valid",
			sql`${t.activityType} IN ('PENDAMPINGAN', 'KEGIATAN_GEDUNG', 'KOORDINASI', 'KEJADIAN', 'LAINNYA')`,
		),
		check(
			"daily_logs_status_valid",
			sql`${t.status} IN ('DRAFT', 'SUBMITTED')`,
		),
		check(
			"daily_logs_review_status_valid",
			sql`${t.reviewStatus} IS NULL OR ${t.reviewStatus} IN ('MENUNGGU', 'DITINJAU', 'PERLU_TINDAK_LANJUT', 'SELESAI')`,
		),
		// Drafts are never reviewed; a submitted report always carries a review state.
		check(
			"daily_logs_lifecycle_consistent",
			sql`(${t.status} = 'DRAFT' AND ${t.reviewStatus} IS NULL AND ${t.submittedAt} IS NULL AND ${t.correctedAt} IS NULL AND ${t.reviewedByUserId} IS NULL AND ${t.publicationCandidate} = false) OR (${t.status} = 'SUBMITTED' AND ${t.reviewStatus} IS NOT NULL AND ${t.submittedAt} IS NOT NULL)`,
		),
		check(
			"daily_logs_review_actor_consistent",
			sql`(${t.reviewedByUserId} IS NULL) = (${t.reviewedAt} IS NULL) AND (${t.reviewStatus} IS DISTINCT FROM 'MENUNGGU' OR ${t.reviewedByUserId} IS NULL) AND (${t.reviewedByUserId} IS NULL OR ${t.reviewedByUserId} <> ${t.authorUserId})`,
		),
		// FR-LOG-004/018: restricted content can never be a publication candidate.
		check(
			"daily_logs_candidate_safe",
			sql`${t.publicationCandidate} = false OR ${t.isRestricted} = false`,
		),
		check(
			"daily_logs_text_nonblank",
			sql`length(btrim(${t.summary})) > 0 AND length(btrim(${t.location})) > 0`,
		),
		check("daily_logs_version_valid", sql`${t.version} > 0`),
		index("daily_logs_author_created_idx").on(t.authorUserId, t.createdAt),
		index("daily_logs_feed_idx")
			.on(t.submittedAt)
			.where(sql`${t.status} = 'SUBMITTED'`),
		index("daily_logs_building_date_idx").on(
			t.contextBuildingId,
			t.activityDate,
		),
		index("daily_logs_department_date_idx").on(
			t.contextDepartmentCode,
			t.activityDate,
		),
		index("daily_logs_event_idx").on(t.contextEventId),
		index("daily_logs_review_idx").on(t.reviewStatus, t.submittedAt),
	],
).enableRLS();

// Private photo attachments (FR-LOG-006). Objects stay in the private R2 bucket
// and are only served through short-lived signed URLs after a visibility check.
// A row is unattached (log_id NULL) between upload and save.
export const dailyLogMedia = pgTable(
	"daily_log_media",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => user.id),
		logId: uuid("log_id").references(() => dailyLogs.id),
		position: integer("position"),
		privateObjectKey: text("private_object_key").notNull(),
		contentType: text("content_type").notNull(),
		sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
		width: integer("width").notNull(),
		height: integer("height").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("daily_log_media_private_key_idx").on(t.privateObjectKey),
		uniqueIndex("daily_log_media_position_idx").on(t.logId, t.position),
		check(
			"daily_log_media_attachment_consistent",
			sql`(${t.logId} IS NULL) = (${t.position} IS NULL) AND (${t.position} IS NULL OR ${t.position} BETWEEN 0 AND 3)`,
		),
		check(
			"daily_log_media_dimensions_valid",
			sql`${t.sizeBytes} > 0 AND ${t.width} > 0 AND ${t.height} > 0`,
		),
		index("daily_log_media_uploader_idx").on(t.uploaderUserId, t.createdAt),
	],
).enableRLS();

export const dailyLogUploadIntents = pgTable(
	"daily_log_upload_intents",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => user.id),
		temporaryObjectKey: text("temporary_object_key").notNull(),
		contentType: text("content_type").notNull(),
		resultMediaId: uuid("result_media_id").references(() => dailyLogMedia.id),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		consumedAt: timestamp("consumed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("daily_log_upload_intents_temporary_key_idx").on(
			t.temporaryObjectKey,
		),
		check(
			"daily_log_upload_intents_consumption_consistent",
			sql`(${t.consumedAt} IS NULL AND ${t.resultMediaId} IS NULL) OR (${t.consumedAt} IS NOT NULL AND ${t.resultMediaId} IS NOT NULL)`,
		),
	],
).enableRLS();

// Follow-up notes by supervisors (FR-LOG-017).
export const dailyLogNotes = pgTable(
	"daily_log_notes",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		logId: uuid("log_id")
			.notNull()
			.references(() => dailyLogs.id),
		authorUserId: text("author_user_id")
			.notNull()
			.references(() => user.id),
		body: text("body").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check("daily_log_notes_body_nonblank", sql`length(btrim(${t.body})) > 0`),
		index("daily_log_notes_log_time_idx").on(t.logId, t.createdAt),
	],
).enableRLS();

// Append-only history from submission onwards (FR-LOG-014/016/018). Drafts are
// private working copies and are not audited.
export const dailyLogAudits = pgTable(
	"daily_log_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		logId: uuid("log_id")
			.notNull()
			.references(() => dailyLogs.id),
		actorUserId: text("actor_user_id")
			.notNull()
			.references(() => user.id),
		action: text("action").notNull(),
		beforeState: jsonb("before_state").$type<Record<string, unknown> | null>(),
		afterState: jsonb("after_state").$type<Record<string, unknown> | null>(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"daily_log_audits_action_valid",
			sql`${t.action} IN ('SUBMITTED', 'CORRECTED', 'REVIEW_CHANGED', 'NOTE_ADDED', 'CANDIDATE_CHANGED')`,
		),
		check(
			"daily_log_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("daily_log_audits_log_time_idx").on(t.logId, t.createdAt),
	],
).enableRLS();

// inDorm: linimasa momen SR dan DT. Terpisah dari berita acara lama di atas,
// yang tetap tersimpan sebagai arsip.
export const dailyLogPosts = pgTable(
	"daily_log_posts",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		authorUserId: text("author_user_id")
			.notNull()
			.references(() => user.id),
		body: text("body").notNull().default(""),
		topic: text("topic").notNull(),
		buildingId: uuid("building_id").references(() => buildings.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		editedAt: timestamp("edited_at", { withTimezone: true }),
	},
	(t) => [
		check(
			"daily_log_posts_topic_valid",
			sql`${t.topic} IN ('SERU', 'TUGAS', 'KEGIATAN', 'BEBAS')`,
		),
		check("daily_log_posts_body_length", sql`length(${t.body}) <= 1000`),
		index("daily_log_posts_created_idx").on(t.createdAt.desc()),
		index("daily_log_posts_author_idx").on(t.authorUserId),
	],
).enableRLS();

export const dailyLogPostPhotos = pgTable(
	"daily_log_post_photos",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		postId: uuid("post_id")
			.notNull()
			.references(() => dailyLogPosts.id, { onDelete: "cascade" }),
		position: integer("position").notNull(),
		privateObjectKey: text("private_object_key").notNull(),
		width: integer("width").notNull(),
		height: integer("height").notNull(),
	},
	(t) => [
		uniqueIndex("daily_log_post_photos_key_idx").on(t.privateObjectKey),
		index("daily_log_post_photos_post_idx").on(t.postId, t.position),
		check(
			"daily_log_post_photos_position_valid",
			sql`${t.position} BETWEEN 0 AND 3`,
		),
		check(
			"daily_log_post_photos_dimensions_valid",
			sql`${t.width} > 0 AND ${t.height} > 0`,
		),
	],
).enableRLS();

export const dailyLogPostLikes = pgTable(
	"daily_log_post_likes",
	{
		postId: uuid("post_id")
			.notNull()
			.references(() => dailyLogPosts.id, { onDelete: "cascade" }),
		userId: text("user_id")
			.notNull()
			.references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.postId, t.userId] }),
		index("daily_log_post_likes_user_idx").on(t.userId),
	],
).enableRLS();

export const dailyLogPostComments = pgTable(
	"daily_log_post_comments",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		postId: uuid("post_id")
			.notNull()
			.references(() => dailyLogPosts.id, { onDelete: "cascade" }),
		authorUserId: text("author_user_id")
			.notNull()
			.references(() => user.id),
		body: text("body").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"daily_log_post_comments_body_valid",
			sql`length(btrim(${t.body})) BETWEEN 1 AND 300`,
		),
		index("daily_log_post_comments_post_idx").on(t.postId, t.createdAt),
		index("daily_log_post_comments_author_idx").on(t.authorUserId),
	],
).enableRLS();
