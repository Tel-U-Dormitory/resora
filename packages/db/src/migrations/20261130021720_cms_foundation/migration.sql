CREATE TABLE "cms_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"content_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_audits_action_valid" CHECK ("action" IN ('CREATED', 'UPDATED', 'PUBLISHED', 'UNPUBLISHED')),
	CONSTRAINT "cms_audits_state_object_valid" CHECK (("before_state" IS NULL OR jsonb_typeof("before_state") = 'object') AND ("after_state" IS NULL OR jsonb_typeof("after_state") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "cms_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_content_media" (
	"content_id" uuid,
	"media_id" uuid,
	"position" integer NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	CONSTRAINT "cms_content_media_pkey" PRIMARY KEY("content_id","media_id"),
	CONSTRAINT "cms_content_media_position_valid" CHECK ("position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cms_content_media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_contents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"section" text NOT NULL,
	"category" text,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text,
	"body" text NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by_user_id" text NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_published_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"unpublished_at" timestamp with time zone,
	CONSTRAINT "cms_contents_status_valid" CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')),
	CONSTRAINT "cms_contents_section_category_consistent" CHECK (("section" = 'PRESTASI' AND "category" IS NULL) OR ("section" = 'ARTIKEL' AND "category" IS NOT NULL)),
	CONSTRAINT "cms_contents_slug_valid" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "cms_contents_required_text_nonblank" CHECK (length(btrim("title")) > 0 AND length(btrim("body")) > 0),
	CONSTRAINT "cms_contents_version_valid" CHECK ("version" > 0),
	CONSTRAINT "cms_contents_publication_consistent" CHECK (("status" = 'DRAFT' AND "published_at" IS NULL AND "first_published_at" IS NULL) OR ("status" = 'PUBLISHED' AND "published_at" IS NOT NULL AND "published_by_user_id" IS NOT NULL AND "first_published_at" IS NOT NULL) OR ("status" = 'UNPUBLISHED' AND "first_published_at" IS NOT NULL AND "unpublished_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "cms_contents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"private_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_media_dimensions_valid" CHECK ("size_bytes" > 0 AND "width" > 0 AND "height" > 0)
);
--> statement-breakpoint
ALTER TABLE "cms_media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_public_renditions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"media_id" uuid NOT NULL,
	"public_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"retired_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"last_error" text,
	CONSTRAINT "cms_public_renditions_lifecycle_valid" CHECK ("deleted_at" IS NULL OR "retired_at" IS NOT NULL)
);
--> statement-breakpoint
ALTER TABLE "cms_public_renditions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_upload_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"temporary_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"result_media_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_upload_intents_consumption_consistent" CHECK (("consumed_at" IS NULL AND "result_media_id" IS NULL) OR ("consumed_at" IS NOT NULL AND "result_media_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "cms_upload_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "cms_audits_content_time_idx" ON "cms_audits" ("content_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "cms_content_media_position_idx" ON "cms_content_media" ("content_id","position");--> statement-breakpoint
CREATE INDEX "cms_content_media_media_idx" ON "cms_content_media" ("media_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cms_contents_slug_idx" ON "cms_contents" ("slug");--> statement-breakpoint
CREATE INDEX "cms_contents_status_updated_idx" ON "cms_contents" ("status","updated_at");--> statement-breakpoint
CREATE INDEX "cms_contents_public_idx" ON "cms_contents" ("section","category","published_at") WHERE "status" = 'PUBLISHED';--> statement-breakpoint
CREATE UNIQUE INDEX "cms_media_private_key_idx" ON "cms_media" ("private_object_key");--> statement-breakpoint
CREATE UNIQUE INDEX "cms_public_renditions_key_idx" ON "cms_public_renditions" ("public_object_key");--> statement-breakpoint
CREATE UNIQUE INDEX "cms_public_renditions_active_media_idx" ON "cms_public_renditions" ("media_id") WHERE "retired_at" IS NULL;--> statement-breakpoint
CREATE INDEX "cms_public_renditions_pending_idx" ON "cms_public_renditions" ("retired_at") WHERE "retired_at" IS NOT NULL AND "deleted_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "cms_upload_intents_temporary_key_idx" ON "cms_upload_intents" ("temporary_object_key");--> statement-breakpoint
CREATE INDEX "cms_upload_intents_uploader_expiry_idx" ON "cms_upload_intents" ("uploader_user_id","expires_at");--> statement-breakpoint
ALTER TABLE "cms_audits" ADD CONSTRAINT "cms_audits_content_id_cms_contents_id_fkey" FOREIGN KEY ("content_id") REFERENCES "cms_contents"("id");--> statement-breakpoint
ALTER TABLE "cms_audits" ADD CONSTRAINT "cms_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_content_media" ADD CONSTRAINT "cms_content_media_content_id_cms_contents_id_fkey" FOREIGN KEY ("content_id") REFERENCES "cms_contents"("id");--> statement-breakpoint
ALTER TABLE "cms_content_media" ADD CONSTRAINT "cms_content_media_media_id_cms_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "cms_media"("id");--> statement-breakpoint
ALTER TABLE "cms_contents" ADD CONSTRAINT "cms_contents_created_by_user_id_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_contents" ADD CONSTRAINT "cms_contents_updated_by_user_id_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_contents" ADD CONSTRAINT "cms_contents_published_by_user_id_user_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_media" ADD CONSTRAINT "cms_media_uploader_user_id_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_public_renditions" ADD CONSTRAINT "cms_public_renditions_media_id_cms_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "cms_media"("id");--> statement-breakpoint
ALTER TABLE "cms_upload_intents" ADD CONSTRAINT "cms_upload_intents_uploader_user_id_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_upload_intents" ADD CONSTRAINT "cms_upload_intents_result_media_id_cms_media_id_fkey" FOREIGN KEY ("result_media_id") REFERENCES "cms_media"("id");