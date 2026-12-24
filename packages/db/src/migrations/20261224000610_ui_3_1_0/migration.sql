CREATE TABLE "daily_log_post_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"post_id" uuid NOT NULL,
	"author_user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_log_post_comments_body_valid" CHECK (length(btrim("body")) BETWEEN 1 AND 300)
);
--> statement-breakpoint
ALTER TABLE "daily_log_post_comments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_log_post_likes" (
	"post_id" uuid,
	"user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_log_post_likes_pkey" PRIMARY KEY("post_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "daily_log_post_likes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_log_post_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"post_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"private_object_key" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	CONSTRAINT "daily_log_post_photos_position_valid" CHECK ("position" BETWEEN 0 AND 3),
	CONSTRAINT "daily_log_post_photos_dimensions_valid" CHECK ("width" > 0 AND "height" > 0)
);
--> statement-breakpoint
ALTER TABLE "daily_log_post_photos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "daily_log_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"author_user_id" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"topic" text NOT NULL,
	"building_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"edited_at" timestamp with time zone,
	CONSTRAINT "daily_log_posts_topic_valid" CHECK ("topic" IN ('SERU', 'TUGAS', 'KEGIATAN', 'BEBAS')),
	CONSTRAINT "daily_log_posts_body_length" CHECK (length("body") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "daily_log_posts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "guest_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"token" text NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"location" text NOT NULL,
	"poster_object_key" text,
	"poster_width" integer,
	"poster_height" integer,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"opens_at" timestamp with time zone NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"registration_enabled" boolean DEFAULT true NOT NULL,
	"capacity" integer,
	"department_code" text NOT NULL,
	"created_by_user_id" text NOT NULL,
	"cancelled_at" timestamp with time zone,
	"cancelled_by_user_id" text,
	"cancel_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "guest_events_text_valid" CHECK (length(btrim("title")) > 0 AND length(btrim("location")) > 0),
	CONSTRAINT "guest_events_window_valid" CHECK ("starts_at" < "ends_at"),
	CONSTRAINT "guest_events_registration_window_valid" CHECK ("opens_at" < "closes_at"),
	CONSTRAINT "guest_events_capacity_valid" CHECK ("capacity" > 0),
	CONSTRAINT "guest_events_cancellation_consistent" CHECK (("cancelled_at" IS NULL) = ("cancelled_by_user_id" IS NULL) AND ("cancelled_at" IS NULL) = ("cancel_reason" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "guest_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "guest_participant_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"participant_id" uuid NOT NULL,
	"actor_user_id" text,
	"action" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "guest_participant_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "guest_participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"identity_number" text NOT NULL,
	"email" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"device_key" text,
	"ticket_code" text NOT NULL,
	"registered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp with time zone,
	"attended_at" timestamp with time zone,
	"attended_by_user_id" text,
	"attendance_method" text,
	CONSTRAINT "guest_participants_method_valid" CHECK ("attendance_method" IN ('QR', 'KODE', 'EMAIL', 'MANUAL')),
	CONSTRAINT "guest_participants_attendance_consistent" CHECK (("attended_at" IS NULL) = ("attended_by_user_id" IS NULL) AND ("attended_at" IS NULL) = ("attendance_method" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "guest_participants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cms_photo_tour_items" DROP CONSTRAINT "cms_photo_tour_items_title_nonblank";--> statement-breakpoint
ALTER TABLE "cms_photo_tour_items" DROP CONSTRAINT "cms_photo_tour_items_alt_nonblank";--> statement-breakpoint
ALTER TABLE "broadcasts" ADD COLUMN "channel" text DEFAULT 'INBOX' NOT NULL;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "updated_by_user_id" text;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "clean_dorm_periods" ADD COLUMN "created_by_user_id" text;--> statement-breakpoint
ALTER TABLE "cms_media" ADD COLUMN "name" text;--> statement-breakpoint
ALTER TABLE "cms_media" ADD COLUMN "poster_object_key" text;--> statement-breakpoint
ALTER TABLE "user_profiles" ADD COLUMN "photo_object_key" text;--> statement-breakpoint
CREATE INDEX "broadcasts_channel_published_idx" ON "broadcasts" ("channel","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "daily_log_post_comments_post_idx" ON "daily_log_post_comments" ("post_id","created_at");--> statement-breakpoint
CREATE INDEX "daily_log_post_comments_author_idx" ON "daily_log_post_comments" ("author_user_id");--> statement-breakpoint
CREATE INDEX "daily_log_post_likes_user_idx" ON "daily_log_post_likes" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_log_post_photos_key_idx" ON "daily_log_post_photos" ("private_object_key");--> statement-breakpoint
CREATE INDEX "daily_log_post_photos_post_idx" ON "daily_log_post_photos" ("post_id","position");--> statement-breakpoint
CREATE INDEX "daily_log_posts_created_idx" ON "daily_log_posts" ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "daily_log_posts_author_idx" ON "daily_log_posts" ("author_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "guest_events_token_idx" ON "guest_events" ("token");--> statement-breakpoint
CREATE INDEX "guest_events_starts_idx" ON "guest_events" ("starts_at");--> statement-breakpoint
CREATE INDEX "guest_participant_audits_participant_idx" ON "guest_participant_audits" ("participant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "guest_participants_ticket_code_idx" ON "guest_participants" ("ticket_code");--> statement-breakpoint
CREATE INDEX "guest_participants_event_idx" ON "guest_participants" ("event_id");--> statement-breakpoint
CREATE UNIQUE INDEX "guest_participants_active_email_idx" ON "guest_participants" ("event_id",lower("email")) WHERE "cancelled_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "guest_participants_active_identity_idx" ON "guest_participants" ("event_id",lower("identity_number")) WHERE "cancelled_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "guest_participants_active_device_idx" ON "guest_participants" ("event_id","device_key") WHERE "cancelled_at" IS NULL AND "device_key" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD CONSTRAINT "clean_dorm_inspections_updated_by_user_id_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_periods" ADD CONSTRAINT "clean_dorm_periods_created_by_user_id_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_post_comments" ADD CONSTRAINT "daily_log_post_comments_post_id_daily_log_posts_id_fkey" FOREIGN KEY ("post_id") REFERENCES "daily_log_posts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "daily_log_post_comments" ADD CONSTRAINT "daily_log_post_comments_author_user_id_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_post_likes" ADD CONSTRAINT "daily_log_post_likes_post_id_daily_log_posts_id_fkey" FOREIGN KEY ("post_id") REFERENCES "daily_log_posts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "daily_log_post_likes" ADD CONSTRAINT "daily_log_post_likes_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_post_photos" ADD CONSTRAINT "daily_log_post_photos_post_id_daily_log_posts_id_fkey" FOREIGN KEY ("post_id") REFERENCES "daily_log_posts"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "daily_log_posts" ADD CONSTRAINT "daily_log_posts_author_user_id_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "daily_log_posts" ADD CONSTRAINT "daily_log_posts_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "guest_events" ADD CONSTRAINT "guest_events_department_code_departments_code_fkey" FOREIGN KEY ("department_code") REFERENCES "departments"("code");--> statement-breakpoint
ALTER TABLE "guest_events" ADD CONSTRAINT "guest_events_created_by_user_id_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "guest_events" ADD CONSTRAINT "guest_events_cancelled_by_user_id_user_id_fkey" FOREIGN KEY ("cancelled_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "guest_participant_audits" ADD CONSTRAINT "guest_participant_audits_4Zc1NZYorzb5_fkey" FOREIGN KEY ("participant_id") REFERENCES "guest_participants"("id");--> statement-breakpoint
ALTER TABLE "guest_participant_audits" ADD CONSTRAINT "guest_participant_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "guest_participants" ADD CONSTRAINT "guest_participants_event_id_guest_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "guest_events"("id");--> statement-breakpoint
ALTER TABLE "guest_participants" ADD CONSTRAINT "guest_participants_attended_by_user_id_user_id_fkey" FOREIGN KEY ("attended_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "broadcasts" ADD CONSTRAINT "broadcasts_channel_valid" CHECK ("channel" IN ('INBOX', 'SISTEM'));--> statement-breakpoint
ALTER TABLE "broadcasts" DROP CONSTRAINT "broadcasts_link_valid", ADD CONSTRAINT "broadcasts_link_valid" CHECK ("link_url" IS NULL OR (char_length("link_url") <= 2048 AND "link_url" ~* '^(https?://[^[:space:]]+|/([^/[:space:]][^[:space:]]*)?)$'));--> statement-breakpoint
ALTER TABLE "dt_audits" DROP CONSTRAINT "dt_audits_action_valid", ADD CONSTRAINT "dt_audits_action_valid" CHECK ("action" IN ('CANDIDATE_REGISTERED', 'CANDIDATE_UPDATED', 'MEMBERSHIP_ACTIVATED', 'MEMBERSHIP_REJECTED', 'PERIOD_EXTENDED', 'MEMBERSHIP_ENDED', 'MEMBERSHIP_ARCHIVED', 'ASSIGNMENT_UPDATED', 'PASSWORD_RESET'));--> statement-breakpoint
ALTER TABLE "public_form_rate_limits" DROP CONSTRAINT "public_form_rate_limits_kind", ADD CONSTRAINT "public_form_rate_limits_kind" CHECK ("kind" IN ('read', 'submit', 'register'));