CREATE TABLE "activity_registration_configs" (
	"event_id" uuid PRIMARY KEY,
	"department_code" text NOT NULL,
	"enabled" boolean NOT NULL,
	"opens_at" timestamp with time zone,
	"closes_at" timestamp with time zone,
	"capacity" integer,
	CONSTRAINT "activity_registration_configs_capacity" CHECK ("capacity" > 0),
	CONSTRAINT "activity_registration_configs_window" CHECK (("opens_at" IS NULL AND "closes_at" IS NULL) OR ("opens_at" IS NOT NULL AND "closes_at" IS NOT NULL AND "opens_at" < "closes_at"))
);
--> statement-breakpoint
ALTER TABLE "activity_registration_configs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "activity_registration_configs_department_idx" ON "activity_registration_configs" ("department_code");--> statement-breakpoint
ALTER TABLE "activity_registration_configs" ADD CONSTRAINT "activity_registration_configs_event_id_events_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "activity_registration_configs" ADD CONSTRAINT "activity_registration_configs_Wv5G32tmUEFM_fkey" FOREIGN KEY ("department_code") REFERENCES "departments"("code");