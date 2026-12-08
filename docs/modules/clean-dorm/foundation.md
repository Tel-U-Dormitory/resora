# Clean-Dorm foundation

Clean-Dorm implements the Phase 0 and Phase 1 scope of the PM-approved v1.0 baseline. The older NEED-004 entry in the RESORA PRD records the earlier discovery state. The feature starts from the `dev` integration commit `114ce5847a8c79f6a6f2ac0d4a5532f36a19560b`.

## Discovery and design

| Need | Repository evidence and decision |
| --- | --- |
| Active SR and building scope | `packages/auth/src/sr-access.ts` resolves current Identity and eligible SR tenure. `identity.public.ts` checks active operational assignments and supplies active building facts. Clean-Dorm uses these public operations and applies the live SR building ID to every inventory and target read. |
| Period management | Existing organization codes express Kadep Adaptif as `ADAPTIF` + `KADEP`. A current `CLEAN_DORM_PERIOD_MANAGE` grant in the Identity-owned `user_permission_grants` table authorizes other designated managers. The existing account-permission UI and mutation are specific to attendance. The Clean-Dorm grant issuer and provisioning workflow are TBD. The foundation can consume an explicitly provisioned grant and does not assign grants. |
| Room inventory | Identity owns `buildings`, and its `sr_profiles.building_id` identifies current placement. Clean-Dorm owns `clean_dorm_floors` and `clean_dorm_rooms` (`is_active` default `true`, nullable `inactive_reason`) keyed to Identity building UUIDs. SRs in the assigned building can initialize default 4-floor rooms (`initDefaultRooms`: Floor 1 `101–122`, Floors 2–4 `201–224`/`301–324`/`401–424`), create/rename rooms (`createRoom`, `updateRoom`), and toggle room active state with an optional deactivation reason (default `Staf`). |
| Period and coverage | The manager (Kadep Adaptif or eligible SUPERADMIN, or holder of `CLEAN_DORM_PERIOD_MANAGE`) explicitly selects buildings at creation. Every **active** room (`is_active = true`) in those active buildings becomes a target in the same transaction as the period. Creation rejects selected buildings without active rooms. Target rows capture stable room identity and the building, floor and room labels used at creation. Later master changes or period edits leave those rows intact. Applicable listing includes any period with a target in the caller's current building. |
| Transport and UI | The root tRPC router composes the module's public entry. Procedures reuse the session and password gates, Zod contracts and tRPC errors. Next.js uses the authenticated shell, desktop and mobile navigation, existing cards and forms, and account-keyed query caching. The manager route is available from the inspector workspace when authorized. |
| Storage | `packages/storage` supplies private Cloudflare R2 operations and expiring download URLs. Clean-Dorm owns `clean_dorm_upload_intents` and `clean_dorm_inspection_media` (`uploadIntent`, `completeUpload`) with server-side byte/MIME validation. |
| Verification | Existing CI runs `pnpm run verify:pr` on PRs to `dev`, `staging` and `main`. Clean-Dorm adds offline authorization and validation tests and a guarded PostgreSQL suite, following existing repository test placement. |

## Period decisions

- Clean-Dorm period windows use timezone-aware timestamps. PostgreSQL statement time derives upcoming, open and ended states using a start-inclusive, end-exclusive interval. The management form displays and accepts WIB.
- Managers can create periods and edit their name and window. Edits use a version check to detect concurrent changes. Room coverage is fixed at creation. The API leaves period deletion and target reassignment undefined.
- Room targets have a unique period/room key and an index for building-scoped lookup. Floor names are unique within a building. Room names are unique within a floor. The migration enables RLS and removes direct Data API role grants for the new tables.
- The inspector endpoint counts target rooms. Completed and incomplete counts require finalized inspection data.

## Finalization and media attachments (implemented)

See [Phase 2 inspection drafts](inspection-drafts.md) for draft ownership and ratings. Finalization (`finalizeInspection`), private attachment upload (`uploadIntent`, `completeUpload`), and one-finalized-report-per-target enforcement via partial unique index are implemented in `clean-dorm.service.ts` and `clean-dorm.router.ts`. Retention policy and export endpoints remain future work.

## Requirements

| Status | Identifiers |
| --- | --- |
| Foundation & room inventory | FR-CLEAN-001, FR-CLEAN-003, FR-CLEAN-004 |
| Coverage foundation | FR-CLEAN-017 |
| Inspection drafts, media & finalization (implemented) | FR-CLEAN-005, FR-CLEAN-006, FR-CLEAN-007, FR-CLEAN-008, FR-CLEAN-010 |
| Active in v1.0 and scheduled for later implementation | FR-CLEAN-009, FR-CLEAN-011, FR-CLEAN-012, FR-CLEAN-013, FR-CLEAN-014, FR-CLEAN-015, FR-CLEAN-016, FR-CLEAN-019 |
| Removed | FR-CLEAN-002 |
| Deferred | FR-CLEAN-018 |

## Local PostgreSQL verification

Use a dedicated empty loopback database named `resora_test_clean_dorm`. Set `RESORA_CLEAN_DORM_TEST_DB_URL` to its explicit host, port and test role. The suite checks the connected database before applying the full migration chain and writing synthetic fixtures. Run it with `bun --no-env-file test packages/api/src/modules/clean-dorm/tests/integration/clean-dorm.integration.test.ts`.
