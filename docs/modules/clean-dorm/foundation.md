# Clean-Dorm foundation

Clean-Dorm implements the Phase 0 and Phase 1 scope of the PM-approved v1.0 baseline. The older NEED-004 entry in the RESORA PRD records the earlier discovery state. The feature starts from the `dev` integration commit `114ce5847a8c79f6a6f2ac0d4a5532f36a19560b`.

## Discovery and design

| Need | Repository evidence and decision |
| --- | --- |
| Active SR and building scope | `packages/auth/src/sr-access.ts` resolves current Identity and eligible SR tenure. `identity.public.ts` checks active operational assignments and supplies active building facts. Clean-Dorm uses these public operations and applies the live SR building ID to every inventory and target read. |
| Period management | Existing organization codes express Kadep Adaptif as `ADAPTIF` + `KADEP`. A current `CLEAN_DORM_PERIOD_MANAGE` grant in the Identity-owned `user_permission_grants` table authorizes other designated managers. The existing account-permission UI and mutation are specific to attendance. The Clean-Dorm grant issuer and provisioning workflow are TBD. The foundation can consume an explicitly provisioned grant and does not assign grants. |
| Room inventory | Identity owns `buildings`, and its `sr_profiles.building_id` identifies current placement. The integration branch has no floor or room master. Clean-Dorm owns floors and rooms keyed to Identity building UUIDs. Verified inventory source, stewardship and provisioning are rollout dependencies. The migration introduces empty inventory tables. |
| Period and coverage | The manager explicitly selects buildings at creation. Every registered room in those active buildings becomes a target in the same transaction as the period. Creation rejects selected buildings without registered rooms. Target rows capture stable room identity and the building, floor and room labels used at creation. Later master changes or period edits leave those rows intact. Applicable listing includes any period with a target in the caller's current building. |
| Transport and UI | The root tRPC router composes the module's public entry. Procedures reuse the session and password gates, Zod contracts and tRPC errors. Next.js uses the authenticated shell, desktop and mobile navigation, existing cards and forms, and account-keyed query caching. The manager route is available from the inspector workspace when authorized. |
| Storage | `packages/storage` already supplies private Cloudflare R2 operations and expiring download URLs. Violation uploads demonstrate domain-owned authorization and binding. Clean-Dorm attachment ownership and retention remain deferred. |
| Verification | Existing CI runs `pnpm run verify:pr` on PRs to `dev`, `staging` and `main`. Clean-Dorm adds offline authorization and validation tests and a guarded PostgreSQL suite, following existing repository test placement. |

## Period decisions

- Clean-Dorm period windows use timezone-aware timestamps. PostgreSQL statement time derives upcoming, open and ended states using a start-inclusive, end-exclusive interval. The management form displays and accepts WIB.
- Managers can create periods and edit their name and window. Edits use a version check to detect concurrent changes. Room coverage is fixed at creation. The API leaves period deletion and target reassignment undefined.
- Room targets have a unique period/room key and an index for building-scoped lookup. Floor names are unique within a building. Room names are unique within a floor. The migration enables RLS and removes direct Data API role grants for the new tables.
- The inspector endpoint counts target rooms. Completed and incomplete counts require finalized inspection data.

## Subsequent implementation

Implement reports against the unique period/room target. Keep draft ownership and finalization authorization in the backend. In the finalization transaction, lock and recheck Identity first, then lock the period and report. Check building placement and evaluate database time after lock waits. Enforce one finalized report per target with a partial unique index. Preserve the expiry rule when handling later period window changes. Keep assessment fields immutable after finalization and store follow-up changes independently. Use the four approved ratings and their arithmetic mean.

Use a Clean-Dorm-owned association for private attachment object keys. Issue short-lived access after validating the report owner or authorized Kadep Adaptif. Retention remains TBD. Derive later aggregate statistics and export from finalized reports joined to target coverage. Uninspected rooms contribute to coverage only.

## Requirements

| Status | Identifiers |
| --- | --- |
| Foundation implementation | FR-CLEAN-001, FR-CLEAN-003, FR-CLEAN-004 |
| Coverage foundation only | FR-CLEAN-017 |
| Active in v1.0 and scheduled for later implementation | FR-CLEAN-005, FR-CLEAN-006, FR-CLEAN-007, FR-CLEAN-008, FR-CLEAN-009, FR-CLEAN-010, FR-CLEAN-011, FR-CLEAN-012, FR-CLEAN-013, FR-CLEAN-014, FR-CLEAN-015, FR-CLEAN-016, FR-CLEAN-019 |
| Removed | FR-CLEAN-002 |
| Deferred | FR-CLEAN-018 |

## Local PostgreSQL verification

Use a dedicated empty loopback database named `resora_test_clean_dorm`. Set `RESORA_CLEAN_DORM_TEST_DB_URL` to its explicit host, port and test role. The suite checks the connected database before applying the full migration chain and writing synthetic fixtures. Run it with `bun --no-env-file test packages/api/src/modules/clean-dorm/tests/integration/clean-dorm.integration.test.ts`.
