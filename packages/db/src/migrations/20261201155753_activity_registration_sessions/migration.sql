CREATE TABLE "activity_registration_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"event_id" uuid NOT NULL,
	"name" text NOT NULL,
	"capacity" integer,
	CONSTRAINT "activity_registration_sessions_name" CHECK (char_length(trim("name")) BETWEEN 1 AND 150),
	CONSTRAINT "activity_registration_sessions_capacity" CHECK ("capacity" > 0)
);
--> statement-breakpoint
ALTER TABLE "activity_registration_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "activity_registration_sessions_event_idx" ON "activity_registration_sessions" ("event_id","id");--> statement-breakpoint
ALTER TABLE "activity_registration_sessions" ADD CONSTRAINT "activity_registration_sessions_LDapkuVDj18P_fkey" FOREIGN KEY ("event_id") REFERENCES "activity_registration_configs"("event_id") ON DELETE CASCADE;