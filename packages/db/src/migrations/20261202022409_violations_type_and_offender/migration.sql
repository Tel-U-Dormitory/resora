CREATE TABLE "violations_offenders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"code" text NOT NULL,
	"nim_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "violations_offenders_code_valid" CHECK ("code" ~ '^PLR-[0-9A-HJKMNP-TV-Z]{10}$'),
	CONSTRAINT "violations_offenders_nim_key_nonblank" CHECK (length(btrim("nim_key")) > 0)
);
--> statement-breakpoint
ALTER TABLE "violations_offenders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "violations_reports" ADD COLUMN "offender_id" uuid;--> statement-breakpoint
ALTER TABLE "violations_reports" ADD COLUMN "violation_type" text;--> statement-breakpoint
CREATE UNIQUE INDEX "violations_offenders_code_idx" ON "violations_offenders" ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "violations_offenders_nim_key_idx" ON "violations_offenders" ("nim_key");--> statement-breakpoint
CREATE INDEX "violations_reports_offender_idx" ON "violations_reports" ("offender_id");--> statement-breakpoint
CREATE INDEX "violations_reports_type_date_idx" ON "violations_reports" ("violation_type","incident_date");--> statement-breakpoint
-- Backfill (additive, no data loss). One offender per normalized NIM; the key must
-- match normalizeStudentNim() in violations.contracts.ts (NFKC, no whitespace, upper).
-- Reports recorded before categories existed get LAINNYA rather than a guessed type.
INSERT INTO "violations_offenders" ("code", "nim_key")
SELECT
	'PLR-' || (
		SELECT string_agg(substr('0123456789ABCDEFGHJKMNPQRSTVWXYZ', 1 + floor(random() * 32)::int, 1), '')
		FROM generate_series(1, 10)
		WHERE k.nim_key IS NOT NULL
	),
	k.nim_key
FROM (
	SELECT DISTINCT upper(regexp_replace(normalize("student_nim", NFKC), '\s+', '', 'g')) AS nim_key
	FROM "violations_reports"
) AS k;--> statement-breakpoint
UPDATE "violations_reports" AS r
SET "offender_id" = o."id", "violation_type" = 'LAINNYA'
FROM "violations_offenders" AS o
WHERE o."nim_key" = upper(regexp_replace(normalize(r."student_nim", NFKC), '\s+', '', 'g'));--> statement-breakpoint
ALTER TABLE "violations_reports" ALTER COLUMN "offender_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "violations_reports" ALTER COLUMN "violation_type" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "violations_reports" ADD CONSTRAINT "violations_reports_offender_id_violations_offenders_id_fkey" FOREIGN KEY ("offender_id") REFERENCES "violations_offenders"("id");--> statement-breakpoint
ALTER TABLE "violations_reports" ADD CONSTRAINT "violations_reports_violation_type_valid" CHECK ("violation_type" IN ('MEROKOK', 'MABUK', 'MENCURI', 'PULANG_MALAM', 'GADUH', 'LAINNYA'));