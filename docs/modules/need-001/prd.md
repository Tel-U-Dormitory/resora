# Product Requirements Document — NEED-001 / Events, Attendance, Committee, Broadcast & Activity Registration

**Document type:** Module PRD — NEED-001, Events, Attendance, Committee, Broadcast and Activity Registration  
**Version:** 0.3.2 — Phase 0 reconciliation (2026-12-15)  
**Product:** RESORA (working name)  
**Owner and final prioritization/release approver:** Project Manager, RnD Senior Residents  
**Status:** Working module baseline; approved requirements and historical records retained. Current code observations refer to `main@4b8dea71d99b60d250ec24f06856e60656f5c046`. The [Master PRD](../../prd.md) and [Identity PRD](../identity/prd.md) govern current cross-module policy; older duplicated system-wide sections below are historical where superseded. Code presence is not runtime, migration, UAT or release evidence.

> **Document boundary:** This PRD answers **what RESORA must do, for whom, under whose authority, and in what delivery scope**. Detailed folder structures, code boundaries, API patterns, transaction design, schema constraints, and environments belong in [Technical Architecture](../../architecture.md). Detailed business workflows and test cases belong in each module PRD and acceptance-test specification.

**SA-01 PM decision (2026-10-13):** An active, eligible SR with an explicit database SUPERADMIN grant has all existing cross-department operational and system-administration permissions. This supersedes earlier no-operational-bypass clauses, including dated Phase 4 notes. No privilege is inferred from department/position; authentication, mandatory password change, valid assignment, resource lifecycle, invitation/target eligibility, integrity and audit still apply. Existing department policies remain unchanged for users without the grant.

**SA-03 final PM decision:** The first SUPERADMIN is a newly bootstrapped dedicated `SYSTEM_ADMIN`, never an elevated existing SR or a fabricated SR assignment. Login accepts SR NIM or administrative username through the same Better Auth flow. Both require active identity; SYSTEM_ADMIN additionally requires a current explicit SUPERADMIN grant and mandatory password change. SYSTEM_ADMIN has cross-department operational/admin permissions but is excluded from SR roster, attendance targets, QR check-in and own SR history. Explicit valid SR SUPERADMIN grants retain SA-01 behavior. Earlier SR-only login/first-admin assumptions are superseded; Production bootstrap still requires separate approval.

**PM password-policy update (2026-10-14):** Regular SR, including HCO/KADEP/INTI, can enter the dashboard and use their authorized features with initial credentials. Password rotation is voluntary through Profile. Mandatory first-password-change applies only to SYSTEM_ADMIN and SR with an explicit SUPERADMIN grant. This supersedes earlier blanket SR first-login requirements below; activation, valid assignment, live privileges and all business/audit checks remain. Provisioning still sets `must_change_password=true`; the flag is retained until successful rotation, without bulk updates. Server-derived `requiresPasswordChange` controls access/redirects separately from the stored flag.

**PM decision (2026-12-15):** dedicated SYSTEM_ADMIN with valid explicit SUPERADMIN privilege has full administrative access across modules/departments, including registration. Administrative scope must not require or fabricate SR/DT assignments, participant registrations or attendance. Retain resource ownership, lifecycle, audit, eligibility, maker-checker and integrity checks. PM-06 retains regular SR/DT/KADEP menu placeholders; the dedicated administrator requires a functional management entry. See §6.2 and Phase 0 reconciliation notes below.

**Current password gate:** the 2026-10-14 decision supersedes mandatory first-login rotation for ordinary SR. Code also requires rotation when `passwordResetRequired` is true, or when `mustChangePassword` is true for SYSTEM_ADMIN, DITMAWA or SUPERADMIN. The 2026-10-19 reset rule remains valid. Ordinary SR initial-credential UI wording needs alignment; no new password policy is invented.

## 1. Product overview and objectives

RESORA is an integrated digital platform for operations and services related to the Telkom University dormitory and Senior Residents (SR). Its candidate domains include internal SR attendance, student activities, inspections, resident services, SR performance, inventory, content/CoD, feedback, and analytics. The approved application hostname is `resora.telkomdormitory.com`; the apex `telkomdormitory.com` is the landing page. Domain assignment does not prove deployment.

**Problems to address:** fragmented forms and spreadsheets, inconsistent operational records, limited traceability of changes and decisions, duplicate manual processes, and access to information that is not consistently controlled. The magnitude of each problem, numerical targets, and non-SR workflow details require validation by the respective domain owner.

**Product principles:** one coherent identity and permission model; modular ownership; reuse common capabilities rather than copying features; server-enforced authorization; privacy by design; explicit audit of sensitive mutations; independent scope and release acceptance **per NEED**, not a blanket release of every historical feature.

**Out of current commitment:** full deployment of all 12 NEEDs, institutional single sign-on/API integration, general non-SR student/staff logins (dedicated SYSTEM_ADMIN is explicitly approved by SA-03), analytics warehouse, and other features without approved module scope.

## 2. Governance and sources of truth

- The Project Manager (PM) sets sequencing, resolves cross-module conflicts, and approves release. Owners affected by a feature must validate their workflow, permissions, and data access before stakeholder UAT or rollout.
- The RESORA master workbook is the register of **NEED IDs, official FR IDs, priority labels, ownership, dependencies, and decisions**. The synchronized 2026-10-11 baseline has **12 NEEDs, FR-001–FR-134 (134 FRs), and 27 backlog items**. Historical priority/release labels do **not** automatically constitute approved MVP scope.
- This module PRD retains the historical product-wide context for traceability; the Master PRD governs current product-wide rules. Module-specific sections describe approved feature behavior; acceptance documents describe testable outcomes; Architecture describes technical realization; ADRs preserve decisions and rationale.
- Change control requires aligning the master FR, affected PRD, acceptance criteria, Architecture/data-model references, and ADR before development of the changed feature. Never use a stale module document to override a later explicit PM decision.

**Decision terminology**

| State | Meaning |
| --- | --- |
| **PM-confirmed** | Business rule approved by PM; does not mean implemented or signed off by domain owner. |
| **Proposed** | Technical approach or policy recommendation subject to review. |
| **Implemented** | Code or migration exists; no promise of end-to-end correctness. |
| **Validated** | Required tests/UAT have passed with recorded evidence. |
| **Released** | Deployment, operations and PM approval completed. |
| **TBD** | Must not be invented by the implementation team. |

## 3. Primary actors and permission model

| Primary actor | Role in RESORA | Login readiness |
| --- | --- | --- |
| `SR` | Senior Resident and internal operational departments | NIM/password implemented; active identity, assignment and tenure required. |
| `DT` | Dorm Team | Login and eligible membership flow implemented; participant registration/history available to eligible DT. |
| `MAHASISWA` | Student/dormitory user, including eligible new students | Required for NEED-007 later; login mechanism/provisioning not finalized. |
| `ASUS` | Dormitory operational/administrative stakeholder | Deferred. |
| `DITMAWA` | University administration stakeholder | Account and oversight flows implemented; not an ordinary participant. |
| `SYSTEM_ADMIN` | Dedicated administrator | Administrative username, live explicit SUPERADMIN and required password/session gates; not an SR/DT participant. |

A user has **exactly one primary actor**. Every SR has one department, one position/jabatan, and one building assignment. Departments include INTI plus the seven existing departments; see the canonical organization dictionary. `KADEP` is a position, not an actor; **Inti** means department `INTI`; executive positions belong only to INTI and non-INTI departments accept KADEP/SEKDEP/ANGGOTA. `SUPERADMIN` is an explicitly granted system privilege, **not** an actor or an automatic benefit of RnD membership. SA-03 adds the distinct primary actor `SYSTEM_ADMIN` for a new dedicated administrative account: no NIM/SR profile/organization assignment, and no SR participant rights. Only users granted that privilege may maintain SR department/position/building/active status, with audit. SA-01 grants eligible active SUPERADMIN cross-department operational access, including HCO/KADEP HCO and Adaptif policies; resource lifecycle, invitation/target validation and audit remain mandatory.

Backend authorization must verify active account, actor, department, relevant position, permission, and resource context on every protected action. Hiding a UI control is not access control.

## 4. Module ownership and responsibility boundaries

| Area | Business/data owner | Operational authority | Exclusions / guardrail |
| --- | --- | --- | --- |
| Core Identity / SR directory (`MOD-01`) | RnD with authoritative data source | Explicitly privileged administrators for SR assignments | Membership in RnD alone grants no `SUPERADMIN` rights. |
| Internal SR events and attendance (`NEED-001`, `MOD-03`) | **HCO** | Authorized active HCO members: create event, select audience, QR/session, geofence, recap/CSV | No general-student event attendance operations. |
| Manual insertion/correction for internal SR | **HCO** | **KADEP HCO, eligible SUPERADMIN, or eligible HCO with active `ATTENDANCE_MANUAL_MANAGE` grant**, mandatory reason and audit | Ordinary HCO without a grant and non-HCO without SUPERADMIN remain denied. Committee position is not authority. |
| General activity registration (`NEED-007`, `MOD-06`) | **Adaptif** (original general-student scope); owning department for current registration | Current code: eligible SR KADEP, own department. Approved PM-06: dedicated SYSTEM_ADMIN cross-department administration. | General student onboarding separate; current SR-KADEP-only gate is an implementation gap for SYSTEM_ADMIN. |
| General activity attendance (`NEED-007`, `MOD-03`) | **Adaptif** | **All authorized Adaptif operators**: configure location/radius, activate/close session, QR, manual insertion/correction | HCO has **no role** in these attendance sessions; KADEP status is not required for an authorized Adaptif operator. |
| SR KPI/performance (`NEED-005`, `MOD-07`) | HCO and SR leadership | Specific assessment permissions TBD | Attendance does not automatically determine KPI scoring. |

Attendance data has a **contextual owner** although its implementation is shared. Domain ownership is not interchangeable with technical custody by RnD.

## 5. Functional domains and delivery sequence

The following is the historical NEED registry from the earlier system-wide baseline, retained for traceability. Its delivery statements are historical, not the current status; see the Master PRD for the current cross-module inventory and §7 plus the Phase 0 notes for this module.

| NEED | Candidate capability | Initial owner | Historical scope/delivery statement |
| --- | --- | --- | --- |
| `NEED-001` | Digital attendance for **internal SR meetings/events** | HCO | **First implementation focus; PM-confirmed feature rules**, HCO UAT pending. |
| `NEED-002` | Resident inspection/sidak | Adaptif + Ditmawa | Further stakeholder validation. |
| `NEED-003` | SR inspection/sidak | HCO | Further stakeholder validation. |
| `NEED-004` | Room cleanliness checks | Adaptif + HCO | Further stakeholder validation. |
| `NEED-005` | SR KPI / 360 evaluation | HCO + leadership | Planned subsequent/parallel candidate; scoring and privacy rules TBD. |
| `NEED-006` | Facility complaints/incidents | Building SR + ASUS/HD | Not scheduled; handler/approval details TBD. |
| `NEED-007` | Activity events, registration, quotas and attendance | Adaptif | PM-confirmed registration and attendance rules; student login and Adaptif UAT pending. |
| `NEED-008` | Inventory | HCO | Not prioritized for current pilot. |
| `NEED-009` | CoD, content and communication | Akademik/Media | Ownership/workflow details require validation. |
| `NEED-010` | Feedback from residents/SR | TBD | Need discovery. |
| `NEED-011` | Cross-domain reporting/analytics/data warehouse | Multiple owners/RnD | Data contracts first; full warehouse deferred. |
| `NEED-012` | Dormitory public landing page | TBD | One platform; public subdomain design TBD. |

Core reusable capabilities include identity/RBAC, verified SR roster, notifications (TBD), attendance sessions/QR/geofencing, auditing and controlled exports. They do not constitute one mandatory product-wide MVP.

## 6. Shared attendance capabilities and business workflows

**Three distinct concepts:**

- **Event:** an activity, its owner, schedule and eligibility source.
- **Attendance session:** when and under which location/QR policy check-in is accepted. This is **not** an authentication/login session.
- **Attendance record:** a participant's actual recorded attendance for a particular session.

**Shared behavior:** backend authentication and eligibility checks, explicit session activation/closure, verifiable QR, geofence policy, duplicate-safe check-in, timing classification where applicable, immutable privileged audit, and reporting. **One attendance engine** serves NEED-001 and NEED-007 without granting HCO permission over Adaptif data or vice versa.

### 6.1 NEED-001 — internal SR attendance

HCO creates an internal event and constructs its audience in **composable “lego” fashion**: all active SR; one or more departments; all **KADEP across departments**; chosen individual members; or any combination. **Inti** selects department INTI; **Inti + KADEP** unions INTI with KADEP from the seven other departments. Group filters use UNION; explicit exclusion wins over inclusion. HCO may add or remove individuals from the **draft preview**, and a final deduplicated **participant snapshot** is stored atomically when the event is published. This invitation gives the SR the **right to check in**, not an automatic `PRESENT` record. Changing a user's later department/position does not rewrite the invitation history. The original ordinary-edit restriction remains; later audited advanced edit permits eligible SUPERADMIN to amend allowed published configuration/snapshot fields subject to lifecycle and audit policy. See the implemented frontend flow below.

Authorized HCO manages event, QR, radius, reporting and explicit closure. The initial NEED-001 event has **one attendance session**, distinct from event publication/schedule and login sessions. QR challenges belong to that session; shared attendance uniqueness is **`(session_id, user_id)`**. Explicit HCO event closure closes its session and invalidates the QR atomically. The historical Phase 4 foundation uses an internal-only UNIQUE NOT NULL session FK to Attendance-owned events. Create event/session atomically, session initially INACTIVE; publish does not activate it. There is no standalone close-session endpoint/UI. The original Phase 4 foundation deferred Activity binding; Activity registration now exists, but registration-to-attendance eligibility remains a separate verification gate. No universal shared registry is implied. Confirmed defaults and rules:

| Rule | NEED-001 baseline |
| --- | --- |
| QR | Static, unpredictable, session-bound with validated event/context association; default **6 hours from activation**, configurable, revocable/reissuable explicitly; no automatic rotation. |
| Geofence | HCO selects Dorm Hall (latitude **-6.9712891**, longitude **107.628339**) by default or places/drags a pin on the provided map; existing event coordinates are preserved when editing. HCO sets radius; **20 m default**, configurable. Backend calculates distance; browser GPS is untrusted. Runtime accepts accuracy <=40 m (one backend constant); ordinary editing freezes radius at publication; authorized audited advanced edit is a separate flow subject to its own lifecycle and integrity rules. |
| Check-in time | Scan allowed **before scheduled start and after scheduled end**, as long as session and QR are still active/valid. |
| Timing & excuses | `EARLY` before start; `ON_TIME` from start through start + grace **inclusive**; `LATE` afterward (**15-minute default grace**). Verified `attendance_excuse_requests` (`LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`) are managed by HCO in Kelola Event → Tab Kehadiran. Every excuse requires **at least one photo/video evidence file** (max 3) stored in private object storage; a link is optional extra evidence (see *Perizinan kehadiran dengan bukti*, 2026-12-11). |
| Manual entry / correction | **KADEP HCO, explicit eligible SUPERADMIN, or eligible HCO with an active `ATTENDANCE_MANUAL_MANAGE` grant**, mandatory reason, overridable effective `attendance_at`, immutable `recorded_at`, preserved original source and append-only before/after audit. |
| Presence | Record exists → `PRESENT`; missing record → `PENDING` until HCO explicitly closes event, then `ABSENT`. A missing record with a **pending or approved absence excuse** (`ABSENT_5K`/`ABSENT_NON_5K`) is reported as `EXCUSED` ("Izin"); late excuses and rejected excuses keep the base status. Expired QR/end of schedule alone does not close event. |
| Reports | HCO sees and exports **every invited SR**, including pending/absent; CSV required, XLSX optional; SR sees only own event/history. |

If location access is denied, inaccurate, or out of range, there is no automatic bypass; SR must contact KADEP HCO for auditable manual handling. Published events also support `visibility` (`VISIBLE`/`HIDDEN`/`ARCHIVED`), `attendanceScoringMode`, `activityClassification`, `organizationContext`/`committeeId`, and audited `EventEditAuditState` updates (`startsAt`, `endsAt`, `rosterCriteria`, `session`) when authorized.

The **official NEED-001 FR set** is `FR-086` (recap) and `FR-119–FR-130` (event, audience builder, snapshot, QR, check-in, geofence, manual, audit and CSV). Detailed scenarios: [NEED-001 PRD](prd.md) and [acceptance tests](acceptance-tests.md).

### 6.2 NEED-007 — Adaptif activity registration and attendance

**Historical NEED-007 baseline:** the original general-student/Adaptif requirements below are retained; they must not be read as evidence that registration-based attendance or general student login is already delivered.

Adaptif configures the event registration form with a **positive maximum capacity** or **unlimited** capacity. A successful registration immediately establishes attendance eligibility **while not cancelled**; there is **no confirmation/approval step required** for eligibility. When a limited-capacity event is full, new registrations are **rejected automatically**, not accepted into an implicit waitlist. A cancellation releases a slot for new applicants **if registration is still open**. Concurrent requests must not exceed capacity.

A participant (mahasiswa/maba, or another eligible RESORA user including SR) **must log in** and have an **active successful registration** to check in. Authorized **Adaptif** operators in the original general-activity scope set session location/radius and manage QR/session and manual insertion/correction, with mandatory reason and audit. HCO does not take part merely by virtue of department membership. Dedicated eligible SYSTEM_ADMIN retains administrative authority under the approved PM policy. Attendance uses **the same MOD-03 engine**, but eligibility comes from the **MOD-06 registration domain**, not an SR invitation snapshot. The exact student onboarding/login flow and module-wide event-creation permissions remain to be specified before NEED-007 release.

**Current implementation and approved PM-06 target:** department-owned management supports SR KADEP (frontend `registrationOperator`, backend `registrationDepartment`) within their own department. Dedicated SYSTEM_ADMIN must additionally manage all departments via explicit resource/target department, including configuration, sessions, lists and reports; no fake SR assignment or participant self-registration. The administrator entry must be usable while ordinary SR/DT and KADEP registration menu placeholders remain disabled. Self-register/cancel, history, quota and window are implemented for eligible SR/DT; waiting-list and reconfirmation flags and class/session configuration do not establish participant waiting-list, confirmation or session selection flows. Attendance integration and general student onboarding remain separate verification/delivery gates.

Applicable existing activity FRs include `FR-040`, `FR-042–FR-047`, with Adaptif-specific session/manual FRs `FR-133–FR-134`. NEED-007 is **not** implicitly included in the NEED-001 pilot deliverable.

## 7. Current delivery scope, milestones and implementation state

The earlier **2026-10-18** controlled pilot target is historical. The table below retains October phase evidence; it is not a current implementation inventory. See the Phase 0 reconciliation notes at the end of this document.

| Capability | Historical phase evidence | Gate recorded at that time |
| --- | --- | --- |
| Next.js/Express/tRPC monorepo and technical scaffold | Present in repository | Keep builds, lint/type-check and configuration stable. |
| PostgreSQL/Drizzle identity foundation | **Three reviewed migrations applied and verified on Supabase Development** (Phase 2A/2A.5/2A.6). | Do not modify applied identity migrations without reviewed follow-up migration. |
| Better Auth SR sign-in (NIM/password), active checks, no-public-signup and first-password-change enforcement | **Implemented; synthetic local HTTP/browser validation passed in Phase 2B** | Review [implementation evidence](resora-need-001-data-model.md#16-phase-2b-sr-authentication); pilot UAT still required. |
| Internal CSV SR provisioning | **Implemented/tested locally with synthetic data in Phase 2C** | Dry-run/apply, Better Auth hashing, private credentials export; real imports/distribution require approval. |
| Organization/RBAC foundation | **Phase 3 implemented/tested locally** | [Canonical 8/7/18 codes](resora-need-001-data-model.md#42-departments-positions-buildings--canonical-organization-dictionaries) and [authorization matrix](resora-need-001-data-model.md#8-server-side-authorization-phase-3); real resource checks belong to future endpoints. KADEP replaces KADIV without legacy mutation. |
| Email recovery/verification | **Pending** | Gmail SMTP and operational delivery are outside Phase 2C. |
| NEED-001 event, roster builder, attendance sessions, QR, geofence and reporting | **Phase 4/4.5 PM accepted; Phase 5/6 Development verified; Phase 7 quality review** | Event/session/QR/check-in implemented; Phase 5 applied by PM to Development and PostgreSQL verified with stated profile/mobile UAT limitations. Phase 6 manual/audit/recap/history/CSV migrated and verified on Development (17 PostgreSQL groups including five concurrency cases), with live-profile/role combinations and frontend/mobile UAT still pending. |
| NEED-007 student login, quotas, registration and Adaptif attendance | **PM-confirmed business rules, not delivered** | Separate module specification and Adaptif UAT. |
| Production VPS and full product release | **Planned, unverified** | Security, backup, deployment, operations and PM go/no-go. |

**No database migration or production action is authorized merely by this PRD.** Migration review and explicit approval are required; local disposable DB tests and Supabase Development must be clearly distinguished from production.

**Phase 5 PM decision (2026-10-12):** successful QR check-in stores one latitude/longitude/accuracy measurement as DOUBLE PRECISION on the attendance record. Failed scans and continuous location history are not stored. Explain this before GPS permission. Raw GPS is excluded from general responses, recaps and exports; dedicated audit access and retention require decisions before Production/real pilot. Manual attendance GPS is nullable. Initial maximum accuracy is 20 m, tunable to 30 m through one backend constant after UAT. **Current observation:** `MAX_GPS_ACCURACY_M = 40` in `check-in-policy.ts`, consistent with the November location-acquisition baseline and the 40 m rule in §6.1. This supersedes older 20/30 m accuracy text for documentation; event radius (default 20 m) is a separate strict distance check.

**Phase 6 historical decisions (authorization superseded by SA-01 and subsequent manual-attendance delegation):** KADEP HCO may insert/correct/audit attendance on PUBLISHED with INACTIVE/ACTIVE session or CLOSED/CLOSED, never DRAFT. Effective time must be <= server now and, for CLOSED, <= events.closed_at; CLOSED insertion requires explicit time. No scheduled-end cutoff or extra backdate window. Existing records of inactive historical invitees may be corrected, but new inactive/ineligible insertion is denied. Preserve original recorded_at, source, recorded_by_user_id, initial manual_reason and GPS; update only attendance_at/timing_class/updated_at and append mandatory-reason before/after audit atomically. Manual operations cannot reopen event/session/QR or change snapshots/frozen policy.

HCO recap/CSV starts from every invitation snapshot LEFT JOIN records by session/user. Base presence is derived PRESENT/PENDING/ABSENT, with missing time/timing/source/duration NULL. The later excuse workflow adds EXCUSED for pending/approved absence excuses as specified in §6.1; scoring consumes approved excuses only. Lateness is max(0, ceil(minutes after grace)), zero for EARLY/ON_TIME. Own history is session-user-only with bounded pagination, no arbitrary userId. UTF-8 CSV uses quoting/formula defense, an apostrophe text marker retaining NIM leading zeros without formulas, WIB timestamps and blank missing fields. No raw GPS, credentials or internal audit JSON. GPS/audit/export retention and export-access audit remain release decisions. See the canonical data model section 21 for implementation/verification limits.

## 8. Authentication, authorization and data governance

- Use Better Auth with Username Plugin for SR login via **NIM/password**. Preserve NIM formatting, including leading zeros; NIM is not a numerical counter.
- **Public account registration is prohibited** for the SR pilot. Privileged import/provisioning is based on a validated CSV with NIM, name, real email, department, position, building and active status, using a secure first-credential delivery process.
- Password change is voluntary for regular SR and mandatory for SYSTEM_ADMIN/explicit SR SUPERADMIN as specified above. Authenticated sessions, disabled-account rejection and password recovery using real email are required. SMTP sender display name is planned as **RnD SR XIV**; mail credentials remain server-side. Student identity/login needed for NEED-007 is a later separate readiness gate.
- Consent/privacy and data minimization govern personal identities and GPS; never expose password hashes, QR secrets, session tokens or raw GPS in general exports.
- Privileged changes (assignment, manual presensi, correction and relevant exports) must be traceable; the person who records/corrects and the effective attendance time are distinct facts.
- Business data ownership must be respected across modules even if technical administration of the database is centralized.

## 9. Non-functional requirements and minimum quality gates

| Quality area | Required behavior | Remaining acceptance target |
| --- | --- | --- |
| Security | Server-side RBAC/eligibility, TLS in production, secure session cookies, CSRF/CORS/trusted-origin policy, rate limiting, secret isolation | Security test plan and operational configuration pending. |
| Data integrity | Atomic event publication/snapshot, duplicate-safe attendance, quota reservation/cancellation, append-only correction audit | Concurrent integration tests with test database. |
| Privacy | Least privilege, no secrets or raw GPS in CSV, controlled access to high-sensitivity attendance and account data | Retention, legal notice and audit access TBD. |
| Reliability | Clear failures for revoked/expired QR, denied location, unavailable DB, and rejected registration | Error-case UAT and recovery targets TBD. |
| Accessibility | Mobile-first QR scan, permission prompts, error recovery, usable forms and keyboard access | Browser/mobile acceptance matrix TBD. |
| Performance | Arrival bursts and concurrent registrations must not corrupt data | Numeric latency/load objective TBD. |
| Observability | Health checks, structured backend errors, audit correlation and incident response | Logging, redaction and alerting policy TBD. |
| Maintainability | TypeScript strict, domain separation, tested services, repeatable reviewed Drizzle migrations, automated quality checks | CI/reviewer policy TBD. |
| Recoverability | Tested PostgreSQL backup/restore and reviewed migrations | Backup frequency, RPO/RTO, rollback/forward-fix strategy TBD. |

## 10. Product success metrics

For NEED-001, capture **invited SR count**, successful QR attendance, GPS failures, manual entry/correction counts, duplicate rejections, percent of missing/pending attendees at event close, and time needed to produce an accurate CSV. For NEED-007, later measure active registration count versus capacity, full-capacity rejections, cancellations/reopened slots, attendance eligibility failures and successful check-ins. Aggregates must not bypass authorization to individual records.

**No numerical target is yet approved**; PM and the corresponding owner establish targets and UAT sampling before release. KPI/character points must not automatically infer outcomes from attendance data without a separately approved policy.

## 11. High-level technical architecture and repository policy

RESORA follows a **TypeScript modular monolith** with Next.js frontend, Express backend (Bun runtime), tRPC boundary, Better Auth, PostgreSQL/Drizzle and shared packages. The **directory standard** is:

- **Frontend:** Next.js routing/layouts in `apps/web/src/app/`; **flat, feature-first, co-located** components, hooks, forms and integration in `apps/web/src/features/{domain}/` where actually needed.
- **Backend:** thin runtime in `apps/server/`; **one folder per domain**, with router/service/policy and optional repository or Zod schema files kept **directly in** `packages/api/src/modules/{domain}/` (no mandatory one-file layer subfolders).
- **Data and cross-cutting packages:** Better Auth in `packages/auth`, Drizzle schema/migrations in `packages/db`, reused UI primitives in `packages/ui`, and shared configuration in `packages/config`. Avoid creating abstractions or shared code before genuine reuse.

**This is a target development standard, not an assertion that all folders already exist.** Folder trees, import boundaries, dependency direction and conventions are specified in [Technical Architecture §3–5](../../architecture.md); the PRD does not maintain a per-file repository inventory.

## 12. Dependencies, risks and constraints

- **Identity readiness:** NEED-001 requires login, active SR status, approved organization assignments and roster, and correct HCO/KADEP/SUPERADMIN permissions before pilot UAT.
- **Cross-domain attendance:** MOD-03 consumes eligible SR snapshot for NEED-001 or valid MOD-06 registration for NEED-007. Sharing an engine **does not** share its operators.
- **GPS reliability:** browser location can be inaccurate or spoofed; particularly sensitive for short distances/indoor use. Manual fallback must remain auditable.
- **QR security:** static tokens can be forwarded; authenticated identity, server-side eligibility, session state and short expiry are mandatory checks.
- **Roster consistency:** snapshots prevent historical rewrites, but late participant changes after publication need a separate audited policy.
- **Timeline/team capacity:** implementation and real UAT cannot be inferred from an aspirational date or a complete PRD.
- **External dependencies:** official university API/SSO integration, initial roster source, mail delivery, VPS budget and operations remain separate readiness issues.

## 13. Acceptance, UAT and release governance

A NEED is ready for owner validation only when its official FRs map to verifiable test cases, negative permission tests pass, critical state transitions and concurrent operations are tested, data integrity is checked against the real user workflow, and privacy/security behavior is reviewed. A release additionally needs approved migration/recovery steps, backup/restore verification, operational ownership and PM sign-off.

**NEED-001 UAT** must cover HCO's combined participant builder and snapshot, QR validity and session activation, distance checks, start/grace timing boundaries, duplicate scans, inactive/not-invited SR, manual changes by KADEP HCO, eligible SUPERADMIN or eligible HCO with active delegated permission, rejection of other actors, mandatory audit, explicit closure, and CSV including non-attendees. **NEED-007** has an independent Adaptif acceptance gate for successful/uncancelled registrations, quota concurrency, returned slots, login, authorized Adaptif session control in the original general-activity scope, dedicated SYSTEM_ADMIN administrative access, and manual audit. Separately verify PM-06 cross-department registration management and negative authorization cases; do not treat participant registration as an administrative identity.

## 14. Requirements traceability and change control

**Canonical traceability:** `Stakeholder NEED → FR Master → module PRD → acceptance scenario → implementation/test → UAT evidence → release decision`.

When a rule changes: (1) record the PM/owner decision and affected NEED, (2) update existing FR rather than duplicating it where possible, (3) update any affected module PRD/acceptance tests, (4) update Architecture, data-model and ADR **if the solution boundary changed**, and (5) confirm old text is marked superseded or removed before handing over work. Do not delete a valid FR merely because the technical implementation is shared; use a correct `Related Module` and stakeholder-need mapping.

Official reference for SR attendance: **FR-086 and FR-119–FR-130**. Core dependencies: **FR-001, FR-094–FR-096, FR-101, FR-131–FR-132**. NEED-007 activity attendance: **FR-044–FR-047 and FR-133–FR-134**, alongside activity registration/quota FRs. Actual implementation progress is tracked separately from approval of these requirements.

## 15. Open decisions (do not infer answers)

1. **NEED-001:** ordinary publication freeze remains the default; authorized advanced edit exists. Remaining cancellation/reopen and other lifecycle amendments require explicit policy and verification. Do not infer broader permissions from advanced edit.
2. **Location and manual attendance:** permissible radius range, GPS retention and dedicated audit access, audit/export retention/access and export-access logging; Phase 6 effective-time bounds/lateness rounding confirmed.
3. **Identity:** complete real SR roster, secure first-credential handoff, operational password recovery/SMTP, and login/provisioning for mahasiswa/maba.
4. **Shared attendance architecture:** verify the registration-to-attendance eligibility contract and consistency against ADR 0006 and current implementation. Preserve exactly-one attendance session and its explicit lifecycle; registration classes/sessions are separate configuration concepts.
5. **NEED-007:** general-student onboarding, remaining activity-attendance integration and full module MVP/UAT remain separate. Current department-owned management and approved SYSTEM_ADMIN administrative access follow PM-06; capacity, cancellation and immediate eligibility are historical approved baseline rules. Participant waiting-list, reconfirmation and session selection are not delivered in the audited path.
6. **Product/release:** NFR numerical thresholds, privacy retention, physical hosting readiness, budgets, backup targets, UAT participants and release dates. Domain assignment is already decided.
7. **Other NEEDs:** domain-specific stakeholder workflows, permissions, scoring and data rights remain unapproved unless separately documented.

## 16. Document map and handover references

| Reference | Role |
| --- | --- |
| `docs/prd.md` | Master system-wide business/product baseline. |
| `docs/architecture.md` | Implementation architecture, target FE/BE folder conventions, data boundaries, environments. |
| `docs/modules/need-001/prd.md` | This module PRD; aligned to the Master PRD and approved PM decisions. |
| `docs/modules/need-001/acceptance-tests.md` | NEED-001 roster/session scenarios and historical identity test evidence; unbuilt domain scenarios await implementation/UAT. |
| `docs/modules/need-001/resora-need-001-data-model.md` | Canonical roster-builder and session-based domain proposal; Historical Phase 4 binding and later evolution; reconcile data model and registration-to-attendance contract during technical documentation review. |
| `docs/decisions/` | ADR and historical decisions; obsolete assumptions must be superseded explicitly. |
| `docs/setup.md` | Verified local setup and technical commands. |
| `AGENTS.md` | Repository assistant/developer instructions. |
| **RESORA MAIN DOCUMENT** | Official FR and NEED registry, ownership, product backlog and change notes. |

**Handover rule:** The PRD, detailed NEED PRD, Architecture, FR Master and acceptance tests must agree before beginning attendance-domain migrations or event feature implementation. A document update does not change source code or authorize deployment.

**Historical Phase 4 PM FINAL (2026-10-11; privilege restriction superseded by SA-01/SA-03; advanced edit and subsequent delivery recorded below):** roster/schedule and center/radius/late-grace/QR TTL are immutable after publication; only title/description may change. HCO manages internal events regardless of creator; non-HCO can view only published events inviting them. INTI and explicit SUPERADMIN grant no HCO operational bypass. No cancel/reopen/republish, scanner, attendance record or export is delivered in this phase.

### Approved administrator account lifecycle update (2026-10-19)

The administrator panel must search the complete SR account list immediately while typing and reuse a memory cache across navigation, with explicit refresh and invalidation on account changes. Logout/account changes clear cached personal data. Administrators may reset an SR password to a securely generated one-time-displayed temporary credential; all target sessions are revoked, reset actions are audited, and rotation after administrator reset is mandatory for all SR. This is an exception to the 2026-10-14 voluntary *initial* SR password policy. No plaintext password is persisted or audited.

Periods have a category/name, start date and inclusive end date in Asia/Jakarta (WIB). Administrators assign SR to one or more historical periods and can continue selected SR into a subsequent period using the same account/NIM. Extending a shared period's end date affects every member and requires a separate explicit action; shortening/removing periods or memberships is outside this update. Membership assignment is idempotent and audited. Manual account deactivation remains authoritative even after renewal.

SR without an assigned current period cannot use the application once tenure enforcement is released. Existing identities are preserved without guessed dates or automatic bulk assignment: an administrator must map the roster to approved periods before rollout. Future membership alone does not grant access before its start date. Expired accounts remain archived with their histories; assigning a current period restores tenure eligibility while preserving any manual deactivation. Dedicated SYSTEM_ADMIN has no SR period; SR with SUPERADMIN still follows SR tenure. Period administration and enforcement must be released together after roster mapping is planned.

After verifying correct credentials, expired SR login must show exactly **maaf periode jabatan anda telah purna**. Wrong credentials must keep the generic login denial. Sessions established before tenure expiry cannot continue using protected features after expiry; expired SR are excluded from new operational rosters and check-in/manual-insert targets. Historical event snapshots and attendance remain intact. Archive state follows period dates without deleting identity or changing the separate manual-active flag.


### Approved administrator management UX and archival (2026-10-19)

Period settings live in a separate **Periode menjabat** sidebar page. The workflow is: choose/create a destination period, select SR, review names and dates, then confirm. Extending an entire period uses its own modal with explicit scope. Historical memberships are retained.

The account directory exposes three icon actions with tooltip labels: **Edit**, **Hapus dan arsipkan**, and **Reset password**. Edit supports name, email, organization assignment and manual active status; NIM remains the login identity. Password reset uses a confirmation modal and a one-time credential display/copy step. All components follow the existing shadcn/ui theme, with Uiverse action styling adapted consistently.

The owner explicitly selected **deactivate and archive; preserve all history** for Hapus. No physical account deletion is performed. Archived accounts remain visible/filterable, cannot log in, and lose all existing sessions. Administrators may restore manual active status through Edit; SR access still requires a current period. Editing account data also ends the target's sessions and is audited with before/after metadata. Historical attendance snapshots, period history, credentials and existing audit records are retained. Dedicated SYSTEM_ADMIN is outside SR account edit/archive actions.

## Gallery / Files QR scan — approved scope (2026-11-16)

Self check-in accepts a QR image selected from the device gallery or Files, alongside the existing camera scanner. Images are decoded locally and are not uploaded or stored on the server. The picker accepts images up to 10 MB; unreadable/unsupported images, missing QR, empty files and larger files receive actionable errors. JPG/PNG are the recommended fallback when a device image format cannot be decoded. Selecting a file does not require camera access. GPS permission follows successful image decoding, with the existing privacy notice displayed before selection.

Both input methods use the existing signed QR, live location, authentication, invitation, session and duplicate checks. Photo metadata does not establish attendance location. Success is shown only after server confirmation. This scope does not change GPS accuracy/radius policy, guarantee a two-second scan, or establish an iPhone compatibility fix.

## Responsive scan and recovery — approved scope (2026-11-16)

Target at least 95% of scans to decode within three seconds once the camera/decoder is ready and a clear QR is visible anywhere in the camera preview (the focus box is guidance only). This is a device-UAT target, not a guarantee for permission prompts, camera startup, GPS acquisition or server processing. A successful decode immediately stops the camera and acknowledges only that the QR was read. Attendance success/duplicate results continue to require server confirmation. Competing scans remain locked for the entire GPS/request workflow, regardless of how long it takes.

A scan taking over three seconds offers positioning/light guidance, gallery selection and manual scanner restart without a page reload. A frozen preview or unresponsive decoder receives one automatic recovery attempt per user-started attempt; further failures expose manual restart instead of looping. Returning from another app gives the existing scanner time to resume. Network/internal-service failures after submission are reported as unconfirmed rather than asserting that no attendance exists, with an explicit retry through the existing server validity/duplicate checks. No persistent offline queue or backdated scan time is introduced; GPS/session/QR policy remains unchanged.

## iPhone location acquisition fixes (2026-11-17)

Location acquisition keeps the existing runtime accuracy ceiling of 40 m and strict event radius. A fresh reading at <=10 m accuracy can complete immediately; other acceptable readings receive up to three seconds for refinement, selecting the most accurate fresh original reading (newest on equal accuracy), never averaging coordinates or selecting proximity to the event. The overall acquisition deadline remains 20 seconds; cancellation/denial discards candidates and clears timers/watchers. This is an acquisition improvement, not an approval to widen geofences or a claim that all Apple-device failures are resolved. The earlier 20/30 m GPS accuracy text is historical; the reconciled current ceiling is 40 m, distinct from the event radius.

Pending location acquisition pauses when the document is hidden, discards its candidates and watcher, and allows one fresh acquisition window on return. Further interruptions require explicit retry; resolved pre-background positions are discarded before another scan. Out-of-radius failures retain the QR only in component memory for a fresh-location retry, with all server validity/eligibility checks repeated. Expired/revoked QR still requires rescanning. The error dialog distinguishes location causes and explains iPhone OS/browser/site permissions without claiming that the web app can detect Precise Location status.

A collapsed, copyable location diagnosis is available during acquisition and in result/error dialogs. It contains only fixed outcome codes and numeric accuracy/sample age/acquisition duration, plus server-derived distance/radius for authorized, valid-QR location failures. No raw coordinates, QR, account data, exception text or failed-location history is copied or persisted. Missing Clipboard permission falls back to manually selectable text. This diagnostic supports same-location iPhone/Android UAT; it is not an automatic eligibility override.

## User flow frontend terimplementasi — kegiatan, kepanitiaan, registrasi, absensi, dan broadcast (6 Desember 2026)

Bagian ini mencatat perilaku yang ditemukan pada kode frontend **snapshot historis `resora-v2` per 6 Desember 2026**, dengan anotasi Phase 0 terhadap repository `Tel-U-Dormitory/resora@4b8dea7`, terpisah dari persyaratan dan catatan historis di atas. Statusnya **terimplementasi berdasarkan penelusuran statis**, bukan hasil uji browser, UAT, atau bukti rilis. Flag izin dan status yang dikirim API mengendalikan visibilitas kontrol; penyembunyian kontrol bukan bukti otorisasi server. Alur baru atau berbeda dari kebutuhan lama di sini dicatat sebagai fakta implementasi, bukan persetujuan perubahan proses bisnis.

### Peta halaman, aktor, dan cakupan

| Area frontend | Titik masuk | Aktor/kondisi yang dipakai frontend |
| --- | --- | --- |
| Agenda kegiatan | `/events` | Pengguna yang lolos layout autentikasi; daftar biasa menyaring event `PUBLISHED` dan `VISIBLE`. |
| Kelola kegiatan SR | `/events?view=manage` | Flag `canManage` dari hasil daftar; tombol buat hanya muncul pada tampilan pengelola. |
| Kelola kegiatan DT | `/events?view=dt`, `/events/new?scope=dt` | `canManageDtEvents`; mode daftar membatasi `isDtScoped`; terhubung dengan portal `/dt`. |
| Detail dan editor | `/events/[eventId]`, `/events/new`, `/events/[eventId]/edit` | Hak kelola, mode advanced edit, undangan, dan hak melihat QR DT mengikuti hasil API. |
| Kepanitiaan | `/committees`, `/committees/[committeeId]` | Layout memerlukan `canManageCommittee`; jika tidak, kembali ke `/dashboard`; UUID detail tidak valid menghasilkan 404. |
| Pendaftaran departemen | `/events?view=registration`, `/events/new?registration=1`, `/events/[eventId]/registration` | Route aktif diakses langsung via URL; tombol menu **Kelola pendaftaran** pada sidebar saat ini dinonaktifkan (`disabled: true`, badge `"Segera hadir"`). Gate saat ini: SR KADEP eligible dalam departemen sendiri. Target PM-06: dedicated SYSTEM_ADMIN memiliki jalur administratif lintas departemen; gap kode belum diperbaiki. |
| Riwayat pendaftaran pribadi | `/events?view=registration-history[&registrationId=…]` | Route aktif diakses langsung via URL; tombol menu **Pendaftaran Event** pada sidebar SR/DT saat ini dinonaktifkan (`disabled: true`, badge `"Segera hadir"`). Route riwayat untuk SR/DT eligible, bukan SYSTEM_ADMIN. |
| Scan dan riwayat absensi | `/scan`, `/attendance/history` | Riwayat halaman khusus hanya SR/DT, aktor lain dialihkan ke `/profile`; akses shell scan tersedia mengikuti konteks akun. |
| Matriks poin absensi | `/penilaian?tab=points` | Tautan hanya dengan `canReadAttendancePoints`; URL lama `/events/points` memeriksa flag lalu redirect ke Penilaian. |
| Pengumuman | `/broadcasts`, `/broadcasts/history`, widget di Beranda | `canManageBroadcast` untuk buat; izin edit/arsip per item berasal dari API. Halaman aktif mengalihkan DT ke `/dt`; route riwayat tidak memiliki redirect DT yang sama. |

Semua route di atas berada pada layout autentikasi: tanpa sesi diarahkan ke `/login?reason=session`, sedangkan `requiresPasswordChange` mengarah ke `/change-password`. Guard tambahan dan hasil API tetap berlaku setelah halaman terbuka. Sumber: [layout terautentikasi](../../../apps/web/src/app/(authenticated)/layout.tsx), [route kegiatan](../../../apps/web/src/app/(authenticated)/events/page.tsx), [helper operator pendaftaran](../../../apps/web/src/features/event-registration/configuration-model.ts).

### Kegiatan — agenda dan pencarian

1. Pengguna membuka Kegiatan. Frontend memuat daftar melalui API Attendance, menampilkan skeleton saat permintaan awal, lalu menampilkan judul dan rentang jadwal setiap event. Pengguna biasa melihat kelompok **Sedang berlangsung**, **Akan datang**, dan **Sudah lewat**; urutan pertama berlangsung, berikutnya jadwal terdekat, terakhir kegiatan lampau terbaru. Pengelola mempertahankan urutan dari server.
2. Pengguna mengetik judul atau deskripsi pada pencarian. Filter dilakukan pada daftar yang dimuat, tanpa membedakan kapital; pergantian kata kunci mengembalikan halaman ke awal. Daftar dibagi 25 event per halaman. Tombol sebelumnya/berikutnya nonaktif pada batas halaman atau ketika sedang mengambil data.
3. Pengelola membuka mode `manage` atau `dt`; muncul status draft/publikasi/tutup, status visibilitas bila bukan visible, dan tombol **Buat event** atau **Buat absensi DT**. Superadmin pada tampilan pengelola dapat menyaring **Semua nonarsip**, **Ditampilkan**, **Disembunyikan**, atau **Diarsipkan**. Filter dikirim pada mode `manage`; mode DT menyaring tambahan `isDtScoped` dari hasil daftar nonarsip.
4. Pengguna menekan baris untuk membuka detail. Menu halaman dapat mengarah ke rekap poin, kelola pendaftaran, dan riwayat pendaftaran pribadi sesuai izin. Pencarian tanpa hasil menawarkan **Hapus pencarian**; kosong tanpa pencarian menjelaskan belum ada kegiatan/undangan atau belum ada yang cocok dengan visibilitas.
5. Permintaan gagal menampilkan pesan, **Coba kembali**, dan **Periksa sesi**. Ketika koneksi berhenti, halaman memperingatkan data lama mungkin belum terbaru. Saat placeholder/pengambilan daftar pengganti berlangsung, baris lama disembunyikan dan skeleton ditampilkan.

Sumber: [daftar kegiatan](../../../apps/web/src/features/events/event-list.tsx).

### Kegiatan — membuat draft dan mengatur peserta

1. Pengelola menekan **Buat event**. Frontend memuat directory kandidat; untuk edit juga mengambil detail event. Loading menampilkan skeleton formulir. Kegagalan memberi **Coba kembali** dan tautan kembali ke daftar/DT. Edit ditolak dengan pesan bila `canManage` tidak ada, atau event sudah bukan draft tanpa mode advanced edit.
2. Pengguna mengisi judul wajib (maksimal 200 karakter), deskripsi opsional (maksimal 5.000), waktu mulai dan selesai dalam WIB. Pilihan tanggal/waktu menampilkan rangkuman jadwal bila valid. Waktu selesai harus setelah mulai; tanggal tidak valid atau rentang terbalik ditunjukkan sebagai error form/field selesai.
3. Pengguna menentukan **Dorm Hall** atau **Pilih lokasi lain di peta**. Pilihan Dorm Hall mengembalikan titik baku. Pada lokasi khusus, pengguna klik/ketuk peta, menggeser pin, atau menggeser peta dengan keyboard lalu memilih titik tengah. Peta, radius, dan koordinat terpilih dapat dibuka/tutup melalui detail yang tersedia. Peta dimuat secara terpisah dengan pesan loading.
4. Pengguna mengisi radius check-in dalam meter (bilangan bulat 1–2.147.483.647). Bagian **Pengaturan kehadiran** dapat dibuka untuk toleransi telat (minimal 0) dan masa berlaku QR (minimal 1), keduanya bilangan bulat dengan batas maksimum yang sama. Nilai awal radius 20 m, toleransi 15 menit, QR 360 menit; ini konfigurasi awal form, bukan hasil pemeriksaan lokasi pengguna.
5. Pada peserta, pengguna memilih **Struktural SR** atau **Kepanitiaan Kegiatan**. Mengubah konteks mereset pilihan organisasi terkait. Mode SR menawarkan semua SR aktif, semua DT aktif, INTI, KADEP lintas departemen, gabungan INTI+KADEP, serta checklist departemen. Pilihan kelompok dapat disesuaikan dengan mencentang/menghapus centang individu.
6. Pada mode panitia, pengguna mencari kepanitiaan dan memilihnya dari daftar 20 per halaman. Daftar anggota dimuat sesudah pemilihan; anggota eligible menjadi dasar undangan otomatis. Tambahan individu dan pengecualian tetap dapat dipilih. Jika kepanitiaan/anggota gagal dimuat tersedia retry; penyimpanan memerlukan kepanitiaan terpilih dan detail anggotanya berhasil dimuat.
7. Pengguna mencari kandidat menurut nama/NIM, meninjau identitas organisasi dan penugasan panitia bila relevan, lalu mengubah checklist individu. Daftar kandidat ditampilkan 15 per halaman; jumlah kandidat, hasil pencarian, dan jumlah diundang selalu tersedia. Akun dengan assignment tidak valid dilaporkan sebagai jumlah yang dikecualikan; hasil pencarian kosong dijelaskan.
8. Mode **Buat absensi DT** membatasi pilihan kelompok pada semua DT aktif dan kandidat DT; konteks struktural/panitia dan kelompok SR tidak ditampilkan. Mode DT juga dipilih otomatis pada pembuatan biasa bila directory tidak memiliki kandidat SR.
9. Pengguna menekan **Simpan draft**. Validasi native HTML dan validasi rentang waktu dilakukan sebelum mutasi. Ringkasan error menerima fokus dan menawarkan **Perbaiki isian** untuk membuka bagian tertutup dan memfokuskan field terkait. Saat menyimpan seluruh fieldset/tombol dinonaktifkan dan klik ganda dikunci.
10. Berhasil menyimpan menghapus draft lokal, memperbarui query terkait, dan mengarahkan ke `/events/[eventId]`. Draft belum dipublikasikan. Bila simpan gagal, form tetap terbuka, isian dipertahankan dan pesan API ditampilkan; tombol dapat dipakai kembali.

**Pemulihan draft perangkat.** Pada pembuatan/edit draft biasa, perubahan disimpan ke `localStorage` setelah jeda 300 ms. Saat membuka kembali form, data lokal yang dapat dibaca dipulihkan otomatis dengan pesan **Draf di perangkat ini dipulihkan. Belum dikirim.** serta waktu penyimpanan. **Hapus draf** membuka konfirmasi inline; **Ya, hapus draf** membersihkan data lokal dan mengembalikan isian awal, sedangkan **Batal** mempertahankannya. Advanced edit tidak memakai penyimpanan draft lokal. Kegagalan/malformed storage diabaikan tanpa menghalangi pengisian. Draft event biasa memakai kunci event/new/new-DT; draft event pendaftaran dipisah menurut akun dan hanya memulihkan informasi/jadwal/konfigurasi pendaftaran, bukan lokasi/roster.

Sumber: [wrapper form](../../../apps/web/src/features/events/form/event-form.tsx), [editor dan submit](../../../apps/web/src/features/events/form/draft-editor.tsx), [state dan recovery](../../../apps/web/src/features/events/form/form-model.ts), [jadwal](../../../apps/web/src/features/events/form/schedule-fields.tsx), [lokasi dan absensi](../../../apps/web/src/features/events/form/session-fields.tsx), [pemilih peta](../../../apps/web/src/features/events/event-location-picker.tsx), [roster](../../../apps/web/src/features/events/form/roster-fields.tsx).

### Kegiatan — detail, preview, publikasi, dan edit

1. Pengguna membuka detail untuk melihat status event/visibilitas, konteks struktural atau nama panitia, judul, deskripsi, jadwal, status sesi, radius dan toleransi. **Aturan absensi** membuka bottom sheet berisi waktu mulai/selesai, radius, toleransi, TTL QR, dan pusat lokasi. **Lihat lokasi di peta** membuka Google Maps pada tab baru.
2. Peserta yang tidak mengelola dan memiliki `isInvited` melihat **Scan QR untuk check-in** menuju `/scan`, **Lihat riwayat kehadiran**, serta kartu ringkas **Perizinan Event** (tombol **Ajukan Izin** → modal `BottomSheet` dengan `InfoTip`) untuk mengirim atau memperbarui izin kehadiran. Event non-draft juga memasang kartu pendaftaran mandiri dan kartu evaluasi event ketika komponen/API terkait menyediakan data; alur evaluasi didokumentasikan di PRD Penilaian. Jika akses detail event gagal karena event sudah `CLOSED`, UI menyediakan tautan ke **Riwayat Kehadiran & Izin** (`/attendance/history`).
3. Pengelola draft melihat **Preview peserta** yang terbuka secara awal. Preview memuat kandidat terkini dari server; dapat dicari nama/NIM, dibuka/tutup, dan ditelusuri 15 per halaman. Pesan membedakan daftar kosong, hasil pencarian kosong, dan akun invalid yang dikecualikan. Kegagalan preview memiliki retry.
4. Pengelola dapat kembali **Edit draft** atau menekan **Publikasikan event**. Publikasi tidak membuka dialog konfirmasi tambahan. Tombol nonaktif selama aksi lain, saat preview loading/error, atau publikasi telah berhasil. Berhasil menampilkan toast dan memperbarui detail; sesi/QR harus diaktifkan terpisah. Undangan setelah publikasi ditampilkan sebagai snapshot, bukan preview kandidat terkini.
5. Pada event non-draft yang dapat dikelola, pengguna berpindah tab **Ringkasan**, **Kelola**, **Kehadiran**. Ringkasan memuat informasi kegiatan; Kelola memuat QR, informasi, penilaian kehadiran, undangan, administrasi/audit sesuai hak; Kehadiran memuat rekap. Peserta dan draft tidak memakai pemisahan tiga tab ini.
6. Pengelola biasa pada event published dapat mengubah judul/deskripsi melalui **Informasi event** → **Simpan perubahan**. Field wajib dan batas panjang mengikuti form; perubahan jadwal, lokasi dan peserta tidak tersedia melalui panel ini.
7. Jika API memberi `advancedEditMode`, tombol **Edit event (SUPERADMIN)** membuka editor dengan alasan administratif wajib (maksimal 2.000 karakter). `FULL` membuka informasi, jadwal, lokasi, dan peserta; `LIMITED` membuka informasi dan waktu selesai; `METADATA` hanya informasi. Mode/jabatan tidak ditebak dari tampilan akun. Untuk `METADATA`, frontend mengirim perubahan melalui cabang limited berisi judul/deskripsi/alasan tanpa perubahan waktu selesai.
8. Pada advanced edit, konteks organisasi/panitia tidak dapat diganti. Panitia published memakai snapshot peserta beku; keanggotaan panitia terbaru tidak otomatis disinkronkan. Pada struktural SR, daftar kandidat memakai akun aktif terkini dan perubahan kriteria memicu sinkronisasi saat disimpan, sedangkan snapshot peserta yang tetap diundang dipertahankan sesuai penjelasan UI.
9. Semua aksi detail dikunci satu per satu. Sukses memberi toast; kegagalan memberi toast dan pesan inline. Jika mutasi sudah berhasil tetapi refresh gagal, UI menyatakan tampilan belum diperbarui dan meminta muat ulang, bukan menganggap penyimpanan gagal. Detail awal yang gagal memiliki retry.

Sumber: [detail](../../../apps/web/src/features/events/detail/event-detail.tsx), [state aksi/detail](../../../apps/web/src/features/events/detail/detail-model.ts), [preview undangan](../../../apps/web/src/features/events/detail/invitations-panel.tsx), [metadata](../../../apps/web/src/features/events/detail/metadata-panel.tsx).

### Kegiatan — sesi dan QR kehadiran

1. Setelah publikasi, pengelola membuka tab **Kelola** → **QR kehadiran**. Sesi inactive menampilkan **Aktifkan sesi dan QR**; tombol tidak dapat dipakai jika event disembunyikan atau aksi lain berlangsung. Berhasil mengaktifkan mengambil QR dari server dan menampilkan statusnya.
2. Pada sesi active, QR diambil ulang setiap 15 detik ketika tidak ada aksi lain. Pengguna melihat gambar QR dan waktu berlaku. Bila respons menyediakan QR SR dan DT, kedua gambar ditampilkan terpisah dengan label aktor; bila hanya satu tersedia ditampilkan satu gambar. `canViewDtQr` memungkinkan tampilan QR DT baca-saja bagi pengguna yang bukan pengelola; tombol aktivasi, pembatalan, dan penerbitan tidak muncul.
3. Frontend membandingkan expiry dengan waktu saat ini; gambar hanya ditampilkan bila state active dan belum kedaluwarsa. QR yang kedaluwarsa/dibatalkan diberi status serta petunjuk menerbitkan QR baru. Loading dan kegagalan QR memiliki pesan tersendiri serta **Coba kembali**.
4. Pengelola menekan **Batalkan QR** → membaca konsekuensi → mengonfirmasi **Batalkan QR** atau **Batal**. Aksi hanya tersedia bila QR masih usable. Berhasil membatalkan mempertahankan event terbuka; QR lama tidak lagi ditampilkan sebagai usable.
5. Pengelola menekan **Terbitkan QR baru** saat QR lama tidak usable dan data QR sudah dimuat. Tombol dinonaktifkan bila QR masih berlaku, sedang loading, belum ada data, atau aksi lain berlangsung. Berhasil mengambil ulang QR dan menunjukkan notifikasi.
6. Pengelola menekan **Tutup event** → dialog menjelaskan sesi berakhir, QR dibatalkan dan event tidak bisa dibuka lagi → **Tutup event** atau **Batal**. Berhasil menampilkan status closed dan pesan sesi/QR berakhir; tidak ada tombol membuka ulang.

Sumber: [panel sesi](../../../apps/web/src/features/events/detail/session-panel.tsx), [konfirmasi](../../../apps/web/src/features/events/detail/event-confirmation.tsx), [detail dan penutupan](../../../apps/web/src/features/events/detail/event-detail.tsx).

### Kegiatan — klasifikasi poin, administrasi, dan audit

1. Pada panel **Penilaian Kehadiran**, pengguna melihat status **Belum diklasifikasikan**, **Masukkan dalam penilaian**, atau **Tidak dihitung dalam penilaian**. Hanya `canManageScoringMode` membuka pilihan dan **Simpan penilaian**. Pilihan kosong ditolak, pilihan yang sama tidak mengirim perubahan; keberhasilan memperbarui status dan memberi toast.
2. Pengguna yang mendapat objek `administration` melihat **Administrasi event**. Pilihan hanya berasal dari `visibilityActions` dan `canDeleteDraft` hasil API: sembunyikan, tampilkan kembali, arsipkan, pulihkan dari arsip, atau hapus draft permanen. Bila tidak ada opsi, UI menjelaskan sesi aktif/ketergantungan operasional yang membatasi tindakan.
3. Pengguna memilih tindakan, mengisi alasan wajib maksimal 2.000 karakter, lalu **Konfirmasi tindakan**. Dialog menjelaskan akibat tindakan. **Batal** membatalkan tanpa mutasi; konfirmasi menjalankan mutasi. Visibilitas tidak dipresentasikan sebagai perubahan status event/sesi/kehadiran. Hapus draft menjelaskan penghapusan permanen dengan bukti audit tetap disimpan; berhasil mengalihkan ke `/events?view=manage`.
4. **Lihat riwayat** baru memuat audit administratif saat bagian dibuka. Riwayat menampilkan tindakan, operator, waktu, alasan, before/after field, dan jumlah undangan ditambah/dikeluarkan bila tersedia. Halaman berisi maksimal 20 catatan; sebelumnya/berikutnya mengikuti `hasMore`. Kosong dan gagal memiliki pesan/retry.
5. Superadmin pada daftar pengelola dapat membuka **Lihat draft dihapus**. Data baru dimuat setelah dibuka; memuat judul, UUID event, jadwal, operator, waktu dan alasan penghapusan. Daftar 20 per halaman, kosong dan retry tersedia. Tidak ada aksi memulihkan draft terhapus; bagian ini bukti audit.

Sumber: [klasifikasi](../../../apps/web/src/features/events/detail/scoring-panel.tsx), [administrasi](../../../apps/web/src/features/events/detail/administration-panel.tsx), [audit dan draft dihapus](../../../apps/web/src/features/events/event-admin-history.tsx).

### Kepanitiaan — membuat, mengubah, mencari, dan menghapus

1. Operator berizin membuka **Kelola kepanitiaan**. Pencarian nama (maksimal 150 karakter) dikirim ke server dan mengembalikan halaman awal; setiap halaman 20 kepanitiaan. Baris menampilkan jumlah divisi/anggota dan membuka detail. Kosong menawarkan ubah/hapus pencarian atau **Tambah kepanitiaan**. Offline menampilkan petunjuk koneksi; loading/error memiliki skeleton/retry.
2. **Tambah kepanitiaan** membuka dialog nama wajib, non-whitespace (maksimal 150) dan deskripsi opsional (maksimal 2.000). **Simpan** mengirim data yang di-trim. **Batal**/tutup membatalkan sebelum penyimpanan. Sukses menutup dialog, memberi toast dan memperbarui daftar; tidak otomatis masuk ke detail yang baru dibuat.
3. Detail memiliki tab **Anggota** dan **Divisi**, deskripsi, jumlah masing-masing, serta menu **Edit kepanitiaan**, **Tambah divisi**, **Hapus kepanitiaan**. Edit membuka field awal, validasi sama dengan buat, lalu menyimpan. Hapus nonaktif bila masih ada divisi atau anggota; pada keadaan kosong membuka konfirmasi penghapusan permanen → **Ya, hapus kepanitiaan**; sukses kembali ke `/committees`.
4. Pada Divisi, **Tambah divisi** membuka nama wajib non-whitespace maksimal 150. Menu setiap divisi menawarkan **Ubah nama divisi** dan **Hapus divisi**. Hapus nonaktif saat divisi masih memiliki anggota, dan saat tersedia meminta **Ya, hapus divisi**. Tidak ada pemindahan otomatis anggota ketika menghapus.
5. Pada Anggota, operator mencari nama/NIM (maksimal 100), menyaring chip divisi bila terdapat lebih dari satu divisi, dan menelusuri 15 anggota per halaman. Mengubah pencarian/filter kembali ke halaman awal. Anggota ditandai SR/DT, divisi, jabatan, NIM, serta gedung DT bila tersedia. Anggota tidak eligible tetap terlihat dengan pesan dan **Edit penugasan** nonaktif.
6. Semua dialog panitia mengunci submit ganda, fieldset, Batal/tutup dan penutupan dialog selama penyimpanan. Error dipetakan antara lain duplikasi, data tidak ditemukan, tidak eligible, referensi dipakai, atau izin/sesi berubah; dialog tetap terbuka sehingga dapat diperbaiki/coba lagi. Sukses tidak dibalik menjadi gagal bila refresh query tidak berhasil.

### Kepanitiaan — tambah banyak anggota, penugasan, dan pengeluaran

1. Setelah ada divisi, **Tambah anggota** membuka dialog pencarian SR/DT aktif. Jika belum ada divisi, FAB mengarahkan pengguna menambah divisi dahulu. Pencarian baru berjalan pada minimal dua karakter dan menampilkan maksimal 20 hasil, bukan seluruh kandidat; pengguna diminta memperjelas kata kunci.
2. Operator mencentang beberapa kandidat; pilihan dipertahankan saat mengganti pencarian. Daftar terpilih menampilkan jumlah `x / 30` dan tombol **Batalkan** tiap orang. Maksimal 30 anggota per simpan; pilihan lain nonaktif saat batas tercapai, kandidat yang sama tidak ditambahkan dua kali. Kosong/gagal/offline memiliki pesan dan retry; pilihan yang sudah ada tetap berada di form yang terbuka.
3. Operator memilih satu divisi dan satu jabatan untuk seluruh pilihan lalu **Tambahkan x anggota**. Submit memeriksa 1–30 ID berbeda dan divisi/jabatan yang tersedia. Sukses menutup dialog dan memperbarui kepanitiaan. Jabatan panitia secara eksplisit tidak memberi hak akses sistem.
4. **Edit penugasan** pada anggota eligible membuka identitas tetap dan pilihan divisi/jabatan; simpan memperbarui assignment anggota tersebut. Identitas SR struktural tidak diedit melalui dialog ini.
5. **Keluarkan dari kepanitiaan** membuka konfirmasi nama/NIM/divisi → **Ya, keluarkan anggota** atau **Batal**. Sukses menghapus keanggotaan dari panitia dan memperbarui daftar; UI menjelaskan profil struktural tetap utuh. Tidak ada perpindahan departemen atau pencabutan akun melalui tindakan ini.

Sumber kedua flow panitia: [daftar](../../../apps/web/src/features/committee/committee-list.tsx), [dialog dan validasi field](../../../apps/web/src/features/committee/committee-dialog.tsx), [detail/divisi/anggota/bulk](../../../apps/web/src/features/committee/committee-detail.tsx), [pemetaan error](../../../apps/web/src/features/committee/committee-ui.ts), [guard panitia](../../../apps/web/src/app/(authenticated)/committees/layout.tsx).

### Pendaftaran — daftar pengelolaan dan membuat event

1. Pada kode saat ini, SR KADEP yang memenuhi helper route membuka `/events?view=registration` melalui URL langsung (menu reguler disabled). Target admin lintas departemen PM-06 belum diimplementasikan. Daftar khusus departemen memuat maksimal 20 event per halaman, judul, jadwal, status event, konfigurasi aktif/nonaktif, jadwal pendaftaran dan kuota. **Pengaturan pendaftaran** membuka `/events/[eventId]/registration`.
2. Jika akun/departemen respons berbeda dengan konteks halaman, data tidak ditampilkan dan pengguna diminta **Muat ulang halaman**. Akses ditolak menampilkan pesan tanpa tombol buat; error jaringan/offline memiliki retry. Data cache tidak ditampilkan sebagai hasil baru sebelum fetch setelah mount selesai.
3. **Buat event pendaftaran** membuka `/events/new?registration=1`. Form memakai informasi, jadwal dan lokasi/konfigurasi sesi seperti event, ditambah pengaturan pendaftaran; tidak menampilkan roster undangan manual. Default pengaturan pendaftaran aktif, tanpa jendela waktu, tanpa batas kuota.
4. Pengguna mengisi pengaturan dan **Simpan draft**. Data dibuat melalui API Activity, masih berupa draft, dengan toast berhasil; diarahkan ke halaman pengaturan event tersebut. Publikasi tetap aksi event tersendiri, bukan akibat menyalakan pendaftaran.

### Pendaftaran — konfigurasi kuota/jadwal dan kelas/sesi

1. Pengelola membuka pengaturan; halaman memuat ulang konfigurasi sesuai akun/departemen/event. **Aktifkan pendaftaran** mengubah enabled; **Atur jadwal pendaftaran** membuka waktu buka/tutup WIB sampai detik. **Kuota pendaftaran** memilih tanpa batas atau terbatas, yang membuka jumlah maksimal peserta.
2. **Simpan konfigurasi** memvalidasi waktu valid dan waktu tutup setelah buka, kuota bilangan bulat 1–2.147.483.647, serta kuota tidak lebih kecil dari jumlah pendaftar aktif. Kesalahan tampil pada field dan fokus diarahkan ke field invalid pertama. Ketika menyimpan, kontrol dinonaktifkan dan submit ganda dikunci.
3. Kapasitas terkonfirmasi menampilkan jumlah pendaftar/sisa slot atau tanpa batas; saat refresh tampil skeleton kapasitas. Bila refresh gagal setelah form terisi, isian dipertahankan dengan pesan. Konflik kapasitas dari server menandai field kuota dan mengambil ulang data terkini. Sukses memperbarui cache, membersihkan state edit dan memberi toast; gagal biasa memberi toast coba lagi. `NOT_FOUND` atau kehilangan izin mengganti form dengan pesan tidak tersedia/tidak berhak.
4. Jika respons menyediakan properti **Siapkan daftar tunggu** dan **Wajibkan konfirmasi ulang**, checkbox tersebut dapat disimpan. Konfirmasi ulang ditolak bila kuota tidak terbatas. **Batas implementasi:** copy UI menyebut pendaftaran waiting list dan konfirmasi oleh peserta belum tersedia; menyimpan flag bukan bukti dua flow peserta itu sudah berjalan.
5. Pada **Kelas dan sesi pendaftaran**, pengelola melihat daftar 20 per halaman, nama sesi dan kuota. Form **Tambah kelas atau sesi** memerlukan nama (maksimal 150), kuota boleh kosong untuk tanpa batas atau bilangan bulat positif valid.
6. **Ubah** pada sesi mengisi form dengan nama/kuota dan mengubah CTA menjadi **Simpan perubahan sesi**; **Batal** membersihkan edit. Simpan sukses mengosongkan form, memberi toast, dan refresh daftar; gagal mempertahankan form. Tidak ada tombol hapus sesi atau UI pemilihan sesi peserta pada kartu pendaftaran mandiri saat ini.

Sumber: [daftar departemen](../../../apps/web/src/features/event-registration/managed-registration-events.tsx), [pengaturan](../../../apps/web/src/features/event-registration/registration-settings.tsx), [field konfigurasi](../../../apps/web/src/features/event-registration/configuration-fields.tsx), [validasi konfigurasi](../../../apps/web/src/features/event-registration/configuration-model.ts), [kelas/sesi](../../../apps/web/src/features/event-registration/registration-sessions.tsx).

### Pendaftaran — peserta mendaftar dan membatalkan

1. Peserta membuka ringkasan event non-draft. Jika query status peserta berhasil dan memberikan data, kartu **Pendaftaran** menampilkan status, jumlah terdaftar, sisa kuota/tanpa batas, serta **Kuota & jadwal** yang membuka bottom sheet rentang waktu pendaftaran. Query status yang pending/error/tidak ada data saat ini membuat kartu tidak dirender; tidak ada pesan loading/retry lokal untuk kartu ini.
2. Pengguna yang `canRegister` dan belum terdaftar menekan **Daftar sekarang**. Tombol berubah **Mendaftarkan…** dan aksi daftar/batal dikunci selama mutasi. Sukses memberi toast, mengambil ulang query Activity, dan menampilkan **Kamu sudah terdaftar** beserta waktu pendaftaran.
3. Ketika tidak dapat mendaftar, status menjelaskan belum dibuka, ditutup/nonaktif, kuota penuh, atau akun tidak eligible. Pendaftaran mandiri dalam copy UI untuk SR/DT aktif. Tidak ada form akun mahasiswa umum atau input peserta eksternal pada kartu ini.
4. Peserta terdaftar yang `canCancel` menekan **Batalkan pendaftaran**. Bottom sheet menjelaskan slot akan dikembalikan dan bisa diambil orang lain. **Tidak** menutup tanpa perubahan; **Ya, batalkan** mengirim ID pendaftaran → loading **Membatalkan…** → sukses menutup sheet, memberi toast slot dikembalikan, dan memuat ulang status.
5. Error khusus menjelaskan kuota penuh, sudah terdaftar, pendaftaran belum/tidak dibuka atau akun tidak memenuhi syarat, batas pembatalan berakhir, atau tidak ada pendaftaran aktif. Status dibatalkan dapat kembali menawarkan daftar hanya bila API kembali memberi `canRegister`; frontend tidak menjamin ketersediaan slot.

Sumber: [kartu peserta dan pembatalan](../../../apps/web/src/features/event-registration/participant-registration-card.tsx).

### Pendaftaran — riwayat pribadi, rekap pengelola, dan CSV

1. Peserta memilih **Riwayat** atau **Riwayat pendaftaran saya**. Daftar 20 per halaman menampilkan judul kegiatan, waktu daftar/batal dan status. Menekan baris membuka detail dengan query `registrationId`; detail berisi deskripsi/jadwal event bila masih tersedia dan status pendaftaran. Bila event tidak tersedia, label pengganti dipakai; detail tidak menawarkan tombol mengubah/membatalkan pendaftaran.
2. Query pribadi memeriksa akun/ID hasil; data tidak ditampilkan saat refresh belum selesai, error atau offline. Loading, kosong, retry tersedia; detail tidak dapat diakses memberi pesan tanpa retry saat error izin/not-found/scope.
3. Pengelola membuka **Rekap pendaftaran** dari pengaturan (`?view=report`). Filter **Semua status**, **Terdaftar**, **Dibatalkan** mengembalikan halaman ke awal dan memuat 20 baris. Ringkasan jumlah aktif/dibatalkan tetap mencakup seluruh event; baris mengikuti filter dan menampilkan nama serta waktu daftar/batal.
4. **Unduh rekap CSV** mengekspor semua data yang mengikuti status terpilih, bukan hanya halaman yang tampil. Saat export, filter dikunci; hasil scope akun/departemen/event/status diperiksa sebelum file dibuat. Sukses memberi toast file disiapkan, terlalu besar memberi pesan khusus, kehilangan akses menyembunyikan rekap, dan error biasa dapat dicoba lagi. Permintaan export dibatalkan ketika komponen ditinggalkan.
5. UI rekap secara eksplisit menyatakan **data konfirmasi dan kehadiran belum tersedia** pada rekap pendaftaran. Rekap absensi event merupakan flow terpisah di tab Kehadiran.

Sumber: [riwayat dan detail pribadi](../../../apps/web/src/features/event-registration/registration-history.tsx), [rekap dan export](../../../apps/web/src/features/event-registration/registration-report.tsx), [route dan validasi ID](../../../apps/web/src/app/(authenticated)/events/page.tsx).

### Absensi — scan kamera, galeri, lokasi dan hasil

1. Pengguna membuka **Scan QR**. Komponen otomatis memulai kamera belakang sekali saat masuk route; tidak memerlukan tombol start awal. Kamera dan lokasi mensyaratkan secure context. Bersamaan menyiapkan kamera, frontend meminta pembacaan lokasi; UI memberi status **Menyiapkan kamera…** lalu petunjuk mengarahkan kamera ke QR.
2. Pengguna mengarahkan kamera ke QR. Jika hardware mendukung zoom, preset yang tersedia ditampilkan; pengguna memilih zoom, kontrol dikunci saat penyesuaian, dan kegagalan menawarkan mencoba lagi/dekatkan kamera. Tidak ada kontrol zoom palsu bila perangkat tidak mendukung.
3. Setelah QR terbaca, kamera berhenti dan callback ganda diabaikan. Token harus berawalan format RESORA dan panjang maksimal 256 karakter. UI dapat bergetar singkat hanya sebagai tanda QR terbaca; ini belum konfirmasi kehadiran. Status berubah **QR terbaca, menunggu lokasi…**, lalu **Menunggu konfirmasi server…**.
4. Lokasi yang diterima frontend harus fresh (maksimal 10 detik), koordinat valid, akurasi positif maksimal 40 m. Akuisisi berjalan maksimal 20 detik: sampel sangat akurat ≤10 m dapat dipakai langsung; sampel lainnya diberi waktu perbaikan hingga tiga detik dan dipilih berdasarkan akurasi, bukan jarak ke event. Radius kegiatan tetap diperiksa melalui hasil server. Ketika berpindah aplikasi saat akuisisi, sampel dibuang; satu kesempatan akuisisi baru tersedia saat kembali, interupsi berikutnya meminta retry eksplisit.
5. Setelah lokasi tersedia, frontend mengirim token dan lokasi/akurasi melalui check-in. Hanya respons sukses server menghasilkan dialog **Check-in berhasil** atau **Kamu sudah melakukan check-in** (`ALREADY_CHECKED_IN`), nama event, waktu check-in dan ketepatan waktu, serta toast **Kehadiran terverifikasi**. Query kehadiran terkait diperbarui. Hasil sukses tidak direka dari decoding kamera.
6. Alternatif **Galeri** ditempatkan di **pojok kanan atas** overlay scanner; memilihnya menghentikan kamera dan membuka pemilih gambar/Files. File wajib gambar, tidak kosong, maksimal 10 MB. Gambar dibaca lokal lalu melewati flow lokasi dan server yang sama. Gambar invalid/terlalu besar/tidak terbaca atau tanpa QR memberi pesan dan dapat dipilih ulang; membatalkan pemilih tidak mencatat kehadiran. Galeri tidak melewati GPS, undangan, status sesi atau expiry QR.
7. Bar kontrol bawah memuat **Lokasi / Perbarui Lokasi** (kiri), **Memindai / Ulangi scan** (tengah), dan **Izin** (kanan) menuju `/attendance/history?mode=qr#izin`. Dalam mode Scan QR (`?mode=qr`), SR wajib memilih event yang masih berlangsung (`PUBLISHED` dan belum melewati `endsAt`).
8. Tombol kembali mengarah ke `/dashboard`, menghentikan kamera dan membatalkan akuisisi lokasi. Menutup dialog error/hasil memulai ulang kamera; karena itu dialog hasil bukan navigasi otomatis ke riwayat.

### Absensi — pemulihan kegagalan dan diagnosis

1. Izin kamera ditolak, kamera tidak tersedia, insecure context, stream berhenti, video/decoder tidak siap masing-masing memiliki pesan. Pemindai lambat menampilkan opsi **Ulangi scan**; preview/decoder macet memperoleh satu upaya restart otomatis per upaya pengguna, lalu kontrol restart manual untuk kegagalan berikutnya.
2. GPS ditolak ketika kamera terbuka memunculkan **Akses lokasi diperlukan** dan **Perbarui Lokasi**. Error lokasi lain menjelaskan timeout, tidak tersedia, akurasi belum cukup, interupsi, atau di luar radius. Bantuan iPhone menjelaskan pengaturan OS/browser/situs dan Precise Location tanpa menyatakan status izin presisi terdeteksi aplikasi.
3. Untuk error lokasi atau verifikasi yang belum terkonfirmasi, token QR dipertahankan hanya dalam memori komponen. **Perbarui Lokasi** / **Coba verifikasi lagi** mengambil lokasi baru dan mengirim ulang dengan validasi server yang sama, tanpa scan ulang. QR invalid, expired/revoked, aktor salah, tidak diundang, sesi inactive/closed, tidak eligible, password change atau sesi login berakhir mengikuti pesan spesifik dan umumnya memerlukan scan/aksi baru.
4. Putus koneksi atau internal error setelah submit diberi judul **Status kehadiran belum terkonfirmasi**, bukan kepastian tidak tercatat. Retry memakai pemeriksaan duplikasi server; frontend tidak membuat antrian offline atau check-in dengan waktu scan yang dibelakangkan.
5. Setelah QR pernah diproses, **Lihat diagnosis** menampilkan teks yang dapat disalin (otomatis terbuka pada error). Diagnosis berisi kode tetap, akurasi, umur sampel, durasi akuisisi, metadata perangkat/izin yang tersedia, dan jarak/radius bila hasil server menyediakannya. Tidak memuat koordinat mentah, token QR atau data akun. **Salin diagnosis** memberi status berhasil atau petunjuk seleksi/salin manual bila Clipboard tidak tersedia/ditolak.

Sumber kedua flow scanner: [scanner dan dialog](../../../apps/web/src/features/attendance/check-in-scanner.tsx), [kode error dan recovery](../../../apps/web/src/features/attendance/check-in-ui.ts), [pengambilan lokasi](../../../apps/web/src/features/attendance/check-in-location.ts), [diagnosis](../../../apps/web/src/features/attendance/check-in-diagnostics.ts).

### Absensi — rekap event, filter, CSV, input manual dan audit

1. Pengelola event non-draft membuka tab **Kehadiran**. Frontend mengambil rekap dan menampilkan konteks struktural/panitia, donut hadir/belum hadir/tidak hadir serta daftar seluruh undangan snapshot. Loading dan error/retry tersedia.
2. Pengguna mencari nama/NIM dan menyaring departemen atau divisi, jabatan, serta **Panitia/Non-Panitia/Undangan** pada konteks panitia. Pada mobile filter berada dalam bottom sheet dengan **Hapus** dan **Selesai**; perubahan langsung memengaruhi daftar, Selesai hanya menutup sheet. Reset umum juga menghapus pencarian. Daftar 15 per halaman; statistik tetap seluruh event, bukan hasil filter.
3. Setiap peserta memuat identitas, assignment snapshot (label jabatan kepanitiaan membaca `committee_position_catalog`, termasuk jabatan kustom HCO), status hadir, waktu WIB, ketepatan/telat, serta sumber QR/manual. Desktop memakai tabel, mobile daftar kartu. Kosong karena filter dijelaskan dan pagination mengikuti hasil.
4. Pengguna memilih **Export Semua Peserta** atau **Export Sesuai Filter**, lalu **Export CSV**. Jumlah perkiraan ditampilkan dari rekap yang dimuat; request export dikirim ke server dengan filter hanya pada opsi kedua. Loading mengunci export/filter, sukses memberi toast file disiapkan, gagal memberi toast dan membuka aksi kembali.
5. Bila API memberi `canManual`, peserta yang belum memiliki catatan menawarkan **Input manual**, yang sudah tercatat menawarkan **Koreksi**. Dialog memuat identitas, waktu efektif WIB dan alasan. Koreksi mengisi waktu awal; input baru pada event terbuka boleh mengosongkan waktu agar server menggunakan waktu saat pencatatan (tersedia tombol cepat **Gunakan waktu sekarang**), sedangkan koreksi atau event closed mewajibkan waktu dipilih. Alasan wajib non-whitespace dan maksimal 2.000 karakter.
6. Pengguna **Simpan** atau **Batal**. Selama simpan dialog tidak dapat dibatalkan/ditutup dan submit ganda dikunci. Error menjelaskan peserta sudah tercatat (gunakan koreksi), tidak aktif/eligible, tidak diundang, waktu wajib/masa depan/melewati penutupan, atau status event tidak mengizinkan. Sukses menutup dialog dan memberi toast kehadiran disimpan/diaudit. Refresh gagal memberi peringatan jangan mengulang penyimpanan.
7. **Audit** pada peserta yang memiliki attendance membuka dialog history: input manual/koreksi, operator, waktu, alasan, before/after, dan pagination 20 catatan mengikuti `nextOffset`. Kosong/error ditampilkan; dialog dapat ditutup. Tidak ada tombol menghapus catatan kehadiran pada rekap.
8. **Verifikasi Izin Kehadiran (HCO):** Pada tab **Kehadiran** di Kelola Event (`/events/[eventId]`), pengelola berizin (`canManageInternalEvent` atau `canManageManualAttendance`) melihat antrean pengajuan izin (`LATE_EXCUSED`, `ABSENT_5K`, `ABSENT_NON_5K`) untuk event tersebut dan memutuskan **Setujui** atau **Tolak** (satu-satunya tempat approval izin; tidak ada approval izin di modul Penilaian atau `/attendance/history`). Pada `/attendance/history`, SR melihat daftar riwayat kehadiran pribadi serta kartu ringkas **Perizinan Kehadiran** (tombol **Ajukan Izin** → modal `BottomSheet` dengan `InfoTip`); pengajuan pasca-event (`CLOSED` atau melewati `endsAt`) dibatasi khusus `ABSENT_5K` kategori darurat/kemalangan (`Kecelakaan / Kemalangan`, `Keluarga / Kedukaan`, `Kesehatan / Sakit`, `Kondisi Darurat`).

Sumber: [rekap, export, manual dan audit](../../../apps/web/src/features/attendance/event-recap.tsx), [pagination peserta](../../../apps/web/src/utils/participant-page.ts).

### Absensi — riwayat pribadi dan matriks poin

1. SR/DT membuka riwayat dari Profil atau `/attendance/history`. Daftar awal 25 kegiatan memuat status hadir/belum/tidak hadir dan waktu. **Muat lagi** mengambil halaman berikut sesuai `nextOffset`; kegagalan memuat tambahan mempertahankan baris yang sudah ada, sedangkan kegagalan refresh utama menyembunyikan cache lama dan menawarkan retry. Offline diberi banner bahwa data mungkin belum terbaru.
2. Menekan baris membuka bottom sheet detail status, check-in, ketepatan/telat, metode, jadwal serta status kegiatan. Kosong menjelaskan kegiatan yang mengundang pengguna akan muncul. Tidak ada pengubahan catatan pribadi dari sheet ini.
3. **Flow matriks historis (langkah 3–6):** Pengguna membuka `/penilaian?tab=points`; **pengelola rutin (`canManageRoutine`)** menekan **Matriks per kegiatan** untuk membuka komponen matriks Attendance, lalu memilih periode SR. Flag tautan `canReadAttendancePoints` sendiri tidak otomatis membuka matriks. Komponen matriks tidak otomatis memilih periode. Pergantian periode mereset pilihan event, pencarian, arsip dan halaman. Daftar periode/rekap memiliki loading/error/retry; periode atau anggota yang kosong dijelaskan. **Tutup matriks per kegiatan** menyembunyikan komponen kembali.
   **Temuan Phase 0:** `/events/points` sekarang hanya redirect ke `/penilaian?tab=points`. `penilaian/workspace.tsx` merender `PenilaianPointsPanel`, tetapi panel yang diperiksa tidak merender `PointsRecap` atau tombol Matriks per kegiatan. Panel menampilkan ringkasan `penilaian.attendancePointsSummary`; komponen Attendance `points-recap.tsx` dan API rekap tetap ada. Keterjangkauan flow matriks/filter/CSV dari UI aktif perlu audit Phase 1; jangan mengklaim alur berikut aktif atau menghapus requirement F3.
4. **Filter event** membuka sheet checkbox event. Default memilih event nonarsip yang disediakan server; **Tampilkan event yang diarsipkan** hanya membuka opsi arsip, tidak otomatis memilihnya. **Kosongkan** memilih nol event; **Reset default** mengembalikan pilihan draft default; **Terapkan filter** baru memperbarui matriks/CSV dan menutup sheet. Pilihan belum diterapkan ditandai eksplisit.
5. Pengguna dapat mencari NIM/nama, memakai pagination 15 SR dan berpindah **Ringkasan Kartu / Tabel Matriks** pada layar yang menyediakan switch. Tabel dapat digeser horizontal; identitas departemen/gedung adalah data kini sementara undangan/scoring mengikuti snapshot event. UI membedakan tidak diundang (`—`), tidak hadir pada event dinilai (`0`), dan penilaian belum lengkap; total parsial diberi peringatan belum final.
6. **Perbarui rekap** meminta data kembali. **Export CSV Semua SR** mengekspor seluruh anggota periode dengan event yang sudah diterapkan, terlepas pencarian/pagination layar. Saat export pilihan periode/event dikunci; sukses memberi toast, gagal memberi pesan. Nol event dipilih dijelaskan sebagai tidak ada event dihitung, bukan penilaian final.

Sumber: [riwayat pribadi](../../../apps/web/src/features/attendance/own-history.tsx), [pembuka matriks dan capability](../../../apps/web/src/features/penilaian/penilaian-points-panel.tsx), [matriks poin](../../../apps/web/src/features/attendance/points-recap.tsx), [redirect URL lama](../../../apps/web/src/app/(authenticated)/events/points/page.tsx). Matriks Attendance berbeda dari ringkasan poin, input nilai evaluasi, dan transaksi poin Penilaian. Keterjangkauan matriks di UI aktif belum terkonfirmasi pada jalur yang diaudit.

### Broadcast — membaca inbox, widget Beranda dan riwayat

1. Pengguna membuka **Inbox** (`/broadcasts`) untuk pengumuman aktif, atau **Riwayat pengumuman** untuk yang kedaluwarsa/diarsipkan. Tiap halaman berisi maksimal 10 item, judul, pengirim, waktu publikasi, cuplikan isi dan status riwayat. Memilih judul membuka dialog detail teks lengkap, pengirim, publikasi, expiry dan tanggal arsip bila tersedia.
2. Pencarian judul/isi/pengirim hanya mencakup maksimal 10 pengumuman pada halaman aktif, bukan seluruh server; petunjuk ini ada pada label bantuan. Pindah halaman menghapus pencarian. Kosong membedakan aktif/riwayat/tidak cocok; pencarian kosong menawarkan hapus kata kunci.
3. Widget **Pengumuman SR** di Beranda menampilkan tiga item teratas dalam tumpukan ringkas. Klik, Enter/Spasi pada kartu, atau tarik tumpukan membuka daftar; **Tampilkan 3 lainnya** menambah tiga sampai maksimal 50. **Tampilkan ringkas** mengembalikan tiga item; **Lihat Semua** menuju Inbox. **Baca selengkapnya** membuka dialog detail.
4. Link informasi tambahan hanya ditampilkan jika URL valid berprotokol HTTP(S) tanpa whitespace, dan dibuka pada tab baru. Tidak ada klaim pengiriman email/push, status sudah dibaca, atau lampiran file dari flow ini.
5. Loading menampilkan skeleton, error mempunyai **Coba kembali**, offline menyatakan data yang sudah dimuat mungkin belum terbaru. Dialog detail memuat data baru setelah dibuka, memiliki loading/error/retry dan dapat ditutup. Mode preview sintetis untuk non-production berbeda dari query live, tidak dijadikan bukti publikasi nyata.

### Broadcast — terbitkan, edit dan arsipkan

1. Pengelola dengan `canManageBroadcast` menekan **Buat pengumuman** dari Inbox/FAB, empty state atau tombol widget. Dialog berisi judul wajib non-whitespace maksimal 150, isi wajib maksimal 5.000 plain text, URL opsional maksimal 2.048, dan waktu berlaku hingga WIB opsional sampai detik.
2. **Terbitkan Pengumuman** memvalidasi input/URL dan tanggal. Jika expiry kosong, UI menjelaskan default tujuh hari; batas waktu maksimal tujuh hari sejak publikasi pertama diperiksa oleh layanan dan dipetakan menjadi pesan. Saat diproses, field dan Batal/tutup dikunci; sukses menutup, memberi toast, dan memperbarui daftar. Error mempertahankan isian dan menunjukkan toast yang sesuai.
3. Item aktif dengan `canEdit` menawarkan **Edit pengumuman** dari menu baris atau footer detail. Editor baru diinisialisasi setelah fetch sesudah pembukaan berhasil; perubahan isi mempertahankan waktu publikasi pertama dan tidak mengulang masa berlaku. Mengosongkan expiry saat edit mempertahankan expiry lama. **Simpan Perubahan** atau **Batal** mengakhiri flow sesuai pilihan.
4. Item aktif dengan `canArchive` menawarkan **Arsipkan**. Dialog menyebut judul, menjelaskan item hilang dari daftar aktif tetapi tetap pada riwayat dan tindakan tidak dapat dibatalkan. **Arsipkan Pengumuman** mengirim mutasi, **Batal** menutup tanpa perubahan. Sukses memuat ulang daftar dan memberi toast; tidak ada restore/hapus permanen di UI ini.
5. Jika status/izin berubah saat dialog terbuka, form menjadi tidak diperkenankan dengan pesan tutup dialog dan periksa akses/status. Error spesifik membedakan akses/ownership hilang, tidak ditemukan, sudah diarsipkan, kedaluwarsa, expiry tidak valid/melebihi tujuh hari, sesi berakhir, konflik atau isian invalid; error status tertentu juga merefresh query. Dialog pada riwayat bersifat baca-saja, tanpa edit/arsip.
6. Refresh query yang gagal sesudah mutasi selesai tidak mengubah hasil tulis menjadi error penyimpanan. Tidak ada penyimpanan draft lokal pengumuman dalam form saat ini; menutup sebelum submit membuang state dialog.

Sumber kedua flow Broadcast: [feed/widget/inbox](../../../apps/web/src/features/broadcast/broadcast-feed.tsx), [detail dan form](../../../apps/web/src/features/broadcast/broadcast-dialog.tsx), [validasi/error/link](../../../apps/web/src/features/broadcast/broadcast-ui.ts), [route aktif](../../../apps/web/src/app/(authenticated)/broadcasts/page.tsx), [route riwayat](../../../apps/web/src/app/(authenticated)/broadcasts/history/page.tsx).

### Batas verifikasi snapshot

- Penelusuran meliputi route, layout guard, handler, state UI, validasi frontend, query/mutasi dan tautan sumber; tidak menjalankan tindakan terhadap akun/data nyata.
- Tidak dilakukan browser, screenshot, pengujian perangkat/kamera/GPS, panggilan API, akses database, migrasi, seed atau deployment. Kebenaran runtime, penegakan izin server, download aktual, serta transisi serentak masih perlu verifikasi sesuai acceptance/UAT.
- Teks historis tentang mahasiswa umum, owner registrasi, policy akurasi lama, dan ruang lingkup rilis tetap dibaca sebagai kebutuhan/keputusan terdahulu; snapshot frontend ini tidak mengubahnya diam-diam. Fitur tanpa permukaan frontend (misalnya provisioning melalui alat operator), waiting list peserta, konfirmasi ulang peserta, pemilihan kelas oleh peserta, dan rekap konfirmasi/kehadiran pendaftaran tidak diklaim sebagai flow yang sudah tersedia.

## Perizinan kehadiran dengan bukti — approved scope (2026-12-11)

Disetujui PM pada 11 Desember 2026. Melengkapi aturan izin di [PRD Penilaian §4](../penilaian/prd.md); poin kehadiran tetap hanya memakai izin `APPROVED`.

| Aturan | Keputusan |
| --- | --- |
| Pemilihan event | Form izin di `/attendance/history` otomatis memilih **kegiatan terdekat berikutnya** (belum berakhir). Daftar event diurutkan: mendatang/berlangsung (terdekat dulu), lalu yang sudah berlalu (terbaru dulu), masing-masing dengan tanggal. |
| Label | Jenis izin dan kategori 5K **tidak** menampilkan detail poin. |
| Bukti wajib | Minimal **1**, maksimal **3** file foto (JPG/PNG/WebP) atau video (MP4/WebM/MOV). Tautan bukti tetap opsional sebagai tambahan. Video maksimal **60 detik**. |
| Penyimpanan | File diunggah langsung ke **bucket privat object storage (R2)** via signed PUT, lalu diverifikasi server (signature/struktur container, ukuran ≤ 15 MB) sebelum dipakai. Tidak pernah publik; dibaca lewat signed URL berumur pendek. |
| Kompresi | Perangkat pengguna mengompres sebelum unggah: foto → JPEG sisi terpanjang 1280 px, kualitas 0,7; video → sisi terpanjang 854 px (±480p), ±600 kbps video + 48 kbps audio. |
| Pemutaran video | Streaming progresif berbasis HTTP Range (206) seperti pengiriman bertahap YouTube: hanya header yang dimuat saat detail dibuka, potongan berikutnya diambil saat diputar/di-seek. Media hanya dimuat saat detail izin dibuka. |
| Rekap HCO | Di **Kelola Event → Tab Kehadiran**, peserta yang mengajukan izin langsung terlihat: status `Izin` (absensi) atau status dasar + penanda izin (terlambat/ditolak), donut menambah segmen **Izin**, dan HCO dapat membuka **detail izin** (jenis, kategori, alasan, bukti foto/video, catatan) serta Setujui/Tolak dari detail tersebut. |
| Akses | Detail izin hanya untuk pemilik izin dan peninjau yang sah sesuai policy HCO/SUPERADMIN (aturan akses verifikasi yang sama); peninjau tidak dapat memverifikasi izinnya sendiri. |
| Data lama | Izin yang diajukan sebelum aturan ini tetap sah tanpa file; detail menampilkan "tidak ada file bukti". Memperbarui izin wajib menyertakan bukti. |

**TBD:** pembersihan otomatis file bukti yang diunggah tetapi tidak pernah dikirim (yatim), serta masa retensi file bukti setelah periode penilaian final.

## Phase 0 — Rekonsiliasi current baseline (15 Desember 2026)

- **Ownership:** ADR 0006 memisahkan Attendance, Activity, Committee, Broadcast dan Identity; jangan menganggap duplikasi historis PRD utama sebagai aturan ownership baru. Rujuk implementation.md dan PRD utama untuk status lintas modul.
- **Attendance:** PM-07 menetapkan batas LATE 15 menit dihitung sejak akhir grace, bukan jam mulai. EARLY/ON_TIME 10/6; LATE ≤15 menit setelah grace dengan izin 8/4.8, tanpa izin 7/4.2; LATE >15 menit dengan izin 6/3.6, tanpa izin 5/3; ABSENT 5K approved 4/2.4, non-5K approved 3/1.8, alfa 0. Pending izin absensi boleh tampil EXCUSED pada recap, tetapi poin hanya memakai izin APPROVED. NOT_INVITED tidak memperoleh skor/maksimum; data tidak konsisten unscorable. `points-policy.ts` dan source test `points.test.ts` mendukung threshold aktual. Konfirmasi HCO tetap gate validasi.
- **Klasifikasi event:** `RAPAT_DEPARTEMEN` tidak dinilai; `RAPAT_ALL_PANITIA` dan `SIDAK` maksimum 10, event all-SR dengan roster persisted tanpa pengecualian maksimum 10, lainnya 6. Preserve aturan histori dan klasifikasi nullable/INCLUDED/EXCLUDED; evaluasi fallback dan penetapan Sidak perlu sinkron dengan PRD Penilaian.
- **Committee:** posisi kepanitiaan terpisah dari role sistem; `WAKADIV` ditambahkan melalui migration `20261211090000_committee_wakadiv_position` dengan scope OWN_DIVISION. Katalog posisi dan bulk add member tetap mengikuti policy HCO/SUPERADMIN. Kehadiran migration tidak membuktikan deployment.
- **Registration:** current management gate, target SYSTEM_ADMIN, dan keterbatasan fitur tercatat di §6.2. Acceptance Phase 1: administrator dapat memilih/menangani departemen sah tanpa assignment palsu; KADEP tetap own-department; aktor tanpa hak ditolak; lifecycle, quota, audit dan participant gates tetap berlaku; menu admin discoverable, menu reguler disabled. Source navigation tests sengaja mempertahankan placeholder.
- **Broadcast:** backend `canReadBroadcast` hanya SR eligible/SUPERADMIN; route `/broadcasts` mengalihkan DT ke `/dt`, sedangkan `/broadcasts/history` tidak. Catat inkonsistensi route guard untuk Phase 1 (bukan bukti data bocor); target kedua route mengikuti policy backend yang sama.
- **Recovery/release:** password recovery telah ada; SMTP delivery, current remote migrations and production status tidak diverifikasi. Tabel fase awal, `resora-v2` dan target pilot merupakan histori.
- **Open code findings:** CF-04 registration administrator gap; CF-05 attendance matrix entry-point/visibility (trace all callers and preserve F3); CF-06 Broadcast route guard inconsistency; CF-07 SR create-account wording vs approved voluntary first rotation. Code/source tests dibaca, tidak dijalankan. Tidak ada perubahan code, schema, permission atau environment.
