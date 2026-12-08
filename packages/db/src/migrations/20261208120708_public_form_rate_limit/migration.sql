CREATE TABLE "public_form_rate_limits" (
	"kind" text,
	"client_key" text,
	"count" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "public_form_rate_limits_pkey" PRIMARY KEY("kind","client_key"),
	CONSTRAINT "public_form_rate_limits_kind" CHECK ("kind" IN ('read', 'submit')),
	CONSTRAINT "public_form_rate_limits_count" CHECK ("count" BETWEEN 1 AND 60)
);
--> statement-breakpoint
ALTER TABLE "public_form_rate_limits" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "public_form_rate_limits_expiry_idx" ON "public_form_rate_limits" ("kind","expires_at");
--> statement-breakpoint
REVOKE ALL ON TABLE public.public_form_rate_limits FROM PUBLIC;
--> statement-breakpoint
DO $$
DECLARE api_role text;
BEGIN
  FOREACH api_role IN ARRAY ARRAY['anon', 'authenticated', 'service_role']
  LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = api_role) THEN
      EXECUTE format('REVOKE ALL ON TABLE public.public_form_rate_limits FROM %I', api_role);
    END IF;
  END LOOP;
END $$;
