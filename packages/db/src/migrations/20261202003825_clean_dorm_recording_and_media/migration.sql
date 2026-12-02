CREATE TABLE "clean_dorm_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"inspection_id" uuid,
	"section" text,
	"position" integer,
	"media_kind" text NOT NULL,
	"private_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"size_bytes" bigint NOT NULL,
	"width" integer,
	"height" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clean_dorm_media_kind_valid" CHECK ("media_kind" IN ('IMAGE', 'VIDEO')),
	CONSTRAINT "clean_dorm_media_section_valid" CHECK ("section" IS NULL OR "section" IN ('BATHROOM', 'BEDROOM', 'ODOR')),
	CONSTRAINT "clean_dorm_media_attachment_consistent" CHECK (("inspection_id" IS NULL) = ("section" IS NULL) AND ("inspection_id" IS NULL) = ("position" IS NULL) AND ("position" IS NULL OR "position" BETWEEN 0 AND 1)),
	CONSTRAINT "clean_dorm_media_size_valid" CHECK ("size_bytes" > 0 AND "size_bytes" <= 10485760),
	CONSTRAINT "clean_dorm_media_dimensions_valid" CHECK (("width" IS NULL AND "height" IS NULL) OR ("width" > 0 AND "height" > 0))
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clean_dorm_upload_intents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"uploader_user_id" text NOT NULL,
	"temporary_object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"result_media_id" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clean_dorm_upload_intents_consumption_consistent" CHECK (("consumed_at" IS NULL AND "result_media_id" IS NULL) OR ("consumed_at" IS NOT NULL AND "result_media_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_upload_intents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "bathroom_description" text;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "room_description" text;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "odor_description" text;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "has_resident_conflict" boolean;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD COLUMN "conflict_description" text;--> statement-breakpoint
UPDATE "clean_dorm_inspections" SET "room_description" = "description" WHERE "description" IS NOT NULL;--> statement-breakpoint
UPDATE "clean_dorm_inspections" SET "has_resident_conflict" = false WHERE "finalized_at" IS NOT NULL AND "has_resident_conflict" IS NULL;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" DROP COLUMN "mattress";--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" DROP COLUMN "description";--> statement-breakpoint
CREATE UNIQUE INDEX "clean_dorm_media_private_key_idx" ON "clean_dorm_media" ("private_object_key");--> statement-breakpoint
CREATE UNIQUE INDEX "clean_dorm_media_slot_idx" ON "clean_dorm_media" ("inspection_id","section","position");--> statement-breakpoint
CREATE INDEX "clean_dorm_media_uploader_idx" ON "clean_dorm_media" ("uploader_user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "clean_dorm_upload_intents_temporary_key_idx" ON "clean_dorm_upload_intents" ("temporary_object_key");--> statement-breakpoint
CREATE INDEX "clean_dorm_upload_intents_uploader_expiry_idx" ON "clean_dorm_upload_intents" ("uploader_user_id","expires_at");--> statement-breakpoint
ALTER TABLE "clean_dorm_media" ADD CONSTRAINT "clean_dorm_media_uploader_user_id_sr_profiles_user_id_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "sr_profiles"("user_id");--> statement-breakpoint
ALTER TABLE "clean_dorm_media" ADD CONSTRAINT "clean_dorm_media_inspection_id_clean_dorm_inspections_id_fkey" FOREIGN KEY ("inspection_id") REFERENCES "clean_dorm_inspections"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_upload_intents" ADD CONSTRAINT "clean_dorm_upload_intents_lnvBfIb9IVqg_fkey" FOREIGN KEY ("uploader_user_id") REFERENCES "sr_profiles"("user_id");--> statement-breakpoint
ALTER TABLE "clean_dorm_upload_intents" ADD CONSTRAINT "clean_dorm_upload_intents_k36cmlbFHebj_fkey" FOREIGN KEY ("result_media_id") REFERENCES "clean_dorm_media"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD CONSTRAINT "clean_dorm_inspections_finalized_complete" CHECK (
			"finalized_at" IS NULL OR (
				"bathroom" IS NOT NULL
				AND "room" IS NOT NULL
				AND "odor" IS NOT NULL
				AND "has_resident_conflict" IS NOT NULL
				AND ("has_resident_conflict" = false OR coalesce(length(btrim("conflict_description")), 0) > 0)
			)
		);--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" DROP CONSTRAINT IF EXISTS "clean_dorm_inspections_ratings_range", ADD CONSTRAINT "clean_dorm_inspections_ratings_range" CHECK (
			"bathroom" BETWEEN 1 AND 5 AND "room" BETWEEN 1 AND 5
			AND "odor" BETWEEN 1 AND 5
		);
--> statement-breakpoint
REVOKE ALL ON TABLE public.clean_dorm_media FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON TABLE public.clean_dorm_upload_intents FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.clean_dorm_media FROM %I', api_role);
      EXECUTE format('REVOKE ALL ON TABLE public.clean_dorm_upload_intents FROM %I', api_role);
    END IF;
  END LOOP;
END $$;