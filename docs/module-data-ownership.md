# Data ownership

Physical tables, foreign keys, custom triggers and historical migrations remain
unchanged by ADR 0006. Logical ownership does not require a table/schema rename.
`packages/db` is the central Drizzle schema/migration composition root, not a
public data API for domain consumers.

| Owner | Tables / capabilities |
| --- | --- |
| Identity | user_profiles, sr_profiles, departments, positions, buildings, sr_periods, sr_period_memberships, system_privileges, user_permission_grants, account audit; Accounts/Provisioning are internal |
| Auth provider (Identity infrastructure) | user, account, session, verification, `password_reset_audit` and provider `rate_limit` |
| Events | events, event_participants, event_audit_logs, event_deletion_audits (defined in `schema/events.ts`) |
| Attendance | attendance_sessions, qr_challenges, attendance_records, attendance_audit_logs, attendance_excuse_requests, attendance_excuse_media, attendance_excuse_upload_intents (excuse evidence in private object storage) |
| Activity | activity_registration_configs, activity_registration_sessions, and activity_registrations (P2-01 configuration, class/session quotas, and participant history for existing Events records) |
| Committee | committees, committee_divisions, committee_members |
| Broadcast | broadcasts |
| Clean-Dorm | clean_dorm_floors, clean_dorm_rooms, clean_dorm_periods, clean_dorm_room_targets, clean_dorm_inspections, clean_dorm_media, clean_dorm_upload_intents |
| Pelanggaran | violations_reports, violations_audits, violations_upload_intents, violations_offenders (identitas pelanggar turunan per NIM ternormalisasi, bukan master mahasiswa) |
| CMS | cms_contents, cms_media, cms_upload_intents, cms_content_media, cms_public_renditions, cms_audits, CMS directory, structured pages, photo tour and editorial event/media tables (see [CMS implementation](modules/cms/implementation.md)) |
| Aspiration | aspirations, aspiration_notes, aspiration_audits, aspiration_submission_counters |
| Daily log (`daily-log`) | daily_logs, daily_log_media, daily_log_upload_intents, daily_log_notes, daily_log_audits |
| Penilaian | `evaluation_*` periods, linked events, scores, forms, responses, imports, attendance fallback, point transactions, snapshots and audits, plus `public_form_rate_limits` for anonymous form request quotas |
| Dashboard (`dashboard`) | No tables. Dedicated Ditmawa oversight aggregates source `.public` operations at request time. The general dashboard has its own personal and management views. |
| Manajemen DT (`dt`) | `dt_memberships`, `dt_assignment_histories`, `dt_audits` (periode, status keanggotaan, riwayat penugasan, dan audit append-only Dorm Team) |

Identity supplies minimal display names and active SR/building facts through its
server-only public operations for cross-domain audit and module composition.
Pelanggaran snapshots the confirmed building in its own report record, but does not
copy SR profiles, building catalogs, or RBAC grants into Pelanggaran tables.
Penilaian consumes Identity (live identity, SR tenure periods, and period rosters),
Events/Committee (published/closed event facts and participant snapshots), and
Attendance (primary attendance point records) exclusively through narrow server-only
`*.public.ts` operations; it must not query foreign domain tables directly.
An existing foreign key is not permission for a consumer to query the referenced
table. Each `schema/<owner>.ts` file defines only that owner's tables.

Upload intents and media are owner data: Clean-Dorm, Pelanggaran, CMS and Daily-log
each keep their own `*_upload_intents` and media/reference tables. They share
only the stateless verification pipeline in `packages/api/src/utils/uploaded-image.ts`,
not tables. The one sanctioned cross-owner read is authentication resolving an active DT
actor from `dt_memberships` ([ADR 0006](decisions/0006-modular-monolith.md#boundary-alignment-follow-up--2026-12-02)). Public operations accept an internal transaction and return materialized
DTOs; schemas/table objects and arbitrary query predicates are not public contracts.

No physical migration/backfill is required for this refactor. Preserve exactly-one
session and immutable-binding triggers, append-only audits and original-record
integrity. Historical migration SQL is never edited. Any future schema change must
be additive first, verify data and compatibility, and have its own reviewed rollout.
Remote execution remains separately authorized.

## Contract shape and command responsibilities

Event, Invitation, Session and audit facts are explicit domain DTOs, independent of
ORM inference. Their query/returning projections enumerate columns. A new schema
column does not automatically become an integration field. Committee position types
are defined by the domain contract, not inferred from a database table.

Owner commands guard their own lifecycle/destructive invariants (for example unused
visible draft deletion and INACTIVE session activation) under the existing locks.
Application workflows enforce permission/live Identity checks and compose related
owner operations in one transaction. A public operation is not a general CRUD API;
respect its documented lock/authorization prerequisites.

Private fixtures may access several owners to build synthetic test state. Production
imports of anything under test support are rejected by the boundary checker. See
[test placement and current structure](architecture.md#test-placement-and-navigation).
