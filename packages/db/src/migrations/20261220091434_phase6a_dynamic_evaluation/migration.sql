ALTER TABLE "evaluation_periods" ADD COLUMN "config_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_audits" ALTER COLUMN "actor_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_period_events" ALTER COLUMN "configured_by_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ALTER COLUMN "created_by_user_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_periods" ADD CONSTRAINT "evaluation_periods_config_version_valid" CHECK ("config_version" > 0);--> statement-breakpoint
ALTER TABLE "user_permission_grants" DROP CONSTRAINT "user_permission_grants_code_check", ADD CONSTRAINT "user_permission_grants_code_check" CHECK ("permission_code" IN ('ATTENDANCE_MANUAL_MANAGE', 'CLEAN_DORM_PERIOD_MANAGE', 'EVALUATION_MANUAL_MANAGE', 'EVALUATION_SETUP_MANAGE'));