ALTER TABLE "evaluation_gform_responses" ADD COLUMN "normalized_score" double precision GENERATED ALWAYS AS (total_score * 100.0 / (NULLIF(jsonb_array_length(answers), 0) * 5)) STORED NOT NULL;--> statement-breakpoint
ALTER TABLE "evaluation_gform_responses" DROP CONSTRAINT "evaluation_gform_responses_score_valid", ADD CONSTRAINT "evaluation_gform_responses_score_valid" CHECK (jsonb_array_length("answers") BETWEEN 1 AND 40 AND "total_score" BETWEEN jsonb_array_length("answers") AND jsonb_array_length("answers") * 5);--> statement-breakpoint
-- Existing snapshots averaged raw external totals of exactly 10 questions (max 50);
-- the old CHECK guaranteed that, so doubling puts them on the 0-100 scale.
UPDATE "evaluation_result_snapshots" SET "external_score_average" = "external_score_average" * 2 WHERE "external_score_average" IS NOT NULL;
