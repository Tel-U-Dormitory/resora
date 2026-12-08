# Clean-Dorm Phase 2 inspection drafts

| Requirement | Implementation |
| --- | --- |
| FR-CLEAN-005 | Save an inspection draft for an applicable room target within the active SR's assigned building. |
| FR-CLEAN-006 | Rate toilet cleanliness, bedroom cleanliness, and room odor on the fixed integer scale from 1 to 5 (star selector). All three ratings start empty. The server returns the arithmetic mean once all three are present. |
| FR-CLEAN-007 | Save optional per-criterion descriptions (toilet, bedroom, odor) up to 2,000 characters each, plus resident conflict status (`Tidak` / `Iya`) and conflict description (required when `Iya` on finalization). |
| FR-CLEAN-008 | Upload private photo/video evidence (`image/jpeg`, `image/png`, `image/webp`, `video/mp4`, `video/webm`, `video/quicktime`, max 10 MB/file, max 2 files per section) via presigned object storage with server-side byte validation. Toilet and bedroom require at least 1 attachment on finalization; odor is optional. |
| FR-CLEAN-010 | Reopen and edit a saved draft as its active creator, in the currently assigned building, during the period window. A creator can still view a saved or finalized report after the period ends while eligible for that building. |

The report identity is a UUID. The composite `(period_id, room_id)` foreign key points to the existing room-target snapshot. The composite unique key adds `inspector_user_id`, so two inspectors in the same building can work independently. Three nullable integer rating columns (`bathroom`, `room`, `odor`) have a 1–5 database check. The database stores creation time, update time and the edit version. A nullable `finalized_at` marks finalized reports. Coverage counts still represent room targets and drafts do not count as completed inspections.

`cleanDorm.inspectionDraft` resolves the target and reads only the authenticated inspector's draft. `cleanDorm.saveInspectionDraft` uses a null version to create and the last saved version to edit. A stale version or a repeat create returns a conflict and the form offers to reload the saved draft. The transaction locks and validates Identity first, then share-locks the period against concurrent window edits. A transaction-scoped advisory lock serializes saves for the same inspector and target, including first saves with no row to lock. Existing drafts are row-locked. Tenure and the PostgreSQL statement-time window are checked after lock waits. The window is start-inclusive, end-exclusive. The database unique key provides an additional duplicate guard.

The inspection table uses RLS with no Data API policies. The migration revokes table privileges from `PUBLIC` and the `anon` and `authenticated` roles when present. Server operations enforce ownership and derive the inspector from the authenticated session. Finalization (`finalizeInspection`), final-report immutability, and limiting a room target to one finalized report are implemented in `clean-dorm.service.ts` and enforced via partial unique index.

## Local manual verification

From the repository root, preview the migration with `pnpm.cmd run db:migrate:local --check`. Before the first apply, expect **1 pending migration out of 29** at `127.0.0.1:5432/resora`. After explicit approval, run `pnpm.cmd run db:migrate:local --apply` and repeat the preview to confirm zero pending. Start web and server as described in the [Foundation UAT guide](local-uat.md). Use the existing synthetic accounts and private credentials.

1. Verify there is an open inspection period with targets for Building A. If none exists, use the Kadep fixture account to create a synthetic period in an approved local UAT run.
2. Sign in as `uat.clean.a`, open **Kebersihan Kamar**, select the applicable period, and open a room link under the target coverage. Confirm all ratings show **Belum dinilai**.
3. Select one rating, add an optional description, and save. Reopen the same room and confirm the values are restored and the score is unavailable.
4. Complete the remaining ratings with values that make the expected average easy to calculate. Save and check the displayed score. Switch to the Kadep account and confirm the same room starts with that account's own empty draft.
5. Sign in as `uat.clean.b` and verify Building A draft access is rejected. After an authorized local UAT period is expired, reopen an existing draft as its owner and confirm it is read-only.

Use the existing opt-in PostgreSQL integration suite for transactional draft and Foundation coverage. It checks a disposable `resora_test_clean_dorm` database before applying migrations and creating fixtures. Its server-side loopback requirement remains incompatible with the current Docker bridge setup. Keep the development database separate from that suite.
