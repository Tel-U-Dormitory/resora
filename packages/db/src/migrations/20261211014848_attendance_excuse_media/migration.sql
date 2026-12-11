CREATE TABLE "attendance_excuse_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"excuse_request_id" uuid,
	"uploader_user_id" text NOT NULL,
	"media_kind" text NOT NULL,
	"private_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"width" integer,
	"height" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_excuse_media_kind_valid" CHECK ("media_kind" IN ('IMAGE', 'VIDEO')),
	CONSTRAINT "attendance_excuse_media_size_positive" CHECK ("size_bytes" > 0)
);
--> statement-breakpoint
ALTER TABLE "attendance_excuse_media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "attendance_excuse_upload_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"temporary_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"result_media_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_excuse_upload_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_excuse_media_private_key_idx" ON "attendance_excuse_media" ("private_object_key");--> statement-breakpoint
CREATE INDEX "attendance_excuse_media_request_idx" ON "attendance_excuse_media" ("excuse_request_id");--> statement-breakpoint
CREATE INDEX "attendance_excuse_media_uploader_idx" ON "attendance_excuse_media" ("uploader_user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_excuse_upload_intents_temporary_key_idx" ON "attendance_excuse_upload_intents" ("temporary_object_key");--> statement-breakpoint
CREATE INDEX "attendance_excuse_upload_intents_uploader_expiry_idx" ON "attendance_excuse_upload_intents" ("uploader_user_id","expires_at");--> statement-breakpoint
ALTER TABLE "attendance_excuse_media" ADD CONSTRAINT "attendance_excuse_media_9b1gGgJWuMUt_fkey" FOREIGN KEY ("excuse_request_id") REFERENCES "attendance_excuse_requests"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "attendance_excuse_media" ADD CONSTRAINT "attendance_excuse_media_uploader_user_id_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "attendance_excuse_upload_intents" ADD CONSTRAINT "attendance_excuse_upload_intents_uploader_user_id_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "attendance_excuse_upload_intents" ADD CONSTRAINT "attendance_excuse_upload_intents_W7VawU3KI7MX_fkey" FOREIGN KEY ("result_media_id") REFERENCES "attendance_excuse_media"("id") ON DELETE SET NULL;