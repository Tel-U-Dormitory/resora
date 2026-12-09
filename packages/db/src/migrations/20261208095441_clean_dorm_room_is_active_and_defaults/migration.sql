ALTER TABLE "clean_dorm_rooms" ADD COLUMN IF NOT EXISTS "is_active" boolean DEFAULT true NOT NULL;
--> statement-breakpoint
INSERT INTO "clean_dorm_floors" ("building_id", "label")
SELECT b."id", f."label"
FROM "buildings" b
CROSS JOIN (VALUES ('Lantai 1'), ('Lantai 2'), ('Lantai 3'), ('Lantai 4')) AS f("label")
WHERE b."is_active" = true
ON CONFLICT ("building_id", "label") DO NOTHING;
--> statement-breakpoint
INSERT INTO "clean_dorm_rooms" ("floor_id", "label", "is_active")
SELECT fl."id", (floor_num * 100 + room_num)::text, true
FROM "clean_dorm_floors" fl
CROSS JOIN LATERAL (
	SELECT
		CASE fl."label"
			WHEN 'Lantai 1' THEN 1
			WHEN 'Lantai 2' THEN 2
			WHEN 'Lantai 3' THEN 3
			WHEN 'Lantai 4' THEN 4
			ELSE NULL
		END AS floor_num
) fn
CROSS JOIN LATERAL generate_series(
	1,
	CASE WHEN fn.floor_num = 1 THEN 22 ELSE 24 END
) AS room_num
WHERE fn.floor_num IS NOT NULL
ON CONFLICT ("floor_id", "label") DO NOTHING;
