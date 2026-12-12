CREATE TABLE "cms_building_metadata" (
	"building_id" uuid PRIMARY KEY,
	"campus_code" text,
	"official_name" text,
	"sort_order" integer NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by_user_id" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_building_metadata_campus_code_nonblank" CHECK ("campus_code" IS NULL OR length(btrim("campus_code")) > 0),
	CONSTRAINT "cms_building_metadata_official_name_nonblank" CHECK ("official_name" IS NULL OR length(btrim("official_name")) > 0),
	CONSTRAINT "cms_building_metadata_sort_order_valid" CHECK ("sort_order" >= 0),
	CONSTRAINT "cms_building_metadata_version_valid" CHECK ("version" > 0)
);
--> statement-breakpoint
ALTER TABLE "cms_building_metadata" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cms_building_metadata_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"building_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cms_building_metadata_audits_action_valid" CHECK ("action" IN ('CREATED', 'UPDATED', 'BOOTSTRAPPED')),
	CONSTRAINT "cms_building_metadata_audits_state_object_valid" CHECK (("before_state" IS NULL OR jsonb_typeof("before_state") = 'object') AND ("after_state" IS NULL OR jsonb_typeof("after_state") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "cms_building_metadata_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "cms_building_metadata_audits_building_time_idx" ON "cms_building_metadata_audits" ("building_id","created_at");--> statement-breakpoint
ALTER TABLE "cms_building_metadata" ADD CONSTRAINT "cms_building_metadata_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "cms_building_metadata" ADD CONSTRAINT "cms_building_metadata_updated_by_user_id_user_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "cms_building_metadata_audits" ADD CONSTRAINT "cms_building_metadata_audits_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "cms_building_metadata_audits" ADD CONSTRAINT "cms_building_metadata_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");