CREATE TABLE "clean_dorm_inspections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"period_id" uuid NOT NULL,
	"room_id" uuid NOT NULL,
	"inspector_user_id" text NOT NULL,
	"bathroom" integer,
	"room" integer,
	"mattress" integer,
	"odor" integer,
	"description" text,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finalized_at" timestamp with time zone,
	CONSTRAINT "clean_dorm_inspections_owner_target_key" UNIQUE("period_id","room_id","inspector_user_id"),
	CONSTRAINT "clean_dorm_inspections_ratings_range" CHECK (
			"bathroom" BETWEEN 1 AND 5 AND "room" BETWEEN 1 AND 5
			AND "mattress" BETWEEN 1 AND 5 AND "odor" BETWEEN 1 AND 5
		)
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD CONSTRAINT "clean_dorm_inspections_JPpEEeAv1wqJ_fkey" FOREIGN KEY ("inspector_user_id") REFERENCES "sr_profiles"("user_id");--> statement-breakpoint
ALTER TABLE "clean_dorm_inspections" ADD CONSTRAINT "clean_dorm_inspections_target_fkey" FOREIGN KEY ("period_id","room_id") REFERENCES "clean_dorm_room_targets"("period_id","room_id");
--> statement-breakpoint
REVOKE ALL ON TABLE public.clean_dorm_inspections FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.clean_dorm_inspections FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
