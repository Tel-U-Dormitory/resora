CREATE TABLE "aspiration_audits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"aspiration_id" uuid NOT NULL,
	"actor_user_id" text,
	"action" text NOT NULL,
	"before_state" jsonb,
	"after_state" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aspiration_audits_action_valid" CHECK ("action" IN ('SUBMITTED', 'STATUS_CHANGED', 'SENSITIVITY_CHANGED', 'NOTE_ADDED', 'PUBLIC_DRAFT_SAVED', 'PUBLIC_DRAFT_DISCARDED', 'PUBLISHED', 'WITHDRAWN')),
	CONSTRAINT "aspiration_audits_actor_consistent" CHECK (("action" = 'SUBMITTED') = ("actor_user_id" IS NULL)),
	CONSTRAINT "aspiration_audits_state_object_valid" CHECK (("before_state" IS NULL OR jsonb_typeof("before_state") = 'object') AND ("after_state" IS NULL OR jsonb_typeof("after_state") = 'object'))
);
--> statement-breakpoint
ALTER TABLE "aspiration_audits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "aspiration_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"aspiration_id" uuid NOT NULL,
	"author_user_id" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aspiration_notes_body_nonblank" CHECK (length(btrim("body")) > 0)
);
--> statement-breakpoint
ALTER TABLE "aspiration_notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "aspiration_submission_counters" (
	"subject_key" text,
	"window_date" date,
	"submission_count" integer NOT NULL,
	"last_submitted_at" timestamp with time zone NOT NULL,
	CONSTRAINT "aspiration_submission_counters_pkey" PRIMARY KEY("subject_key","window_date"),
	CONSTRAINT "aspiration_submission_counters_count_valid" CHECK ("submission_count" > 0),
	CONSTRAINT "aspiration_submission_counters_key_valid" CHECK ("subject_key" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
ALTER TABLE "aspiration_submission_counters" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "aspirations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"reference_code" text NOT NULL,
	"category" text NOT NULL,
	"body" text NOT NULL,
	"target_building_id" uuid,
	"status" text DEFAULT 'MASUK' NOT NULL,
	"rejection_reason" text,
	"is_sensitive" boolean DEFAULT false NOT NULL,
	"sensitive_note" text,
	"publication_status" text DEFAULT 'NONE' NOT NULL,
	"public_title" text,
	"public_body" text,
	"public_draft_by_user_id" text,
	"published_at" timestamp with time zone,
	"published_by_user_id" text,
	"withdrawn_at" timestamp with time zone,
	"withdrawal_reason" text,
	"version" integer DEFAULT 1 NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aspirations_category_valid" CHECK ("category" IN ('SARAN', 'KRITIK', 'APRESIASI', 'KELUHAN')),
	CONSTRAINT "aspirations_status_valid" CHECK ("status" IN ('MASUK', 'DITINJAU', 'DITINDAKLANJUTI', 'SELESAI', 'DITOLAK')),
	CONSTRAINT "aspirations_rejection_consistent" CHECK (("status" = 'DITOLAK') = ("rejection_reason" IS NOT NULL)),
	CONSTRAINT "aspirations_publication_status_valid" CHECK ("publication_status" IN ('NONE', 'CANDIDATE', 'PUBLISHED', 'WITHDRAWN')),
	CONSTRAINT "aspirations_public_text_consistent" CHECK (("publication_status" = 'NONE') = ("public_body" IS NULL) AND ("publication_status" = 'NONE') = ("public_draft_by_user_id" IS NULL)),
	CONSTRAINT "aspirations_published_safe" CHECK ("publication_status" <> 'PUBLISHED' OR ("is_sensitive" = false AND "status" <> 'DITOLAK' AND "published_at" IS NOT NULL AND "published_by_user_id" IS NOT NULL AND "published_by_user_id" <> "public_draft_by_user_id")),
	CONSTRAINT "aspirations_withdrawal_consistent" CHECK ("publication_status" <> 'WITHDRAWN' OR ("withdrawn_at" IS NOT NULL AND "withdrawal_reason" IS NOT NULL)),
	CONSTRAINT "aspirations_body_nonblank" CHECK (length(btrim("body")) > 0),
	CONSTRAINT "aspirations_version_valid" CHECK ("version" > 0)
);
--> statement-breakpoint
ALTER TABLE "aspirations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "aspiration_audits_aspiration_time_idx" ON "aspiration_audits" ("aspiration_id","created_at");--> statement-breakpoint
CREATE INDEX "aspiration_notes_aspiration_time_idx" ON "aspiration_notes" ("aspiration_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "aspirations_reference_code_idx" ON "aspirations" ("reference_code");--> statement-breakpoint
CREATE INDEX "aspirations_status_submitted_idx" ON "aspirations" ("status","submitted_at");--> statement-breakpoint
CREATE INDEX "aspirations_category_submitted_idx" ON "aspirations" ("category","submitted_at");--> statement-breakpoint
CREATE INDEX "aspirations_public_idx" ON "aspirations" ("published_at") WHERE "publication_status" = 'PUBLISHED';--> statement-breakpoint
ALTER TABLE "aspiration_audits" ADD CONSTRAINT "aspiration_audits_aspiration_id_aspirations_id_fkey" FOREIGN KEY ("aspiration_id") REFERENCES "aspirations"("id");--> statement-breakpoint
ALTER TABLE "aspiration_audits" ADD CONSTRAINT "aspiration_audits_actor_user_id_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "aspiration_notes" ADD CONSTRAINT "aspiration_notes_aspiration_id_aspirations_id_fkey" FOREIGN KEY ("aspiration_id") REFERENCES "aspirations"("id");--> statement-breakpoint
ALTER TABLE "aspiration_notes" ADD CONSTRAINT "aspiration_notes_author_user_id_user_id_fkey" FOREIGN KEY ("author_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "aspirations" ADD CONSTRAINT "aspirations_target_building_id_buildings_id_fkey" FOREIGN KEY ("target_building_id") REFERENCES "buildings"("id");--> statement-breakpoint
ALTER TABLE "aspirations" ADD CONSTRAINT "aspirations_public_draft_by_user_id_user_id_fkey" FOREIGN KEY ("public_draft_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "aspirations" ADD CONSTRAINT "aspirations_published_by_user_id_user_id_fkey" FOREIGN KEY ("published_by_user_id") REFERENCES "user"("id");