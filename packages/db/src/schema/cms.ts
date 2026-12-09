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
import { buildings } from "./identity";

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
		startsAt: timestamp("starts_at", { withTimezone: true }),
	},
	(t) => [
		check(
			"cms_contents_status_valid",
			sql`${t.status} IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')`,
		),
		check(
			"cms_contents_section_category_consistent",
			sql`(${t.section} = 'PRESTASI' AND ${t.category} IS NULL AND ${t.startsAt} IS NULL) OR (${t.section} = 'ARTIKEL' AND ${t.category} IS NOT NULL AND ${t.startsAt} IS NULL) OR (${t.section} = 'EVENT' AND ${t.category} IS NULL AND ${t.startsAt} IS NOT NULL)`,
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
		mediaKind: text("media_kind").notNull().default("IMAGE"),
		sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
		width: integer("width").notNull(),
		height: integer("height").notNull(),
		durationSeconds: integer("duration_seconds"),
		createdAt: timestamp("created_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		uniqueIndex("cms_media_private_key_idx").on(t.privateObjectKey),
		check("cms_media_kind_valid", sql`${t.mediaKind} IN ('IMAGE', 'VIDEO')`),
		check(
			"cms_media_duration_valid",
			sql`${t.durationSeconds} IS NULL OR ${t.durationSeconds} > 0`,
		),
		check(
			"cms_media_dimensions_valid",
			sql`${t.sizeBytes} > 0 AND ((${t.mediaKind} = 'IMAGE' AND ${t.width} > 0 AND ${t.height} > 0) OR (${t.mediaKind} = 'VIDEO' AND ${t.width} >= 0 AND ${t.height} >= 0))`,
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

// CMS-owned supplemental presentation metadata for Identity buildings (P03).
// Identity remains the sole owner of building existence, code, name, and isActive.
export const cmsBuildingMetadata = pgTable(
	"cms_building_metadata",
	{
		buildingId: uuid("building_id")
			.primaryKey()
			.references(() => buildings.id),
		campusCode: text("campus_code"),
		officialName: text("official_name"),
		sortOrder: integer("sort_order").notNull(),
		version: integer("version").notNull().default(1),
		updatedByUserId: text("updated_by_user_id")
			.notNull()
			.references(() => user.id),
		updatedAt: timestamp("updated_at", { withTimezone: true })
			.defaultNow()
			.notNull(),
	},
	(t) => [
		check(
			"cms_building_metadata_campus_code_nonblank",
			sql`${t.campusCode} IS NULL OR length(btrim(${t.campusCode})) > 0`,
		),
		check(
			"cms_building_metadata_official_name_nonblank",
			sql`${t.officialName} IS NULL OR length(btrim(${t.officialName})) > 0`,
		),
		check("cms_building_metadata_sort_order_valid", sql`${t.sortOrder} >= 0`),
		check("cms_building_metadata_version_valid", sql`${t.version} > 0`),
	],
).enableRLS();

export const cmsBuildingMetadataAudits = pgTable(
	"cms_building_metadata_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		buildingId: uuid("building_id")
			.notNull()
			.references(() => buildings.id),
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
			"cms_building_metadata_audits_action_valid",
			sql`${t.action} IN ('CREATED', 'UPDATED', 'BOOTSTRAPPED')`,
		),
		check(
			"cms_building_metadata_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("cms_building_metadata_audits_building_time_idx").on(
			t.buildingId,
			t.createdAt,
		),
	],
).enableRLS();

// Managed photo tour header and ordered aerial/closeUps items (P05).
export const cmsPhotoTours = pgTable(
	"cms_photo_tours",
	{
		slug: text("slug").primaryKey(),
		status: text("status").notNull().default("DRAFT"),
		version: integer("version").notNull().default(1),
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
		check("cms_photo_tours_slug_valid", sql`${t.slug} = 'asrama'`),
		check(
			"cms_photo_tours_status_valid",
			sql`${t.status} IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')`,
		),
		check("cms_photo_tours_version_valid", sql`${t.version} > 0`),
		check(
			"cms_photo_tours_publication_consistent",
			sql`(${t.status} = 'DRAFT' AND ${t.publishedAt} IS NULL AND ${t.firstPublishedAt} IS NULL) OR (${t.status} = 'PUBLISHED' AND ${t.publishedAt} IS NOT NULL AND ${t.publishedByUserId} IS NOT NULL AND ${t.firstPublishedAt} IS NOT NULL) OR (${t.status} = 'UNPUBLISHED' AND ${t.firstPublishedAt} IS NOT NULL AND ${t.unpublishedAt} IS NOT NULL)`,
		),
	],
).enableRLS();

export const cmsPhotoTourItems = pgTable(
	"cms_photo_tour_items",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tourSlug: text("tour_slug")
			.notNull()
			.references(() => cmsPhotoTours.slug),
		groupKey: text("group_key").notNull(),
		mediaId: uuid("media_id")
			.notNull()
			.references(() => cmsMedia.id),
		title: text("title").notNull(),
		narrative: text("narrative").notNull().default(""),
		focus: text("focus").notNull(),
		altText: text("alt_text").notNull(),
		sortOrder: integer("sort_order").notNull(),
	},
	(t) => [
		check(
			"cms_photo_tour_items_group_valid",
			sql`${t.groupKey} IN ('aerial', 'closeUps')`,
		),
		check("cms_photo_tour_items_sort_valid", sql`${t.sortOrder} >= 0`),
		check(
			"cms_photo_tour_items_title_nonblank",
			sql`length(btrim(${t.title})) > 0`,
		),
		check(
			"cms_photo_tour_items_alt_nonblank",
			sql`length(btrim(${t.altText})) > 0`,
		),
		uniqueIndex("cms_photo_tour_items_order_idx").on(
			t.tourSlug,
			t.groupKey,
			t.sortOrder,
		),
		index("cms_photo_tour_items_media_idx").on(t.mediaId),
	],
).enableRLS();

export const cmsPhotoTourAudits = pgTable(
	"cms_photo_tour_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		tourSlug: text("tour_slug")
			.notNull()
			.references(() => cmsPhotoTours.slug),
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
			"cms_photo_tour_audits_action_valid",
			sql`${t.action} IN ('CREATED', 'UPDATED', 'PUBLISHED', 'UNPUBLISHED', 'BOOTSTRAPPED')`,
		),
		check(
			"cms_photo_tour_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("cms_photo_tour_audits_tour_time_idx").on(t.tourSlug, t.createdAt),
	],
).enableRLS();

// Fixed-key structured information sections (P04): dorm-life, sr-organization, sr-roles.
// Plain text only; no generic page builder or arbitrary page types.
export const cmsStructuredPages = pgTable(
	"cms_structured_pages",
	{
		sectionKey: text("section_key").primaryKey(),
		intro: text("intro").notNull().default(""),
		items: jsonb("items")
			.$type<Array<{ title: string; text: string | null }>>()
			.notNull()
			.default([]),
		status: text("status").notNull().default("DRAFT"),
		version: integer("version").notNull().default(1),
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
			"cms_structured_pages_key_valid",
			sql`${t.sectionKey} IN ('dorm-life', 'sr-organization', 'sr-roles')`,
		),
		check(
			"cms_structured_pages_items_array",
			sql`jsonb_typeof(${t.items}) = 'array'`,
		),
		check(
			"cms_structured_pages_status_valid",
			sql`${t.status} IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')`,
		),
		check("cms_structured_pages_version_valid", sql`${t.version} > 0`),
		check(
			"cms_structured_pages_publication_consistent",
			sql`(${t.status} = 'DRAFT' AND ${t.publishedAt} IS NULL AND ${t.firstPublishedAt} IS NULL) OR (${t.status} = 'PUBLISHED' AND ${t.publishedAt} IS NOT NULL AND ${t.publishedByUserId} IS NOT NULL AND ${t.firstPublishedAt} IS NOT NULL) OR (${t.status} = 'UNPUBLISHED' AND ${t.firstPublishedAt} IS NOT NULL AND ${t.unpublishedAt} IS NOT NULL)`,
		),
	],
).enableRLS();

export const cmsStructuredPageAudits = pgTable(
	"cms_structured_page_audits",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		sectionKey: text("section_key")
			.notNull()
			.references(() => cmsStructuredPages.sectionKey),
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
			"cms_structured_page_audits_action_valid",
			sql`${t.action} IN ('CREATED', 'UPDATED', 'PUBLISHED', 'UNPUBLISHED', 'BOOTSTRAPPED')`,
		),
		check(
			"cms_structured_page_audits_state_object_valid",
			sql`(${t.beforeState} IS NULL OR jsonb_typeof(${t.beforeState}) = 'object') AND (${t.afterState} IS NULL OR jsonb_typeof(${t.afterState}) = 'object')`,
		),
		index("cms_structured_page_audits_key_time_idx").on(
			t.sectionKey,
			t.createdAt,
		),
	],
).enableRLS();

// Ordered video attachments for CMS editorial activities (P07).
// Supports validated YouTube IDs and uploaded R2 MP4 videos (HTTP_RANGE V1).
export const cmsActivityVideos = pgTable(
	"cms_activity_videos",
	{
		id: uuid("id").defaultRandom().primaryKey(),
		contentId: uuid("content_id")
			.notNull()
			.references(() => cmsContents.id),
		sourceKind: text("source_kind").notNull(),
		position: integer("position").notNull(),
		youtubeId: text("youtube_id"),
		mediaId: uuid("media_id").references(() => cmsMedia.id),
		posterMediaId: uuid("poster_media_id").references(() => cmsMedia.id),
		title: text("title"),
		caption: text("caption"),
	},
	(t) => [
		check(
			"cms_activity_videos_source_valid",
			sql`(${t.sourceKind} = 'YOUTUBE_VIDEO' AND ${t.youtubeId} ~ '^[A-Za-z0-9_-]{11}$' AND ${t.mediaId} IS NULL) OR (${t.sourceKind} = 'UPLOADED_VIDEO' AND ${t.mediaId} IS NOT NULL AND ${t.youtubeId} IS NULL)`,
		),
		check("cms_activity_videos_position_valid", sql`${t.position} >= 0`),
		uniqueIndex("cms_activity_videos_order_idx").on(t.contentId, t.position),
		index("cms_activity_videos_media_idx").on(t.mediaId),
		index("cms_activity_videos_poster_idx").on(t.posterMediaId),
	],
).enableRLS();
