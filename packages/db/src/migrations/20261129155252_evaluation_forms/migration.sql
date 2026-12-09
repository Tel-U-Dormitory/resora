CREATE TABLE "evaluation_form_questions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"form_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"required" boolean DEFAULT true NOT NULL,
	"options" jsonb,
	CONSTRAINT "evaluation_form_questions_kind_valid" CHECK ("kind" IN ('SCALE_5', 'CHOICE', 'SHORT_TEXT', 'PARAGRAPH')),
	CONSTRAINT "evaluation_form_questions_title_nonblank" CHECK (length(btrim("title")) > 0),
	CONSTRAINT "evaluation_form_questions_options_valid" CHECK (("kind" = 'CHOICE' AND jsonb_typeof("options") = 'array' AND jsonb_array_length("options") BETWEEN 2 AND 10) OR ("kind" <> 'CHOICE' AND "options" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "evaluation_form_questions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "evaluation_form_responses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"form_id" uuid NOT NULL,
	"respondent_key" text NOT NULL,
	"respondent_user_id" text,
	"respondent_name" text NOT NULL,
	"target_user_id" text NOT NULL,
	"building_code" text,
	"answers" jsonb NOT NULL,
	"scale_total" integer,
	"gform_response_id" uuid,
	"excluded_at" timestamp with time zone,
	"excluded_by_user_id" text,
	"exclusion_reason" text,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evaluation_form_responses_text_nonblank" CHECK (length(btrim("respondent_key")) > 0 AND length(btrim("respondent_name")) > 0),
	CONSTRAINT "evaluation_form_responses_answers_object" CHECK (jsonb_typeof("answers") = 'object'),
	CONSTRAINT "evaluation_form_responses_exclusion_consistent" CHECK (("excluded_at" IS NULL AND "excluded_by_user_id" IS NULL AND "exclusion_reason" IS NULL) OR ("excluded_at" IS NOT NULL AND "excluded_by_user_id" IS NOT NULL AND length(btrim("exclusion_reason")) > 0))
);
--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "evaluation_forms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"evaluation_period_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"audience" text NOT NULL,
	"respondent_role" text NOT NULL,
	"target_scope" text NOT NULL,
	"linked_component" text DEFAULT 'NONE' NOT NULL,
	"cycle_number" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'DRAFT' NOT NULL,
	"opens_at" timestamp with time zone NOT NULL,
	"closes_at" timestamp with time zone NOT NULL,
	"public_token" text NOT NULL,
	"created_by_user_id" text NOT NULL,
	"published_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evaluation_forms_title_nonblank" CHECK (length(btrim("title")) > 0),
	CONSTRAINT "evaluation_forms_audience_valid" CHECK ("audience" IN ('SR', 'EXTERNAL')),
	CONSTRAINT "evaluation_forms_role_valid" CHECK (("audience" = 'SR' AND "respondent_role" = 'SR') OR ("audience" = 'EXTERNAL' AND "respondent_role" IN ('MABA', 'ASUS', 'DITMAWA'))),
	CONSTRAINT "evaluation_forms_scope_valid" CHECK ("target_scope" IN ('BUILDING', 'DEPARTMENT', 'ALL') AND NOT ("audience" = 'EXTERNAL' AND "target_scope" = 'DEPARTMENT')),
	CONSTRAINT "evaluation_forms_component_valid" CHECK ("linked_component" = 'NONE' OR ("linked_component" = 'SR_MABA' AND "respondent_role" IN ('SR', 'MABA') AND "target_scope" = 'BUILDING') OR ("linked_component" = 'EXTERNAL_ASUS_DITMAWA' AND "respondent_role" IN ('ASUS', 'DITMAWA'))),
	CONSTRAINT "evaluation_forms_cycle_valid" CHECK ("cycle_number" >= 1),
	CONSTRAINT "evaluation_forms_status_valid" CHECK ("status" IN ('DRAFT', 'PUBLISHED', 'CLOSED')),
	CONSTRAINT "evaluation_forms_window_valid" CHECK ("closes_at" > "opens_at")
);
--> statement-breakpoint
ALTER TABLE "evaluation_forms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "evaluation_form_questions_position_idx" ON "evaluation_form_questions" ("form_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "evaluation_form_responses_dedup_idx" ON "evaluation_form_responses" ("form_id","respondent_key","target_user_id");--> statement-breakpoint
CREATE INDEX "evaluation_form_responses_form_target_idx" ON "evaluation_form_responses" ("form_id","target_user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "evaluation_forms_public_token_idx" ON "evaluation_forms" ("public_token");--> statement-breakpoint
CREATE INDEX "evaluation_forms_period_idx" ON "evaluation_forms" ("evaluation_period_id");--> statement-breakpoint
ALTER TABLE "evaluation_form_questions" ADD CONSTRAINT "evaluation_form_questions_form_id_evaluation_forms_id_fkey" FOREIGN KEY ("form_id") REFERENCES "evaluation_forms"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD CONSTRAINT "evaluation_form_responses_form_id_evaluation_forms_id_fkey" FOREIGN KEY ("form_id") REFERENCES "evaluation_forms"("id");--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD CONSTRAINT "evaluation_form_responses_respondent_user_id_user_id_fkey" FOREIGN KEY ("respondent_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD CONSTRAINT "evaluation_form_responses_target_user_id_user_id_fkey" FOREIGN KEY ("target_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD CONSTRAINT "evaluation_form_responses_FXaWVQaLNcJS_fkey" FOREIGN KEY ("gform_response_id") REFERENCES "evaluation_gform_responses"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD CONSTRAINT "evaluation_form_responses_excluded_by_user_id_user_id_fkey" FOREIGN KEY ("excluded_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_forms" ADD CONSTRAINT "evaluation_forms_z2d3pF2p4lTb_fkey" FOREIGN KEY ("evaluation_period_id") REFERENCES "evaluation_periods"("id");--> statement-breakpoint
ALTER TABLE "evaluation_forms" ADD CONSTRAINT "evaluation_forms_created_by_user_id_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_audits" DROP CONSTRAINT "evaluation_audits_entity_valid", ADD CONSTRAINT "evaluation_audits_entity_valid" CHECK ("entity_type" IN ('PERIOD', 'PERIOD_EVENT', 'EVENT_SCORE', 'DEPARTMENT_SCORE', 'GFORM_IMPORT', 'ATTENDANCE_FALLBACK', 'POINT_TRANSACTION', 'FINALIZATION', 'FORM', 'FORM_RESPONSE'));