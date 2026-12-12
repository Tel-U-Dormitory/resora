CREATE TABLE "cms_activity_videos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"content_id" uuid NOT NULL,
	"source_kind" text NOT NULL,
	"position" integer NOT NULL,
	"youtube_id" text,
	"media_id" uuid,
	"poster_media_id" uuid,
	"title" text,
	"caption" text,
	CONSTRAINT "cms_activity_videos_source_valid" CHECK (("source_kind" = 'YOUTUBE_VIDEO' AND "youtube_id" ~ '^[A-Za-z0-9_-]{11}$' AND "media_id" IS NULL) OR ("source_kind" = 'UPLOADED_VIDEO' AND "media_id" IS NOT NULL AND "youtube_id" IS NULL)),
	CONSTRAINT "cms_activity_videos_position_valid" CHECK ("position" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cms_activity_videos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "cms_media" ADD COLUMN "media_kind" text DEFAULT 'IMAGE' NOT NULL;--> statement-breakpoint
ALTER TABLE "cms_media" ADD COLUMN "duration_seconds" integer;--> statement-breakpoint
CREATE UNIQUE INDEX "cms_activity_videos_order_idx" ON "cms_activity_videos" ("content_id","position");--> statement-breakpoint
CREATE INDEX "cms_activity_videos_media_idx" ON "cms_activity_videos" ("media_id");--> statement-breakpoint
CREATE INDEX "cms_activity_videos_poster_idx" ON "cms_activity_videos" ("poster_media_id");--> statement-breakpoint
ALTER TABLE "cms_activity_videos" ADD CONSTRAINT "cms_activity_videos_content_id_cms_contents_id_fkey" FOREIGN KEY ("content_id") REFERENCES "cms_contents"("id");--> statement-breakpoint
ALTER TABLE "cms_activity_videos" ADD CONSTRAINT "cms_activity_videos_media_id_cms_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "cms_media"("id");--> statement-breakpoint
ALTER TABLE "cms_activity_videos" ADD CONSTRAINT "cms_activity_videos_poster_media_id_cms_media_id_fkey" FOREIGN KEY ("poster_media_id") REFERENCES "cms_media"("id");--> statement-breakpoint
ALTER TABLE "cms_media" ADD CONSTRAINT "cms_media_kind_valid" CHECK ("media_kind" IN ('IMAGE', 'VIDEO'));--> statement-breakpoint
ALTER TABLE "cms_media" ADD CONSTRAINT "cms_media_duration_valid" CHECK ("duration_seconds" IS NULL OR "duration_seconds" > 0);--> statement-breakpoint
ALTER TABLE "cms_media" DROP CONSTRAINT "cms_media_dimensions_valid", ADD CONSTRAINT "cms_media_dimensions_valid" CHECK ("size_bytes" > 0 AND (("media_kind" = 'IMAGE' AND "width" > 0 AND "height" > 0) OR ("media_kind" = 'VIDEO' AND "width" >= 0 AND "height" >= 0)));