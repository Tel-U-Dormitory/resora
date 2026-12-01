CREATE TABLE "clean_dorm_floors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"building_id" uuid NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "clean_dorm_floors_building_label_key" UNIQUE("building_id","label"),
	CONSTRAINT "clean_dorm_floors_label_nonblank" CHECK (length(btrim("label")) > 0)
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_floors" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clean_dorm_periods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	CONSTRAINT "clean_dorm_periods_name_nonblank" CHECK (length(btrim("name")) > 0),
	CONSTRAINT "clean_dorm_periods_time_window" CHECK ("starts_at" < "ends_at")
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_periods" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clean_dorm_room_targets" (
	"period_id" uuid,
	"room_id" uuid,
	"building_id" uuid NOT NULL,
	"building_name" text NOT NULL,
	"floor_id" uuid NOT NULL,
	"floor_label" text NOT NULL,
	"room_label" text NOT NULL,
	CONSTRAINT "clean_dorm_room_targets_pkey" PRIMARY KEY("period_id","room_id")
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_room_targets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "clean_dorm_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"floor_id" uuid NOT NULL,
	"label" text NOT NULL,
	CONSTRAINT "clean_dorm_rooms_floor_label_key" UNIQUE("floor_id","label"),
	CONSTRAINT "clean_dorm_rooms_label_nonblank" CHECK (length(btrim("label")) > 0)
);
--> statement-breakpoint
ALTER TABLE "clean_dorm_rooms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "clean_dorm_targets_building_period_idx" ON "clean_dorm_room_targets" ("building_id","period_id");--> statement-breakpoint
CREATE INDEX "clean_dorm_targets_room_idx" ON "clean_dorm_room_targets" ("room_id");--> statement-breakpoint
ALTER TABLE "clean_dorm_floors" ADD CONSTRAINT "clean_dorm_floors_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_room_targets" ADD CONSTRAINT "clean_dorm_room_targets_period_id_clean_dorm_periods_id_fkey" FOREIGN KEY ("period_id") REFERENCES "clean_dorm_periods"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_room_targets" ADD CONSTRAINT "clean_dorm_room_targets_room_id_clean_dorm_rooms_id_fkey" FOREIGN KEY ("room_id") REFERENCES "clean_dorm_rooms"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_room_targets" ADD CONSTRAINT "clean_dorm_room_targets_building_id_buildings_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "clean_dorm_rooms" ADD CONSTRAINT "clean_dorm_rooms_floor_id_clean_dorm_floors_id_fkey" FOREIGN KEY ("floor_id") REFERENCES "clean_dorm_floors"("id");--> statement-breakpoint
ALTER TABLE "user_permission_grants" DROP CONSTRAINT "user_permission_grants_code_check", ADD CONSTRAINT "user_permission_grants_code_check" CHECK ("permission_code" IN ('ATTENDANCE_MANUAL_MANAGE', 'CLEAN_DORM_PERIOD_MANAGE'));
--> statement-breakpoint
REVOKE ALL ON TABLE public.clean_dorm_floors, public.clean_dorm_rooms, public.clean_dorm_periods, public.clean_dorm_room_targets FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.clean_dorm_floors, public.clean_dorm_rooms, public.clean_dorm_periods, public.clean_dorm_room_targets FROM %I', api_role);
    END IF;
  END LOOP;
END;
$$;
