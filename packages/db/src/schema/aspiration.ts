import { sql } from "drizzle-orm";
import {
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
import { buildings } from "./identity";

// PX-02 Aspirasi Anonim. Anonymity is structural: an aspiration row has no column,
// foreign key or audit entry that points to the submitting account (FR-ASP-003/
// 004/008/017). Category/status values are validated in aspiration.contracts.ts
// and mirrored by the CHECK constraints below.
export const aspirations = pgTable(
	"aspirations",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		// Short operator-facing reference (e.g. ASP-7KQ2MX); not shown to submitters.
		referenceCode: text("reference_code").notNull(),
		category: text("category").notNull(),
		body: text("body").notNull(),
		// NULL means the aspiration concerns the whole dormitory.
		targetBuildingId: uuid("target_building_id").references(() => buildings.id),
		status: text("status").notNull().default("MASUK"),
		rejectionReason: text("rejection_reason"),
		isSensitive: boolean("is_sensitive").notNull().default(false),
		sensitiveNote: text("sensitive_note"),
		publicationStatus: text("publication_status").notNull().default("NONE"),
		publicTitle: text("public_title"),
		publicBody: text("public_body"),
		// Maker-checker: whoever last saved the public text cannot publish it.
		publicDraftByUserId: text("public_draft_by_user_id").references(
			() => user.id,
		),
		publishedAt: timestamp("published_at", { withTimezone: true }),
		publishedByUserId: text("published_by_user_id").references(() => user.id),
		withdrawnAt: timestamp("withdrawn_at", { withTimezone: true }),
		withdrawalReason: text("withdrawal_reason"),
		version: integer("version").notNull().default(1),
		// Truncated to the minute on insert to reduce timing correlation.
		submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"aspirations_category_valid",
			sql`${t.category} IN ('SARAN', 'KRITIK', 'APRESIASI', 'KELUHAN')`,
		),
		check(
			"aspirations_status_valid",
			sql`${t.status} IN ('MASUK', 'DITINJAU', 'DITINDAKLANJUTI', 'SELESAI', 'DITOLAK')`,
		),
		check(
			"aspirations_rejection_consistent",
			sql`(${t.status} = 'DITOLAK') = (${t.rejectionReason} IS NOT NULL)`,
		),
		check(
			"aspirations_publication_status_valid",
			sql`${t.publicationStatus} IN ('NONE', 'CANDIDATE', 'PUBLISHED', 'WITHDRAWN')`,
		),
		check(
			"aspirations_public_text_consistent",
			sql`(${t.publicationStatus} = 'NONE') = (${t.publicBody} IS NULL) AND (${t.publicationStatus} = 'NONE') = (${t.publicDraftByUserId} IS NULL)`,
		),
		// Sensitive or rejected aspirations can never be live on the website (FR-ASP-009/020).
		check(
			"aspirations_published_safe",
			sql`${t.publicationStatus} <> 'PUBLISHED' OR (${t.isSensitive} = false AND ${t.status} <> 'DITOLAK' AND ${t.publishedAt} IS NOT NULL AND ${t.publishedByUserId} IS NOT NULL AND ${t.publishedByUserId} <> ${t.publicDraftByUserId})`,
		),
		check(
			"aspirations_withdrawal_consistent",
			sql`${t.publicationStatus} <> 'WITHDRAWN' OR (${t.withdrawnAt} IS NOT NULL AND ${t.withdrawalReason} IS NOT NULL)`,
		),
		check("aspirations_body_nonblank", sql`length(btrim(${t.body})) > 0`),
		check("aspirations_version_valid", sql`${t.version} > 0`),
		uniqueIndex("aspirations_reference_code_idx").on(t.referenceCode),
		index("aspirations_status_submitted_idx").on(t.status, t.submittedAt),
		index("aspirations_category_submitted_idx").on(t.category, t.submittedAt),
		index("aspirations_public_idx")
			.on(t.publishedAt)
			.where(sql`${t.publicationStatus} = 'PUBLISHED'`),
	],
).enableRLS();

// Internal follow-up notes (FR-ASP-011). Authors are operators, never submitters.
export const aspirationNotes = pgTable(
	"aspiration_notes",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		aspirationId: uuid("aspiration_id")
			.notNull()
			.references(() => aspirations.id),
		authorUserId: text("author_user_id")
			.notNull()
			.references(() => user.id),
		body: text("body").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check("aspiration_notes_body_nonblank", sql`length(btrim(${t.body})) > 0`),
		index("aspiration_notes_aspiration_time_idx").on(
			t.aspirationId,
			t.createdAt,
		),
	],
).enableRLS();

// Moderation/follow-up history (FR-ASP-017). The SUBMITTED entry has no actor.
export const aspirationAudits = pgTable(
	"aspiration_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		aspirationId: uuid("aspiration_id")
			.notNull()
			.references(() => aspirations.id),
		actorUserId: text("actor_user_id").references(() => user.id),
		action: text("action").notNull(),
		beforeState: jsonb("before_state").$type<Record<string, unknown> | null>(),
		afterState: jsonb("after_state").$type<Record<string, unknown> | null>(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"aspiration_audits_action_valid",
			sql`${t.action} IN ('SUBMITTED', 'STATUS_CHANGED', 'SENSITIVITY_CHANGED', 'NOTE_ADDED', 'PUBLIC_DRAFT_SAVED', 'PUBLIC_DRAFT_DISCARDED', 'PUBLISHED', 'WITHDRAWN')`,
		),
		check(
			"aspiration_audits_actor_consistent",
			sql`(${t.action} = 'SUBMITTED') = (${t.actorUserId} IS NULL)`,
		),
		check(
			"aspiration_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("aspiration_audits_aspiration_time_idx").on(
			t.aspirationId,
			t.createdAt,
		),
	],
).enableRLS();

// Anti-spam counters (FR-ASP-019). The subject key is an HMAC of the account ID
// with a server secret; there is deliberately no reference to any aspiration.
export const aspirationSubmissionCounters = pgTable(
	"aspiration_submission_counters",
	{
		subjectKey: text("subject_key").notNull(),
		windowDate: date("window_date").notNull(),
		submissionCount: integer("submission_count").notNull(),
		lastSubmittedAt: timestamp("last_submitted_at", {
			withTimezone: true,
		}).notNull(),
	},
	(t) => [
		primaryKey({ columns: [t.subjectKey, t.windowDate] }),
		check(
			"aspiration_submission_counters_count_valid",
			sql`${t.submissionCount} > 0`,
		),
		check(
			"aspiration_submission_counters_key_valid",
			sql`${t.subjectKey} ~ '^[0-9a-f]{64}$'`,
		),
	],
).enableRLS();
