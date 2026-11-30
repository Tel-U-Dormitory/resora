CREATE TABLE "daily_log_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"log_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_log_audits_action_valid" CHECK ("action" IN ('SUBMITTED', 'CORRECTED', 'REVIEW_CHANGED', 'NOTE_ADDED', 'CANDIDATE_CHANGED')),
	CONSTRAINT "daily_log_audits_state_object_valid" CHECK (("before_state" IS NULL OR jsonb_typeof("before_state") = 'object') AND ("after_state" IS NULL OR jsonb_typeof("after_state") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "daily_log_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_log_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"log_id" uuid,
	"position" integer,
	"private_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_log_media_attachment_consistent" CHECK (("log_id" IS NULL) = ("position" IS NULL) AND ("position" IS NULL OR "position" BETWEEN 0 AND 3)),
	CONSTRAINT "daily_log_media_dimensions_valid" CHECK ("size_bytes" > 0 AND "width" > 0 AND "height" > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_log_media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_log_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"log_id" uuid NOT NULL,
	"author_user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_log_notes_body_nonblank" CHECK (length(btrim("body")) > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_log_notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_log_upload_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"temporary_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"result_media_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_log_upload_intents_consumption_consistent" CHECK (("consumed_at" IS NULL AND "result_media_id" IS NULL) OR ("consumed_at" IS NOT NULL AND "result_media_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "daily_log_upload_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"author_user_id" text NOT NULL,
	"author_department_code" text NOT NULL,
	"author_building_id" uuid NOT NULL,
	"context_type" text NOT NULL,
	"context_building_id" uuid,
	"context_department_code" text,
	"context_event_id" uuid,
	"context_event_title" text,
	"activity_date" date NOT NULL,
	"activity_type" text NOT NULL,
	"location" text NOT NULL,
	"summary" text NOT NULL,
	"body" text NOT NULL,
	"is_restricted" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"review_status" text,
	"reviewed_by_user_id" text,
	"reviewed_at" timestamp with time zone,
	"publication_candidate" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"submitted_at" timestamp with time zone,
	"corrected_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_logs_context_valid" CHECK (("context_type" = 'GEDUNG' AND "context_building_id" IS NOT NULL AND "context_department_code" IS NULL AND "context_event_id" IS NULL AND "context_event_title" IS NULL) OR ("context_type" = 'DEPARTEMEN' AND "context_building_id" IS NULL AND "context_department_code" IS NOT NULL AND "context_event_id" IS NULL AND "context_event_title" IS NULL) OR ("context_type" = 'KEGIATAN' AND "context_building_id" IS NULL AND "context_department_code" IS NULL AND "context_event_id" IS NOT NULL AND "context_event_title" IS NOT NULL)),
	CONSTRAINT "daily_logs_activity_type_valid" CHECK ("activity_type" IN ('PENDAMPINGAN', 'KEGIATAN_GEDUNG', 'KOORDINASI', 'KEJADIAN', 'LAINNYA')),
	CONSTRAINT "daily_logs_status_valid" CHECK ("status" IN ('DRAFT', 'SUBMITTED')),
	CONSTRAINT "daily_logs_review_status_valid" CHECK ("review_status" IS NULL OR "review_status" IN ('MENUNGGU', 'DITINJAU', 'PERLU_TINDAK_LANJUT', 'SELESAI')),
	CONSTRAINT "daily_logs_lifecycle_consistent" CHECK (("status" = 'DRAFT' AND "review_status" IS NULL AND "submitted_at" IS NULL AND "corrected_at" IS NULL AND "reviewed_by_user_id" IS NULL AND "publication_candidate" = false) OR ("status" = 'SUBMITTED' AND "review_status" IS NOT NULL AND "submitted_at" IS NOT NULL)),
	CONSTRAINT "daily_logs_review_actor_consistent" CHECK (("reviewed_by_user_id" IS NULL) = ("reviewed_at" IS NULL) AND ("review_status" IS DISTINCT FROM 'MENUNGGU' OR "reviewed_by_user_id" IS NULL) AND ("reviewed_by_user_id" IS NULL OR "reviewed_by_user_id" <> "author_user_id")),
	CONSTRAINT "daily_logs_candidate_safe" CHECK ("publication_candidate" = false OR "is_restricted" = false),
	CONSTRAINT "daily_logs_text_nonblank" CHECK (length(btrim("summary")) > 0 AND length(btrim("location")) > 0),
	CONSTRAINT "daily_logs_version_valid" CHECK ("version" > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "daily_log_audits_log_time_idx" ON "daily_log_audits" ("log_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_log_media_private_key_idx" ON "daily_log_media" ("private_object_key");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_log_media_position_idx" ON "daily_log_media" ("log_id","position");--> statement-breakpoint
CREATE INDEX "daily_log_media_uploader_idx" ON "daily_log_media" ("uploader_user_id","created_at");--> statement-breakpoint
CREATE INDEX "daily_log_notes_log_time_idx" ON "daily_log_notes" ("log_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_log_upload_intents_temporary_key_idx" ON "daily_log_upload_intents" ("temporary_object_key");--> statement-breakpoint
CREATE INDEX "daily_logs_author_created_idx" ON "daily_logs" ("author_user_id","created_at");--> statement-breakpoint
CREATE INDEX "daily_logs_feed_idx" ON "daily_logs" ("submitted_at") WHERE "status" = 'SUBMITTED';--> statement-breakpoint
CREATE INDEX "daily_logs_building_date_idx" ON "daily_logs" ("context_building_id","activity_date");--> statement-breakpoint
CREATE INDEX "daily_logs_department_date_idx" ON "daily_logs" ("context_department_code","activity_date");--> statement-breakpoint
CREATE INDEX "daily_logs_event_idx" ON "daily_logs" ("context_event_id");--> statement-breakpoint
CREATE INDEX "daily_logs_review_idx" ON "daily_logs" ("review_status","submitted_at");--> statement-breakpoint
ALTER TABLE "daily_log_audits" ADD CONSTRAINT "daily_log_audits_log_id_daily_logs_id_fkey" FOREIGN KEY ("log_id") REFERENCES "daily_logs"("id");--> statement-breakpoint
ALTER TABLE "daily_log_audits" ADD CONSTRAINT "daily_log_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_media" ADD CONSTRAINT "daily_log_media_uploader_user_id_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_media" ADD CONSTRAINT "daily_log_media_log_id_daily_logs_id_fkey" FOREIGN KEY ("log_id") REFERENCES "daily_logs"("id");--> statement-breakpoint
ALTER TABLE "daily_log_notes" ADD CONSTRAINT "daily_log_notes_log_id_daily_logs_id_fkey" FOREIGN KEY ("log_id") REFERENCES "daily_logs"("id");--> statement-breakpoint
ALTER TABLE "daily_log_notes" ADD CONSTRAINT "daily_log_notes_author_user_id_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_upload_intents" ADD CONSTRAINT "daily_log_upload_intents_uploader_user_id_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_upload_intents" ADD CONSTRAINT "daily_log_upload_intents_pqcngk0u2jox_fkey" FOREIGN KEY ("result_media_id") REFERENCES "daily_log_media"("id");--> statement-breakpoint
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_author_user_id_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_author_building_id_buildings_id_fkey" FOREIGN KEY ("author_building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_context_building_id_buildings_id_fkey" FOREIGN KEY ("context_building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_context_event_id_events_id_fkey" FOREIGN KEY ("context_event_id") REFERENCES "events"("id");--> statement-breakpoint
ALTER TABLE "daily_logs" ADD CONSTRAINT "daily_logs_reviewed_by_user_id_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "user"("id");