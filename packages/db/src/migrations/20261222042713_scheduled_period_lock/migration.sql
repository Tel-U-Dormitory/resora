CREATE TABLE "attendance_adjustments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"sequence" bigint GENERATED ALWAYS AS IDENTITY (sequence name "attendance_adjustments_sequence_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"points" double precision,
	"before_state" jsonb NOT NULL,
	"after_state" jsonb NOT NULL,
	"reason" text NOT NULL,
	"actor_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_adjustments_kind_valid" CHECK ("kind" IN ('POINTS', 'EXCUSE')),
	CONSTRAINT "attendance_adjustments_points_valid" CHECK ("points" IS NULL OR ("kind" = 'POINTS' AND "points" BETWEEN 0 AND 100)),
	CONSTRAINT "attendance_adjustments_reason_nonblank" CHECK (length(btrim("reason")) > 0),
	CONSTRAINT "attendance_adjustments_not_self" CHECK ("actor_user_id" <> "user_id")
);
--> statement-breakpoint
ALTER TABLE "attendance_adjustments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "lock_schedule" jsonb DEFAULT '{"enabled":true,"daysAfterEnd":7,"reminderDays":[3,6]}' NOT NULL;--> statement-breakpoint
ALTER TABLE "broadcasts" ALTER COLUMN "created_by_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "annual_weighted" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "monthly_weighted" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "weekly_weighted" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "department_weighted" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "gform_weighted" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "total_weighted_score" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ALTER COLUMN "finalized_by_user_id" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_adjustments_event_user_sequence_idx" ON "attendance_adjustments" ("event_id","user_id","sequence" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "attendance_adjustments" ADD CONSTRAINT "attendance_adjustments_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id");--> statement-breakpoint
ALTER TABLE "attendance_adjustments" ADD CONSTRAINT "attendance_adjustments_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "attendance_adjustments" ADD CONSTRAINT "attendance_adjustments_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD CONSTRAINT "evaluation_periods_lock_schedule_valid" CHECK (jsonb_typeof("lock_schedule"->'enabled') = 'boolean' AND jsonb_typeof("lock_schedule"->'daysAfterEnd') = 'number' AND jsonb_typeof("lock_schedule"->'reminderDays') = 'array');--> statement-breakpoint
ALTER TABLE "evaluation_periods" DROP CONSTRAINT "evaluation_periods_finalized_consistent", ADD CONSTRAINT "evaluation_periods_finalized_consistent" CHECK (("status" = 'FINAL' AND "finalized_at" IS NOT NULL) OR ("status" IN ('OPEN', 'REVISING') AND "finalized_at" IS NULL AND "finalized_by_user_id" IS NULL));
--> statement-breakpoint
CREATE FUNCTION public.guard_attendance_adjustment_mutation()
RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Attendance adjustment is append-only';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER attendance_adjustments_mutation_guard
BEFORE UPDATE OR DELETE ON public.attendance_adjustments
FOR EACH ROW EXECUTE FUNCTION public.guard_attendance_adjustment_mutation();
--> statement-breakpoint
CREATE TRIGGER attendance_adjustments_truncate_guard
BEFORE TRUNCATE ON public.attendance_adjustments
FOR EACH STATEMENT EXECUTE FUNCTION public.guard_attendance_adjustment_mutation();
--> statement-breakpoint
-- Periods that already ended never got a reminder, so they stay manually locked.
UPDATE "evaluation_periods"
SET "lock_schedule" = jsonb_set("lock_schedule", '{enabled}', 'false')
WHERE "ends_on" < (now() AT TIME ZONE 'Asia/Jakarta')::date;
