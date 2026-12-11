CREATE TABLE "cms_photo_tour_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tour_slug" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_photo_tour_audits_action_valid" CHECK ("action" IN ('CREATED', 'UPDATED', 'PUBLISHED', 'UNPUBLISHED', 'BOOTSTRAPPED')),
	CONSTRAINT "cms_photo_tour_audits_state_object_valid" CHECK (("before_state" IS NULL OR jsonb_typeof("before_state") = 'object') AND ("after_state" IS NULL OR jsonb_typeof("after_state") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "cms_photo_tour_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_photo_tour_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"tour_slug" text NOT NULL,
	"group_key" text NOT NULL,
	"media_id" uuid NOT NULL,
	"title" text NOT NULL,
	"narrative" text DEFAULT '' NOT NULL,
	"focus" text NOT NULL,
	"alt_text" text NOT NULL,
	"sort_order" integer NOT NULL,
	CONSTRAINT "cms_photo_tour_items_group_valid" CHECK ("group_key" IN ('aerial', 'closeUps')),
	CONSTRAINT "cms_photo_tour_items_sort_valid" CHECK ("sort_order" >= 0),
	CONSTRAINT "cms_photo_tour_items_title_nonblank" CHECK (length(btrim("title")) > 0),
	CONSTRAINT "cms_photo_tour_items_alt_nonblank" CHECK (length(btrim("alt_text")) > 0)
);
--> statement-breakpoint
ALTER TABLE "cms_photo_tour_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_photo_tours" (
	"slug" text PRIMARY KEY,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"published_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"first_published_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"unpublished_at" timestamp with time zone,
	CONSTRAINT "cms_photo_tours_slug_valid" CHECK ("slug" = 'asrama'),
	CONSTRAINT "cms_photo_tours_status_valid" CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'UNPUBLISHED')),
	CONSTRAINT "cms_photo_tours_version_valid" CHECK ("version" > 0),
	CONSTRAINT "cms_photo_tours_publication_consistent" CHECK (("status" = 'DRAFT' AND "published_at" IS NULL AND "first_published_at" IS NULL) OR ("status" = 'PUBLISHED' AND "published_at" IS NOT NULL AND "published_by_user_id" IS NOT NULL AND "first_published_at" IS NOT NULL) OR ("status" = 'UNPUBLISHED' AND "first_published_at" IS NOT NULL AND "unpublished_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "cms_photo_tours" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "cms_photo_tour_audits_tour_time_idx" ON "cms_photo_tour_audits" ("tour_slug","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "cms_photo_tour_items_order_idx" ON "cms_photo_tour_items" ("tour_slug","group_key","sort_order");--> statement-breakpoint
CREATE INDEX "cms_photo_tour_items_media_idx" ON "cms_photo_tour_items" ("media_id");--> statement-breakpoint
ALTER TABLE "cms_photo_tour_audits" ADD CONSTRAINT "cms_photo_tour_audits_tour_slug_cms_photo_tours_slug_fkey" FOREIGN KEY ("tour_slug") REFERENCES "cms_photo_tours"("slug");--> statement-breakpoint
ALTER TABLE "cms_photo_tour_audits" ADD CONSTRAINT "cms_photo_tour_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_photo_tour_items" ADD CONSTRAINT "cms_photo_tour_items_tour_slug_cms_photo_tours_slug_fkey" FOREIGN KEY ("tour_slug") REFERENCES "cms_photo_tours"("slug");--> statement-breakpoint
ALTER TABLE "cms_photo_tour_items" ADD CONSTRAINT "cms_photo_tour_items_media_id_cms_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "cms_media"("id");--> statement-breakpoint
ALTER TABLE "cms_photo_tours" ADD CONSTRAINT "cms_photo_tours_updated_by_user_id_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_photo_tours" ADD CONSTRAINT "cms_photo_tours_published_by_user_id_user_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "user"("id");