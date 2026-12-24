CREATE TABLE "committee_bonus_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"committee_id" uuid NOT NULL,
	"actor_user_id" text NOT NULL,
	"before_state" jsonb NOT NULL,
	"after_state" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "committee_bonus_audits_state_object_valid" CHECK (jsonb_typeof("before_state") = 'object' AND jsonb_typeof("after_state") = 'object')
);
--> statement-breakpoint
ALTER TABLE "committee_bonus_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "committee_divisions" ADD COLUMN "kadiv_bonus" double precision;--> statement-breakpoint
ALTER TABLE "committees" ADD COLUMN "event_category" text;--> statement-breakpoint
ALTER TABLE "committees" ADD COLUMN "pic_bonus" double precision;--> statement-breakpoint
ALTER TABLE "evaluation_result_snapshots" ADD COLUMN "position_bonus" double precision DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "evaluation_category" text;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "is_committee_main_event" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "committee_bonus_audits_committee_time_idx" ON "committee_bonus_audits" ("committee_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "events_committee_main_event_idx" ON "events" ("committee_id") WHERE "is_committee_main_event";--> statement-breakpoint
ALTER TABLE "committee_bonus_audits" ADD CONSTRAINT "committee_bonus_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "committee_divisions" ADD CONSTRAINT "committee_divisions_kadiv_bonus_valid" CHECK ("kadiv_bonus" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "committees" ADD CONSTRAINT "committees_event_category_valid" CHECK ("event_category" IN ('ANNUAL', 'MONTHLY', 'WEEKLY'));--> statement-breakpoint
ALTER TABLE "committees" ADD CONSTRAINT "committees_pic_bonus_valid" CHECK ("pic_bonus" BETWEEN 0 AND 100);--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_evaluation_category" CHECK ("evaluation_category" IN ('ANNUAL', 'MONTHLY', 'WEEKLY', 'NONE'));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_committee_main_event" CHECK (NOT "is_committee_main_event" OR "committee_id" IS NOT NULL);
--> statement-breakpoint
CREATE FUNCTION public.guard_committee_bonus_audit_mutation()
RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION USING ERRCODE = '23514', MESSAGE = 'Committee bonus audit is append-only';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER committee_bonus_audits_mutation_guard
BEFORE UPDATE OR DELETE ON public.committee_bonus_audits
FOR EACH ROW EXECUTE FUNCTION public.guard_committee_bonus_audit_mutation();
--> statement-breakpoint
CREATE TRIGGER committee_bonus_audits_truncate_guard
BEFORE TRUNCATE ON public.committee_bonus_audits
FOR EACH STATEMENT EXECUTE FUNCTION public.guard_committee_bonus_audit_mutation();
--> statement-breakpoint
-- Existing events keep the category HCO already gave them in an evaluation period.
UPDATE "events" SET "evaluation_category" = pe."category"
FROM "evaluation_period_events" pe
WHERE pe."event_id" = "events"."id" AND "events"."evaluation_category" IS NULL;
