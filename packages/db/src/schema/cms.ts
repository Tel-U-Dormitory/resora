import { sql } from "drizzle-orm";
import {
	bigint,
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
import { user } from "./auth";

// Section/category values are validated by the CMS contracts, not a DB enum, so the
// approved FR category list can follow landing-page changes without a schema rewrite.
export const cmsContents = pgTable(
	"cms_contents",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		section: text("section").notNull(),
		category: text("category"),
		slug: text("slug").notNull(),
		title: text("title").notNull(),
		summary: text("summary"),
		body: text("body").notNull(),
		status: text("status").notNull().default("DRAFT"),
		version: integer("version").notNull().default(1),
		createdByUserId: text("created_by_user_id")
			.notNull()
			.references(() => user.id),
		updatedByUserId: text("updated_by_user_id")
			.notNull()
			.references(() => user.id),
		publishedByUserId: text("published_by_user_id").references(() => user.id),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
		publishedAt: timestamp("published_at", { withTimezone: true }),
		unpublishedAt: timestamp("unpublished_at", { withTimezone: true }),
	},
	(t) => [
		check(
			"cms_contents_status_valid",
			sql`${t.status} IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')`,
		),
		check(
			"cms_contents_section_category_consistent",
			sql`(${t.section} = 'PRESTASI' AND ${t.category} IS NULL) OR (${t.section} = 'ARTIKEL' AND ${t.category} IS NOT NULL)`,
		),
		check(
			"cms_contents_slug_valid",
			sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`,
		),
		check(
			"cms_contents_required_text_nonblank",
			sql`length(btrim(${t.title})) > 0 AND length(btrim(${t.body})) > 0`,
		),
		check("cms_contents_version_valid", sql`${t.version} > 0`),
		check(
			"cms_contents_publication_consistent",
			sql`(${t.status} = 'DRAFT' AND ${t.publishedAt} IS NULL AND ${t.firstPublishedAt} IS NULL) OR (${t.status} = 'PUBLISHED' AND ${t.publishedAt} IS NOT NULL AND ${t.publishedByUserId} IS NOT NULL AND ${t.firstPublishedAt} IS NOT NULL) OR (${t.status} = 'UNPUBLISHED' AND ${t.firstPublishedAt} IS NOT NULL AND ${t.unpublishedAt} IS NOT NULL)`,
		),
		uniqueIndex("cms_contents_slug_idx").on(t.slug),
		index("cms_contents_status_updated_idx").on(t.status, t.updatedAt),
		index("cms_contents_public_idx")
			.on(t.section, t.category, t.publishedAt)
			.where(sql`${t.status} = 'PUBLISHED'`),
	],
).enableRLS();

// Private, verified originals. Bytes live in R2; only object keys/metadata are stored.
export const cmsMedia = pgTable(
	"cms_media",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => user.id),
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
		uniqueIndex("cms_media_private_key_idx").on(t.privateObjectKey),
		check(
			"cms_media_dimensions_valid",
			sql`${t.sizeBytes} > 0 AND ${t.width} > 0 AND ${t.height} > 0`,
		),
	],
).enableRLS();

export const cmsUploadIntents = pgTable(
	"cms_upload_intents",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		uploaderUserId: text("uploader_user_id")
			.notNull()
			.references(() => user.id),
		temporaryObjectKey: text("temporary_object_key").notNull(),
		contentType: text("content_type").notNull(),
		resultMediaId: uuid("result_media_id").references(() => cmsMedia.id),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		consumedAt: timestamp("consumed_at", { withTimezone: true }),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("cms_upload_intents_temporary_key_idx").on(
			t.temporaryObjectKey,
		),
		index("cms_upload_intents_uploader_expiry_idx").on(
			t.uploaderUserId,
			t.expiresAt,
		),
		check(
			"cms_upload_intents_consumption_consistent",
			sql`(${t.consumedAt} IS NULL AND ${t.resultMediaId} IS NULL) OR (${t.consumedAt} IS NOT NULL AND ${t.resultMediaId} IS NOT NULL)`,
		),
	],
).enableRLS();

// Ordered images of a content item; position 0 is the cover.
export const cmsContentMedia = pgTable(
	"cms_content_media",
	{
		contentId: uuid("content_id")
			.notNull()
			.references(() => cmsContents.id),
		mediaId: uuid("media_id")
			.notNull()
			.references(() => cmsMedia.id),
		position: integer("position").notNull(),
		altText: text("alt_text").notNull().default(""),
	},
	(t) => [
		primaryKey({ columns: [t.contentId, t.mediaId] }),
		uniqueIndex("cms_content_media_position_idx").on(t.contentId, t.position),
		index("cms_content_media_media_idx").on(t.mediaId),
		check("cms_content_media_position_valid", sql`${t.position} >= 0`),
	],
).enableRLS();

// A public copy of one verified original. Retired renditions are never served; a
// retired row whose deletedAt is NULL is a pending (retryable) withdrawal.
export const cmsPublicRenditions = pgTable(
	"cms_public_renditions",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		mediaId: uuid("media_id")
			.notNull()
			.references(() => cmsMedia.id),
		publicObjectKey: text("public_object_key").notNull(),
		contentType: text("content_type").notNull(),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
		retiredAt: timestamp("retired_at", { withTimezone: true }),
		deletedAt: timestamp("deleted_at", { withTimezone: true }),
		lastError: text("last_error"),
	},
	(t) => [
		uniqueIndex("cms_public_renditions_key_idx").on(t.publicObjectKey),
		uniqueIndex("cms_public_renditions_active_media_idx")
			.on(t.mediaId)
			.where(sql`${t.retiredAt} IS NULL`),
		index("cms_public_renditions_pending_idx")
			.on(t.retiredAt)
			.where(sql`${t.retiredAt} IS NOT NULL AND ${t.deletedAt} IS NULL`),
		check(
			"cms_public_renditions_lifecycle_valid",
			sql`${t.deletedAt} IS NULL OR ${t.retiredAt} IS NOT NULL`,
		),
	],
).enableRLS();

export const cmsAudits = pgTable(
	"cms_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		contentId: uuid("content_id")
			.notNull()
			.references(() => cmsContents.id),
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
			"cms_audits_action_valid",
			sql`${t.action} IN ('CREATED', 'UPDATED', 'PUBLISHED', 'UNPUBLISHED')`,
		),
		check(
			"cms_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("cms_audits_content_time_idx").on(t.contentId, t.createdAt),
	],
).enableRLS();
