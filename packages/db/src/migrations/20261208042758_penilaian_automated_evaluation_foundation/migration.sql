CREATE TABLE "attendance_excuse_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"excuse_kind" text NOT NULL,
	"category_5k" text,
	"reason" text NOT NULL,
	"evidence_url" text,
	"status" text DEFAULT 'PENDING' NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_by_user_id" text,
	"reviewed_at" timestamp with time zone,
	"review_note" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_excuse_requests_event_user_unique" UNIQUE("event_id","user_id"),
	CONSTRAINT "attendance_excuse_requests_kind_valid" CHECK ("excuse_kind" IN ('LATE_EXCUSED', 'ABSENT_5K', 'ABSENT_NON_5K')),
	CONSTRAINT "attendance_excuse_requests_status_valid" CHECK ("status" IN ('PENDING', 'APPROVED', 'REJECTED')),
	CONSTRAINT "attendance_excuse_requests_reason_nonblank" CHECK (length(btrim("reason")) > 0),
	CONSTRAINT "attendance_excuse_requests_category5k_consistent" CHECK (("excuse_kind" = 'ABSENT_5K' AND "category_5k" IS NOT NULL AND length(btrim("category_5k")) > 0) OR ("excuse_kind" <> 'ABSENT_5K' AND "category_5k" IS NULL)),
	CONSTRAINT "attendance_excuse_requests_review_consistent" CHECK (("status" = 'PENDING' AND "reviewed_by_user_id" IS NULL AND "reviewed_at" IS NULL) OR ("status" IN ('APPROVED', 'REJECTED') AND "reviewed_by_user_id" IS NOT NULL AND "reviewed_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "attendance_excuse_requests" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "committee_position_catalog" (
	"code" text PRIMARY KEY,
	"label" text NOT NULL,
	"evaluation_scope" text DEFAULT 'PEER_DIVISION' NOT NULL,
	"sort_order" integer DEFAULT 100 NOT NULL,
	"is_system_default" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "committee_position_catalog_code_valid" CHECK ("code" ~ '^[A-Z0-9_]{2,32}$'),
	CONSTRAINT "committee_position_catalog_label_nonblank" CHECK (length(btrim("label")) > 0),
	CONSTRAINT "committee_position_catalog_scope_valid" CHECK ("evaluation_scope" IN ('ALL_COMMITTEE', 'OWN_DIVISION', 'PEER_DIVISION', 'NONE'))
);
--> statement-breakpoint
ALTER TABLE "committee_position_catalog" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "evaluation_sheet_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"evaluation_period_id" uuid NOT NULL,
	"source_type" text NOT NULL,
	"cycle_number" integer DEFAULT 1 NOT NULL,
	"label" text NOT NULL,
	"spreadsheet_url" text NOT NULL,
	"spreadsheet_id" text NOT NULL,
	"sheet_gid" text,
	"column_mapping" jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_synced_at" timestamp with time zone,
	"last_sync_status" text DEFAULT 'NEVER' NOT NULL,
	"last_sync_summary" jsonb,
	"configured_by_user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "evaluation_sheet_sources_type_valid" CHECK ("source_type" IN ('SR_MABA', 'EXTERNAL_ASUS_DITMAWA')),
	CONSTRAINT "evaluation_sheet_sources_cycle_valid" CHECK ("cycle_number" >= 1),
	CONSTRAINT "evaluation_sheet_sources_text_nonblank" CHECK (length(btrim("label")) > 0 AND length(btrim("spreadsheet_url")) > 0 AND length(btrim("spreadsheet_id")) > 0),
	CONSTRAINT "evaluation_sheet_sources_sync_status_valid" CHECK ("last_sync_status" IN ('NEVER', 'SUCCESS', 'FAILED'))
);
--> statement-breakpoint
ALTER TABLE "evaluation_sheet_sources" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "is_manual_override" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "override_reason" text;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "entered_by_user_id" text;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "comment_moderation_status" text DEFAULT 'VISIBLE' NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "comment_moderated_by_user_id" text;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "comment_moderated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD COLUMN "comment_moderation_reason" text;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "is_manual_override" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "override_reason" text;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "entered_by_user_id" text;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "comment_moderation_status" text DEFAULT 'VISIBLE' NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "comment_moderated_by_user_id" text;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "comment_moderated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD COLUMN "comment_moderation_reason" text;--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD COLUMN "comment_moderation_status" text DEFAULT 'VISIBLE' NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD COLUMN "comment_moderated_by_user_id" text;--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD COLUMN "comment_moderated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD COLUMN "comment_moderation_reason" text;--> statement-breakpoint
ALTER TABLE "evaluation_gform_responses" ADD COLUMN "comment_moderation_status" text DEFAULT 'VISIBLE' NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_gform_responses" ADD COLUMN "comment_moderated_by_user_id" text;--> statement-breakpoint
ALTER TABLE "evaluation_gform_responses" ADD COLUMN "comment_moderated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "evaluation_gform_responses" ADD COLUMN "comment_moderation_reason" text;--> statement-breakpoint
ALTER TABLE "evaluation_period_events" ADD COLUMN "evaluation_closes_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "period_kind" text DEFAULT 'QUARTERLY' NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "quarter_number" integer;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "starts_on" date;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "ends_on" date;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "weights_config" jsonb DEFAULT '{"annual":0.25,"monthly":0.1,"weekly":0.1,"department":0.25,"gform":0.5}' NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD COLUMN "evaluator_rules_config" jsonb DEFAULT '{"allowPostDeadlinePartial":true,"committeePeerSameDivision":true,"kadivEvaluatesPeers":false,"custom5kCategories":["Kesehatan / Sakit","Keluarga / Kedukaan","Kuliah / Akademik","Kegiatan Kampus Resmi","Kondisi Darurat"]}' NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "activity_classification" text DEFAULT 'REGULAR_EVENT' NOT NULL;--> statement-breakpoint
CREATE INDEX "attendance_excuse_requests_event_status_idx" ON "attendance_excuse_requests" ("event_id","status");--> statement-breakpoint
CREATE INDEX "attendance_excuse_requests_user_time_idx" ON "attendance_excuse_requests" ("user_id","submitted_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "committee_position_catalog_active_sort_idx" ON "committee_position_catalog" ("is_active","sort_order");--> statement-breakpoint
CREATE INDEX "evaluation_sheet_sources_period_idx" ON "evaluation_sheet_sources" ("evaluation_period_id","source_type");--> statement-breakpoint
-- Seed default committee positions before migrating legacy codes and adding FK.
INSERT INTO "committee_position_catalog" ("code", "label", "evaluation_scope", "sort_order", "is_system_default", "is_active") VALUES
	('PIC', 'PIC / Ketua Pelaksana', 'ALL_COMMITTEE', 10, true, true),
	('KADIV', 'Kepala Divisi', 'OWN_DIVISION', 20, true, true),
	('SEKRE', 'Sekretaris', 'PEER_DIVISION', 30, true, true),
	('BENDAHARA', 'Bendahara', 'PEER_DIVISION', 40, true, true),
	('ANGGOTA', 'Anggota', 'PEER_DIVISION', 50, true, true)
ON CONFLICT ("code") DO NOTHING;--> statement-breakpoint
ALTER TABLE "committee_members" DROP CONSTRAINT "committee_members_position_code", ADD CONSTRAINT "committee_members_position_code" CHECK (length(btrim("position_code")) > 0);--> statement-breakpoint
ALTER TABLE "event_participants" DROP CONSTRAINT "event_participants_committee_snapshot", ADD CONSTRAINT "event_participants_committee_snapshot" CHECK (("snapshot_committee_division" IS NULL AND "snapshot_committee_position" IS NULL) OR ("snapshot_committee_division" IS NOT NULL AND length(btrim("snapshot_committee_division")) > 0 AND "snapshot_committee_position" IS NOT NULL AND "snapshot_committee_position" ~ '^[A-Z0-9_]{2,32}$'));--> statement-breakpoint
-- Migrate legacy committee position codes (KADEP -> KADIV, SEKDEP -> SEKRE, PIC1/PIC2/PJ -> PIC).
UPDATE "committee_members"
SET "position_code" = CASE "position_code"
	WHEN 'KADEP' THEN 'KADIV'
	WHEN 'SEKDEP' THEN 'SEKRE'
	WHEN 'PIC1' THEN 'PIC'
	WHEN 'PIC2' THEN 'PIC'
	WHEN 'PJ' THEN 'PIC'
	ELSE "position_code"
END
WHERE "position_code" IN ('KADEP', 'SEKDEP', 'PIC1', 'PIC2', 'PJ');--> statement-breakpoint
UPDATE "event_participants"
SET "snapshot_committee_position" = CASE "snapshot_committee_position"
	WHEN 'KADEP' THEN 'KADIV'
	WHEN 'SEKDEP' THEN 'SEKRE'
	WHEN 'PIC1' THEN 'PIC'
	WHEN 'PIC2' THEN 'PIC'
	WHEN 'PJ' THEN 'PIC'
	ELSE "snapshot_committee_position"
END
WHERE "snapshot_committee_position" IN ('KADEP', 'SEKDEP', 'PIC1', 'PIC2', 'PJ');--> statement-breakpoint
-- Backfill evaluation_periods date range from parent sr_periods when missing.
UPDATE "evaluation_periods" AS ep
SET "starts_on" = sp."starts_on", "ends_on" = sp."ends_on"
FROM "sr_periods" AS sp
WHERE sp."id" = ep."sr_period_id" AND (ep."starts_on" IS NULL OR ep."ends_on" IS NULL);--> statement-breakpoint
ALTER TABLE "attendance_excuse_requests" ADD CONSTRAINT "attendance_excuse_requests_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id");--> statement-breakpoint
ALTER TABLE "attendance_excuse_requests" ADD CONSTRAINT "attendance_excuse_requests_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "attendance_excuse_requests" ADD CONSTRAINT "attendance_excuse_requests_reviewed_by_user_id_user_id_fkey" FOREIGN KEY ("reviewed_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "committee_members" ADD CONSTRAINT "committee_members_aUhJDWRr3SH1_fkey" FOREIGN KEY ("position_code") REFERENCES "committee_position_catalog"("code");--> statement-breakpoint
ALTER TABLE "committee_position_catalog" ADD CONSTRAINT "committee_position_catalog_created_by_user_id_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD CONSTRAINT "evaluation_department_scores_entered_by_user_id_user_id_fkey" FOREIGN KEY ("entered_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_department_scores" ADD CONSTRAINT "evaluation_department_scores_zBk3JaPtuHWf_fkey" FOREIGN KEY ("comment_moderated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD CONSTRAINT "evaluation_event_scores_entered_by_user_id_user_id_fkey" FOREIGN KEY ("entered_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_event_scores" ADD CONSTRAINT "evaluation_event_scores_FkXfFBzNhIeB_fkey" FOREIGN KEY ("comment_moderated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_form_responses" ADD CONSTRAINT "evaluation_form_responses_WsI05wM9twIm_fkey" FOREIGN KEY ("comment_moderated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_gform_responses" ADD CONSTRAINT "evaluation_gform_responses_ZUPMJr9LpUi9_fkey" FOREIGN KEY ("comment_moderated_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_sheet_sources" ADD CONSTRAINT "evaluation_sheet_sources_fanuhquYuf0C_fkey" FOREIGN KEY ("evaluation_period_id") REFERENCES "evaluation_periods"("id");--> statement-breakpoint
ALTER TABLE "evaluation_sheet_sources" ADD CONSTRAINT "evaluation_sheet_sources_configured_by_user_id_user_id_fkey" FOREIGN KEY ("configured_by_user_id") REFERENCES "user"("id");--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD CONSTRAINT "evaluation_periods_kind_valid" CHECK ("period_kind" IN ('QUARTERLY', 'CUSTOM'));--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD CONSTRAINT "evaluation_periods_quarter_valid" CHECK ("quarter_number" IS NULL OR "quarter_number" BETWEEN 1 AND 12);--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD CONSTRAINT "evaluation_periods_date_range_valid" CHECK (("starts_on" IS NULL AND "ends_on" IS NULL) OR ("starts_on" IS NOT NULL AND "ends_on" IS NOT NULL AND "starts_on" <= "ends_on"));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_activity_classification" CHECK ("activity_classification" IN ('REGULAR_EVENT', 'RAPAT_ALL_PANITIA', 'RAPAT_DEPARTEMEN', 'SIDAK'));--> statement-breakpoint
ALTER TABLE "user_permission_grants" DROP CONSTRAINT "user_permission_grants_code_check", ADD CONSTRAINT "user_permission_grants_code_check" CHECK ("permission_code" IN ('ATTENDANCE_MANUAL_MANAGE', 'CLEAN_DORM_PERIOD_MANAGE', 'EVALUATION_MANUAL_MANAGE'));--> statement-breakpoint
ALTER TABLE "evaluation_attendance_fallbacks" DROP CONSTRAINT "evaluation_attendance_fallbacks_status_valid", ADD CONSTRAINT "evaluation_attendance_fallbacks_status_valid" CHECK ("attendance_status" IN ('HADIR_TEPAT_WAKTU', 'TERLAMBAT_DENGAN_IZIN', 'TERLAMBAT_TANPA_IZIN_MAX_15', 'TERLAMBAT_DENGAN_IZIN_LEBIH_15', 'TERLAMBAT_TANPA_IZIN_LEBIH_15', 'IZIN_5K', 'IZIN_DI_LUAR_5K', 'ALFA'));--> statement-breakpoint
ALTER TABLE "evaluation_audits" DROP CONSTRAINT "evaluation_audits_entity_valid", ADD CONSTRAINT "evaluation_audits_entity_valid" CHECK ("entity_type" IN ('PERIOD', 'PERIOD_EVENT', 'EVENT_SCORE', 'DEPARTMENT_SCORE', 'GFORM_IMPORT', 'ATTENDANCE_FALLBACK', 'POINT_TRANSACTION', 'FINALIZATION', 'FORM', 'FORM_RESPONSE', 'SHEET_SOURCE', 'POSITION_CATALOG', 'COMMENT_MODERATION', 'MANUAL_SCORE'));