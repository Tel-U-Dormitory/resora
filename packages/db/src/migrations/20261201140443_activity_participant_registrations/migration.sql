CREATE TABLE "activity_registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"event_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	"cancelled_at" timestamp with time zone,
	CONSTRAINT "activity_registrations_cancellation_time" CHECK ("cancelled_at" IS NULL OR "cancelled_at" >= "registered_at")
);
--> statement-breakpoint
ALTER TABLE "activity_registrations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE UNIQUE INDEX "activity_registrations_active_event_user_idx" ON "activity_registrations" ("event_id","user_id") WHERE "cancelled_at" IS NULL;--> statement-breakpoint
CREATE INDEX "activity_registrations_event_idx" ON "activity_registrations" ("event_id");--> statement-breakpoint
CREATE INDEX "activity_registrations_user_event_idx" ON "activity_registrations" ("user_id","event_id","registered_at");--> statement-breakpoint
ALTER TABLE "activity_registrations" ADD CONSTRAINT "activity_registrations_nsnk3AbSMiZC_fkey" FOREIGN KEY ("event_id") REFERENCES "activity_registration_configs"("event_id");--> statement-breakpoint
ALTER TABLE "activity_registrations" ADD CONSTRAINT "activity_registrations_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id");