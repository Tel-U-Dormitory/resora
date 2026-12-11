-- Pedoman §3: Wakil Kepala Divisi (WAKADIV) menilai anggota divisinya pada
-- event tahunan/bulanan dan tidak ikut menilai pada event mingguan.
-- Data-only and idempotent: an HCO-edited catalog row is never overwritten.
INSERT INTO "committee_position_catalog" ("code", "label", "evaluation_scope", "sort_order", "is_system_default", "is_active") VALUES
	('WAKADIV', 'Wakil Kepala Divisi', 'OWN_DIVISION', 25, true, true)
ON CONFLICT ("code") DO NOTHING;
