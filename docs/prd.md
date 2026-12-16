# Product Requirements Document — RESORA

**Document type:** System-wide Product Requirements Document  
**Version:** 0.3.2 — Phase 0 reconciliation and PM decision baseline (2026-12-15)  
**Product:** RESORA (working name)  
**Owner and final prioritization/release approver:** Project Manager, RnD Senior Residents  
**Status:** Working product baseline; existing approved requirements retained. Current implementation observations are based on `Tel-U-Dormitory/resora@4b8dea71d99b60d250ec24f06856e60656f5c046`. Code presence does not prove migration, runtime behavior, stakeholder UAT, or release approval. Historical decisions and verification records retain their dates.

> Phase 0 aligns documentation to consistent implementation and explicitly approved PM decisions. The 2026-12-15 decisions in §15 are normative targets; the implementation inventory describes the audited code baseline, not completion of those targets. After documentation reconciliation, audit code against the approved documents and record discrepancies for separate implementation. No source-code, database, environment, credential or release change is authorized by this document revision. Historical requirements and Pending/Rejected decisions remain traceable.

> **Document boundary:** This PRD answers **what RESORA must do, for whom, under whose authority, and in what delivery scope**. Detailed folder structures, code boundaries, API patterns, transaction design, schema constraints, and environments belong in [Technical Architecture](architecture.md). Detailed business workflows and test cases belong in each module PRD and acceptance-test specification.

**SA-01 PM decision (2026-10-13):** An active, eligible SR with an explicit database SUPERADMIN grant has all existing cross-department operational and system-administration permissions. This supersedes earlier no-operational-bypass clauses, including dated Phase 4 notes. No privilege is inferred from department/position; authentication, mandatory password change, valid assignment, resource lifecycle, invitation/target eligibility, integrity and audit still apply. Existing department policies remain unchanged for users without the grant.

**SA-03 final PM decision:** The first SUPERADMIN is a newly bootstrapped dedicated `SYSTEM_ADMIN`, never an elevated existing SR or a fabricated SR assignment. Login accepts SR NIM or administrative username through the same Better Auth flow. Both require active identity and mandatory password change; SYSTEM_ADMIN additionally requires a current explicit SUPERADMIN grant. SYSTEM_ADMIN has cross-department operational/admin permissions but is excluded from SR roster, attendance targets, QR check-in and own SR history. Explicit valid SR SUPERADMIN grants retain SA-01 behavior. Earlier SR-only login/first-admin assumptions are superseded; Production bootstrap still requires separate approval.

**PM decision (2026-12-15) — full administrative access:** The dedicated `SYSTEM_ADMIN` with active identity, valid explicit `SUPERADMIN` privilege and satisfied password/session gates must have full administrative and operational management access across all implemented modules and departments, including event registration (PM-06). This account is controlled by the PM/developer; RnD membership does not confer this privilege, and ordinary RnD members are not to receive it by default. Administrative scope is distinct from acting as a participant: no fabricated SR/DT assignment, roster membership, own attendance, participant registration, or impersonation. Department-owned operations must use an explicit target department or the resource's existing owner, with server-side validation and audit. No bypass of authentication, resource lifecycle, data integrity, audit, segregation-of-duties or mandatory maker-checker rules. Existing valid SR SUPERADMIN rules under SA-01 are preserved; no new grants are issued by this decision. This is the approved target, not a claim that every current route/API already supports it.

**Administrator management UX approved (2026-10-19):** Period settings have a dedicated sidebar page; account edit, archival and password-reset actions use consistent modals/tooltips. Hapus deactivates and archives the account, preserving every history record. See [module requirements](modules/need-001/prd.md#approved-administrator-management-ux-and-archival-2026-10-19).

**Administrator lifecycle update approved (2026-10-19):** Instant cached account search, audited SR password reset with mandatory rotation after reset, period membership/renewal and access expiry with preserved history are approved. Dedicated SYSTEM_ADMIN is exempt from SR tenure expiry. See [module requirements](modules/need-001/prd.md#approved-administrator-account-lifecycle-update-2026-10-19).

> **2026-11-06 structural refactor:** [ADR 0006](decisions/0006-modular-monolith.md)
> separates module ownership without changing approved business rules, public API,
> Committee–Event cardinality, participant eligibility, snapshot/advanced-edit rules,
> or exactly-one-session behavior. External participants and expanded dynamic rosters
> are separate future product decisions, not delivered by this refactor.

**PM-approved release policy (2026-11-09):** After staging UAT and required PR review, merge to `main` authorizes automatic production deployment when the production CD gate is enabled and exact-commit CI plus both image publications succeed. Production uses the main-built pair rather than promoting identical staging artifacts. RESORA lives at `resora.telkomdormitory.com`; the apex remains reserved for the dormitory landing page. Brief recreate downtime is accepted, with current and one previous healthy release retained for recovery. Initial CD activation and readiness verification remain manual; database migrations and external-system configuration changes require separate authorization.

## 1. Product overview and objectives

RESORA is an integrated digital platform for operations and services related to the Telkom University dormitory and Senior Residents (SR). Its candidate domains include internal SR attendance, student activities, inspections, resident services, SR performance, inventory, content/CoD, feedback, and analytics. The public dormitory landing page is assigned `telkomdormitory.com`; the RESORA application is assigned `resora.telkomdormitory.com` (see [ADR 0005](decisions/0005-deployment-and-integrations.md)). These are domain decisions, not evidence of the active production deployment.

**Problems to address:** fragmented forms and spreadsheets, inconsistent operational records, limited traceability of changes and decisions, duplicate manual processes, and access to information that is not consistently controlled. The magnitude of each problem, numerical targets, and non-SR workflow details require validation by the respective domain owner.

**Product principles:** one coherent identity and permission model; modular ownership; reuse common capabilities rather than copying features; server-enforced authorization; privacy by design; explicit audit of sensitive mutations; independent scope and release acceptance **per NEED**, not a blanket release of every historical feature.

**Out of current commitment:** full deployment of all 12 NEEDs, institutional single sign-on/API integration, general student/ASUS logins (dedicated SYSTEM_ADMIN is explicitly approved by SA-03; DT and Ditmawa account flows are implemented separately), analytics warehouse, and other features without approved module scope.

## 2. Governance and sources of truth

**PM-approved UI/UX direction (2026-11-26):** [Design System](design-system.md) is the canonical frontend authority for authenticated pages, excluding `/` and `/login`. Its linked specifications record the approved mobile/tablet navigation, scanner and draft-recovery requirements. Specifically, the 2026-10-16 radial quick-action menu and theme “system” option are superseded: the mobile/tablet shell is Beranda, Inbox, Profil, Apps plus a separate Scan QR action; initial theme is light with explicit user choice. SYSTEM_ADMIN remains ineligible for SR check-in. The scanner diagnostic success API projection and persistence for sensitive module drafts require the linked TBD/API gates. Documentation/specification precedes implementation. New UX flow changes require PM confirmation and updates to affected module requirements before implementation; goals, eligibility and server-enforced permissions remain governed here. Local visual verification has standing PM authorization; final UAT/sign-off remains with PM.

**Phase 0 design decision (2026-12-15):** DS v2 is the technical baseline for reconciled presentation: Plus Jakarta Sans, shell breakpoint 1200px, and the v2 token scale (including 24px bottom-sheet radius). Retain existing approved v1/mobile-native requirements not superseded by an explicit decision; consolidate the design documents before declaring a fully reconciled v2. Native sheet 28px is a code inconsistency to audit/fix separately. See §15.

- The Project Manager (PM) sets sequencing, resolves cross-module conflicts, and approves release. Owners affected by a feature must validate their workflow, permissions, and data access before stakeholder UAT or rollout.
- The RESORA master workbook is the register of **NEED IDs, official FR IDs, priority labels, ownership, dependencies, and decisions**. The synchronized 2026-10-11 baseline has **12 NEEDs, FR-001–FR-134 (134 FRs), and 27 backlog items**. Historical priority/release labels do **not** automatically constitute approved MVP scope.
- This system-wide PRD covers product-wide rules and capability boundaries. Individual module PRDs describe approved feature behavior; acceptance documents describe testable outcomes; Architecture describes technical realization; ADRs preserve decisions and rationale.
- Change control requires aligning the master FR, affected PRD, acceptance criteria, Architecture/data-model references, and ADR before development of the changed feature. Never use a stale module document to override a later explicit PM decision.

**Additional module baseline reviewed 2026-11-24 and updated 2026-11-27:** The PM identified P1 as
reviewed/final for the upcoming modules in [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit).
P1-01 through P1-03 and P1-04 Dashboard RESORA were read; this supplements the historical master register above and
does not renumber its NEED/FR IDs or reopen implemented attendance behavior.
Within P1, only Approved rows are implementation candidates; Pending/Rejected rows
remain excluded. Execution mapping is in the [RSA board](https://telkomdormitory.atlassian.net/jira/software/projects/RSA/boards/1/backlog),
not inferred from Jira's priority field (the inspected P1 items use Medium).
Arahan PM 25 November 2026: backlog/status kerja dikelola di spreadsheet PM dan
koordinasi proyek/persetujuan melalui WA. Jira hanya referensi item backlog;
status atau komentar Jira tidak menjadi gate persetujuan. Solusi teknis yang
tidak mengubah proses bisnis didelegasikan kepada Nafi/Codex sesuai Architecture.
Keputusan proses bisnis yang belum jelas tetap diputuskan PM.

| Reviewed tab               | Decision snapshot                                                                                                     | Jira epic                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| P1-01 Penilaian & Analitik | 36 Approved (`FR-EVAL-001`–`035`, `037`), 1 Pending (`FR-EVAL-036`) — updated 2026-11-27                              | [RSA-5](https://telkomdormitory.atlassian.net/browse/RSA-5) |
| P1-02 Landing Page & CMS   | 29 Approved, 1 Rejected (FR-WEB-013)                                                                                  | [RSA-6](https://telkomdormitory.atlassian.net/browse/RSA-6) |
| P1-03 Pelanggaran          | 20 Approved, 1 Pending (FR-VIOL-006), 6 Rejected (007/008/009/015/016/020)                                            | [RSA-7](https://telkomdormitory.atlassian.net/browse/RSA-7) |
| P1-04 Dashboard RESORA     | 9 Approved (FR-DASH-001–009)                                                                                          | Not specified in the source tab                             |
| P2-04 Manajemen DT         | 22 FR (`FR-DT-001`–`022`) — arahan implementasi MVP (2026-11-28): pengelola = Departemen `ADAPTIF`, role = aktor `DT` | Not specified in the source tab                             |

Detail P2-04 MVP mengikuti [PRD modul Manajemen DT](modules/dt/prd.md), dengan hak akses DT terhadap modul PX (`FR-DT-015`–`017`) dan skor poin partisipasi (`FR-DT-012`) tetap dikecualikan dari MVP.

Detail P1-01 mengikuti [PRD modul Penilaian & Analitik](modules/penilaian/prd.md), diturunkan dari tab `P1-01 Penilaian & Analitik` (37 FR, diperbarui PM 2026-11-27) serta _Pedoman Pembuatan Website Penilaian Senior Resident (SR)_ (2026-11-27).

Detail P1-03 mengikuti [PRD modul Pelanggaran](modules/pelanggaran/prd.md), diturunkan dari spreadsheet backlog PM yang diperiksa 2026-11-25.

P1-04 adalah satu modul frontend untuk overview utama. Modul ini mengambil ringkasan berizin dari API modul sumber dan menautkan ke halaman detailnya; baseline P1-04 tidak mensyaratkan agregator khusus untuk dashboard utama SR. Pelanggaran mempertahankan analitik RSA-26 sendiri dan menyediakan data sumber tersebut. Tab yang diperiksa belum mencantumkan Jira untuk modul Dashboard RESORA.

Dashboard Ditmawa merupakan cakupan terpisah: `dashboard.ditmawa.*` mengagregasi read model melalui public interface modul pemilik, tidak memiliki tabel bisnis sendiri, dan bersifat read-only. Lihat [PRD Dashboard RESORA](modules/dashboard/prd.md), [PRD Ditmawa](modules/dashboard/ditmawa-prd.md), dan [ADR 0006](decisions/0006-modular-monolith.md). Permission granular, assignment evaluasi eksternal, ekspor PDF/Excel, kalender, serta pelaporan isu sosial belum lengkap.

Source discrepancies are recorded, not silently resolved: RSA-7's prose says
21 Approved/5 Rejected although its own rejected list and the sheet yield 20/6;
FR-WEB-015 is Approved but has a stale Rejected dependency note (tracked by
[RSA-29](https://telkomdormitory.atlassian.net/browse/RSA-29)). Three P2 Prestasi rows
(FR-ACH-001–003) say Approved, but the PM's current instruction does not authorize
implementation of P2. Pending P2 publication proposals and PX editorial roles do
not override Approved P1 CMS publication rules. Ask for a decision before implementing
those affected future integrations; preserve the original source records.

**Decision terminology**

| State            | Meaning                                                                                |
| ---------------- | -------------------------------------------------------------------------------------- |
| **PM-confirmed** | Business rule approved by PM; does not mean implemented or signed off by domain owner. |
| **Proposed**     | Technical approach or policy recommendation subject to review.                         |
| **Implemented**  | Code or migration exists; no promise of end-to-end correctness.                        |
| **Validated**    | Required tests/UAT have passed with recorded evidence.                                 |
| **Released**     | Deployment, operations and PM approval completed.                                      |
| **TBD**          | Must not be invented by the implementation team.                                       |

## 3. Primary actors and permission model

| Primary actor | Role in RESORA | Login / access implementation at the Phase 0 code baseline |
| --- | --- | --- |
| `SR` | Senior Resident and internal operational departments | NIM/password; privileged provisioning and active account/assignment/tenure checks implemented. |
| `DT` | Dorm Team member | NIM/username and password; membership lifecycle and eligibility checks implemented. |
| `DITMAWA` | University administration stakeholder | Username/password and dedicated account administration; read-only oversight within implemented scope. Granular assignment/permission remains incomplete. |
| `SYSTEM_ADMIN` | Dedicated system administrator | Administrative username/password, active identity and explicit SUPERADMIN grant required; not an SR participant. Approved full administrative access across modules/departments; actual implementation gaps tracked in §15. |
| `MAHASISWA` | Student/dormitory user, including eligible new students | General account login/provisioning not implemented as an operational actor flow; NEED-007 student login remains a separate requirement. Public forms do not imply account login. |
| `ASUS` | Dormitory operational/administrative stakeholder | General ASUS login remains deferred; external evaluation data does not imply login eligibility. |

See [Identity PRD](modules/identity/prd.md) and [Identity implementation](modules/identity/implementation.md). For protected access the actual password gate is `requiresPasswordChange()`: `passwordResetRequired === true`, or `mustChangePassword` for SYSTEM_ADMIN, DITMAWA, or an explicitly granted SUPERADMIN. Ordinary SR/DT first-login behavior must not be generalized from historical pilot rules. This is an implementation observation, not PM approval to weaken or change prior password requirements. Historical SA-01/SA-03 and Phase 2B language remains traceable; conflicts require separate policy review.

A user has **exactly one primary actor**. Every SR has one department, one position/jabatan, and one building assignment. Departments include INTI plus the seven existing departments; see the canonical organization dictionary. `KADEP` is a position, not an actor; **Inti** means department `INTI`; executive positions belong only to INTI and non-INTI departments accept KADEP/SEKDEP/ANGGOTA. `SUPERADMIN` is an explicitly granted system privilege, **not** an actor or an automatic benefit of RnD membership. SA-03 adds the distinct primary actor `SYSTEM_ADMIN` for a new dedicated administrative account: no NIM/SR profile/organization assignment, and no SR participant rights. Only users granted that privilege may maintain SR department/position/building/active status, with audit. SA-01 grants eligible active SUPERADMIN cross-department operational access, including HCO/KADEP HCO and Adaptif policies; resource lifecycle, invitation/target validation and audit remain mandatory.

Phase 3 uses the [canonical organization codes and authorization matrix](modules/need-001/resora-need-001-data-model.md#42-departments-positions-buildings--canonical-organization-dictionaries): 8 departments, 7 positions and 18 separate TEXT-coded buildings. PM approved **KADEP replacing KADIV** for new data/policies; no input alias or automatic legacy conversion. Policy foundations and local seed are implemented/tested; Phase 4 internal event/session/QR endpoints are implemented; attendance records and identity-admin UI were deferred at that historical point; they are now implemented in the code baseline. See the module PRDs and §7.

Backend authorization must verify active account, actor, department, relevant position, permission, and resource context on every protected action. Hiding a UI control is not access control.

**P1/P2 — explicit manual attendance delegation (historical initial catalog):** SUPERADMIN may grant/revoke `ATTENDANCE_MANUAL_MANAGE` permission to eligible HCO SR without changing their structural role or granting SUPERADMIN. Catalog category **HCO** (`HCO`), label **Input & Koreksi Absensi Manual**, description **Mengizinkan input dan koreksi kehadiran manual serta akses audit terkait.** Category is department-based UI grouping; `eligibleDepartment` remains the independent authorization restriction. Only HCO targets receive the HCO category; other departments have no applicable categories until supported permissions exist. KADEP HCO/SUPERADMIN retain intrinsic permission; a redundant grant is rejected. SEKDEP/ANGGOTA HCO remain denied unless explicitly granted. Grant requires an active account, ACTIVE tenure, valid structural assignment and existing operational/password gates. Committee titles never grant authority. All eligible HCO retain their existing event-management/recap access; no other permission changes.

Grant/revoke is SUPERADMIN-only, live-validated and audited atomically in the existing append-only account audit. Idempotent requests do not duplicate audits; revoked grant rows are retained. Effective permission is intrinsic access OR a current unrevoked grant with current HCO eligibility. Department/tenure/activity/password changes disable effective use immediately on subsequent protected requests; an unrevoked grant becomes effective again upon return to eligible HCO. Explicit revocation prevents that reactivation and is allowed even for an ineligible recipient. Attendance lifecycle, invitation, timestamp, uniqueness and audit rules remain mandatory. The backend P1 API/catalog and versioned migration are implemented. P2 provides **Kelola Hak Akses** on `/admin/users`: target-specific catalog groups, intrinsic read-only indicators, explicit grant controls, effective status, save feedback and confirmed revocation. Non-HCO stale grants remain visible only in neutral **Izin lama tidak berlaku** cleanup; no new grant is possible. Ineligible HCO may revoke existing grants but cannot receive new ones. Failed saves retain selection; queries refresh after changes and on reopening. P3 manual UAT remains pending, including mobile dialog/keyboard behavior and revocation without logout. PM must confirm migration `20261026122216_user_permission_grants` is applied to verified DEV before UAT; no remote migration or deployment is part of P2. See Architecture's P1/P2 section for API, testing and concurrency contracts.

**Current permission catalog (Phase 0 observation):** `packages/api/src/modules/identity/permission-catalog.ts` lists `ATTENDANCE_MANUAL_MANAGE` and `EVALUATION_MANUAL_MANAGE`, both HCO-category permissions with HCO department eligibility. The latter covers manual evaluation input/correction, initial configuration and comment moderation as defined by Penilaian policy. `CLEAN_DORM_PERIOD_MANAGE` is recognized by schema and consumed by the Clean-Dorm service but absent from the general catalog; the current service allows eligible KADEP Adaptif, eligible SUPERADMIN or a valid grant holder. PM-04 approves retaining the grant and integrating its audited provisioning/revocation through Identity permission management. This is a target, not an implemented flow; recipient eligibility and issuer policy must be explicitly validated before implementation. See [Identity PRD](modules/identity/prd.md) and [Penilaian PRD](modules/penilaian/prd.md).

**K1 — Committee Management:** Semua SR struktural HCO yang eligible (KADEP, SEKDEP, ANGGOTA) serta SUPERADMIN sah dapat mengelola kepanitiaan, divisi dan anggota, tanpa pembatasan hanya pembuat. `canManageCommittee` tetap policy tersendiri, independen dari event management; Identity aktif, tenure ACTIVE, assignment valid dan gate password existing tetap wajib, termasuk live recheck dalam transaksi write. UI/navigation mengikuti capability backend. Jabatan kepanitiaan (termasuk KADEP/PJ/PIC) bukan authority sistem. Non-HCO tanpa SUPERADMIN tetap ditolak; explicit Committee grants untuk non-HCO belum diimplementasikan. K1 tidak mengubah permission event, absensi manual, Broadcast, administrasi akun maupun grant/revoke. Tidak ada migration, permission code baru, bulk member insertion atau redesign UI pada K1.

**K2 — Bulk Member Backend:** `committee.addMembers` menerima 1–30 user ID unik, satu divisi dan satu jabatan kepanitiaan yang berlaku untuk seluruh batch. Semua SR harus eligible; membership duplikat, divisi lintas kepanitiaan, atau satu anggota tidak valid membatalkan seluruh request. Penyimpanan atomik tanpa partial success dan tanpa mengubah snapshot event PUBLISHED. Authorization K1 serta single-member CRUD tetap berlaku.

**K3 — Bulk Member UI:** Dialog Tambah anggota menyediakan pencarian SR aktif (minimal dua karakter, maksimal 20 hasil per pencarian), checkbox dan daftar pilihan persisten lintas keyword hingga 30 SR. Operator bisa membatalkan pilihan dan menentukan satu divisi/jabatan untuk semua pilihan, lalu mengirim satu mutation K2. Pending mencegah double-submit dan close; kegagalan mempertahankan input, sukses memuat ulang daftar/jumlah anggota dan menutup dialog. Edit penugasan satu anggota serta operasi existing tetap tersedia. Backend tetap menentukan eligibility/authorization/uniqueness. Tidak ada perubahan backend, schema, dependency atau policy; manual mobile/keyboard UAT tetap menjadi tahap review PM.

## 4. Module ownership and responsibility boundaries

| Area                                                     | Business/data owner                | Operational authority                                                                                                    | Exclusions / guardrail                                                                                             |
| -------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Core Identity / SR directory (`MOD-01`)                  | RnD with authoritative data source | Explicitly privileged administrators for SR assignments                                                                  | Membership in RnD alone grants no `SUPERADMIN` rights.                                                             |
| Internal SR events and attendance (`NEED-001`, `MOD-03`) | **HCO**                            | Authorized active HCO members: create event, select audience, QR/session, geofence, recap/CSV                            | No general-student event attendance operations.                                                                    |
| Manual insertion/correction for internal SR              | **HCO**                            | **KADEP HCO, eligible SUPERADMIN, or eligible HCO with active ATTENDANCE_MANUAL_MANAGE**, mandatory reason and audit     | Ordinary HCO without a grant and non-HCO without SUPERADMIN remain denied. Committee titles provide no authority.  |
| General activity registration (`NEED-007`, `MOD-06`) | **Adaptif** (original general-student scope); owning department for department-owned registration | Current code: eligible SR KADEP in own department. Approved target: dedicated SYSTEM_ADMIN full cross-department administrative management (PM-06). | Non-admin scope remains department-bound; participant eligibility, lifecycle and quotas still apply. Broader general-student onboarding remains separate. |
| General activity attendance (`NEED-007`, `MOD-03`)       | **Adaptif**                        | **All authorized Adaptif operators**: configure location/radius, activate/close session, QR, manual insertion/correction | HCO has **no role** in these attendance sessions; KADEP status is not required for an authorized Adaptif operator. |
| SR KPI/performance (`NEED-005`, `MOD-07`)                | HCO and SR leadership              | Specific assessment permissions TBD                                                                                      | Attendance does not automatically determine KPI scoring.                                                           |

Attendance data has a **contextual owner** although its implementation is shared. Domain ownership is not interchangeable with technical custody by RnD.

## 5. Functional domains and delivery sequence

The following table preserves the original NEED registry and initial owners. Individual scopes are not uniformly approved; delivery statements distinguish code observations from historical planning. Detailed FR status remains in the module PRDs and official master registry.

| NEED       | Candidate capability                                   | Initial owner         | Current scope/delivery statement                                                       |
| ---------- | ------------------------------------------------------ | --------------------- | -------------------------------------------------------------------------------------- |
| `NEED-001` | Digital attendance for **internal SR meetings/events** | HCO                   | Internal event/QR/attendance, recap and manual workflows implemented; release/UAT evidence remains separate.           |
| `NEED-002` | Resident inspection/sidak                              | Adaptif + Ditmawa     | Further stakeholder validation.                                                        |
| `NEED-003` | SR inspection/sidak                                    | HCO                   | Further stakeholder validation.                                                        |
| `NEED-004` | Room cleanliness checks                                | Adaptif + HCO         | Clean-Dorm inventory, inspection periods, drafts and finalization implemented; remaining scope follows module PRD. |
| `NEED-005` | SR KPI / 360 evaluation                                | HCO + leadership      | Evaluation, analytics, scoring, forms and finalization implemented; remaining HCO rules and verification tracked in module PRD.                  |
| `NEED-006` | Facility complaints/incidents                          | Building SR + ASUS/HD | Not scheduled; handler/approval details TBD.                                           |
| `NEED-007` | Activity events, registration, quotas and attendance   | Adaptif               | Activity configuration, sessions, quotas and participant flows implemented; menu readiness and general student login remain separate. |
| `NEED-008` | Inventory                                              | HCO                   | Not prioritized for current pilot.                                                     |
| `NEED-009` | CoD, content and communication                         | Akademik/Media        | Broadcast and CMS capabilities implemented; other CoD/communication scope requires separate validation.                                         |
| `NEED-010` | Feedback from residents/SR                             | TBD                   | Anonymous aspiration module implemented for approved actors; broader feedback/social-issue scope remains separate.                                                                        |
| `NEED-011` | Cross-domain reporting/analytics/data warehouse        | Multiple owners/RnD   | Dashboard and read-only Ditmawa aggregator implemented for available sources; full warehouse deferred.                                         |
| `NEED-012` | Dormitory public landing page                          | TBD                   | Separate public landing consumer and RESORA CMS; versioned public API implemented. Consumer deployment/UAT not inferred.                                             |

Core reusable capabilities include identity/RBAC, verified SR roster, notifications (TBD), attendance sessions/QR/geofencing, auditing and controlled exports. They do not constitute one mandatory product-wide MVP.

## 6. Shared attendance capabilities and business workflows

**Three distinct concepts:**

- **Event:** an activity, its owner, schedule and eligibility source.
- **Attendance session:** when and under which location/QR policy check-in is accepted. This is **not** an authentication/login session.
- **Attendance record:** a participant's actual recorded attendance for a particular session.

**Shared behavior:** backend authentication and eligibility checks, explicit session activation/closure, verifiable QR, geofence policy, duplicate-safe check-in, timing classification where applicable, immutable privileged audit, and reporting. **One attendance engine** serves NEED-001 and NEED-007 without granting HCO permission over Adaptif data or vice versa.

### 6.1 NEED-001 — internal SR attendance

HCO creates an internal event and constructs its audience in **composable “lego” fashion**: all active SR; one or more departments; all **KADEP across departments**; chosen individual members; or any combination. **Inti** selects department INTI; **Inti + KADEP** unions INTI with KADEP from the seven other departments. Group filters use UNION; explicit exclusion wins over inclusion. HCO may add or remove individuals from the **draft preview**, and a final deduplicated **participant snapshot** is stored atomically when the event is published. This invitation gives the SR the **right to check in**, not an automatic `PRESENT` record. Changing a user's later department/position does not rewrite the invitation history. Edit/remove after **publication** is **not yet authorized** and requires a separate amendment policy.

Authorized HCO manages event, QR, radius, reporting and explicit closure. The initial NEED-001 event has **one attendance session**, distinct from event publication/schedule and login sessions. QR challenges belong to that session; shared attendance uniqueness is **`(session_id, user_id)`**. Explicit HCO event closure closes its session and invalidates the QR atomically. Phase 4 uses an internal-only UNIQUE NOT NULL session FK to Attendance-owned events. Create event/session atomically, session initially INACTIVE; publish does not activate it. There is no standalone close-session endpoint/UI. Future Activity binding is deferred; no shared registry is created. Confirmed defaults and rules:

| Rule                      | NEED-001 baseline                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QR                        | Static, unpredictable, session-bound with validated event/context association; default **6 hours from activation**, configurable, revocable/reissuable explicitly; no automatic rotation.                                                                                                                                                                                                                                         |
| Geofence                  | HCO selects Dorm Hall (latitude **-6.9712891**, longitude **107.628339**) by default or places/drags a pin on the provided map; existing event coordinates are preserved when editing. HCO sets radius; **20 m default**, configurable. Backend calculates distance; browser GPS is untrusted. Phase 5 initially requires accuracy <=20 m (one backend constant); radius is configurable only in DRAFT and frozen at publication. |
| Check-in time             | Scan allowed **before scheduled start and after scheduled end**, as long as session and QR are still active/valid.                                                                                                                                                                                                                                                                                                                |
| Timing                    | `EARLY` before start; `ON_TIME` from start through start + grace **inclusive**; `LATE` afterward; **15-minute default grace**.                                                                                                                                                                                                                                                                                                    |
| Manual entry / correction | **KADEP HCO or explicit eligible SUPERADMIN**, mandatory reason, overridable effective `attendance_at`, immutable `recorded_at`, preserved original source and append-only before/after audit.                                                                                                                                                                                                                                    |
| Presence                  | Record exists → `PRESENT`; missing record → `PENDING` until HCO explicitly closes event, then `ABSENT`. Expired QR/end of schedule alone does not close event.                                                                                                                                                                                                                                                                    |
| Reports                   | HCO sees and exports **every invited SR**, including pending/absent; CSV required, XLSX optional; SR sees only own event/history.                                                                                                                                                                                                                                                                                                 |

If location access is denied, inaccurate, or out of range, there is no automatic bypass; SR must contact KADEP HCO for auditable manual handling. Only title/description are editable after publishing; roster, schedule and all session configuration (center/radius/grace/TTL) are frozen by final PM decision.

The **official NEED-001 FR set** is `FR-086` (recap) and `FR-119–FR-130` (event, audience builder, snapshot, QR, check-in, geofence, manual, audit and CSV). Detailed scenarios: [NEED-001 PRD](modules/need-001/prd.md) and [acceptance tests](modules/need-001/acceptance-tests.md).

#### Attendance point classification — approved F1

Each existing event has one nullable scoring mode: NULL (**Belum diklasifikasikan**), `INCLUDED` (**Masukkan dalam penilaian**) or `EXCLUDED` (**Tidak dihitung dalam penilaian**). No event categories, automatic classification/backfill or calculated totals are introduced. Only eligible structural HCO KADEP and legitimate SUPERADMIN may classify PUBLISHED/CLOSED events without manually entering a reason; HCO SEKDEP/ANGGOTA and explicit manual-attendance grants do not authorize this action. Historical events may be classified without reopening them. Actual changes are audited with a server-generated reason derived from persisted modes; repeated identical updates add no audit. Event-detail controls follow the backend capability. Existing event visibility, invitations, QR, attendance and snapshots retain their current behavior.

F2 adds the read-only `attendance.pointsRecap({ periodId, selectedEventIds? })` backend for all eligible structural HCO members/SUPERADMIN, using a read capability separate from classification-write authority. The report includes every SR in the selected period, retaining inactive/expired historical members and zero-event rows. Only CLOSED events whose start falls within the period's inclusive Asia/Jakarta dates participate; hidden/archived events remain eligible. Non-archived eligible events (including HIDDEN) are selected by default; archived events are selectable explicitly. An empty selection means zero events, never the default. Selected events alone contribute columns, counts, points and completeness; the filter never changes persisted classification/visibility/attendance. INCLUDED events have maximum 10 only for a persisted SR allSr roster with no exclusions, otherwise 6 (including committees). Historical participant snapshots determine invitations; current SR counts or live committee membership never establish coverage. Unclear coverage conservatively uses 6.

**Historical F2 scoring baseline (not a complete current points-policy specification; PM-07 confirms the grace-based threshold):** Valid EARLY/ON_TIME attendance earns 10/6. LATE through exactly 15 minutes beyond the configured grace boundary earns 7/4.2; later earns 5/3, using exact timestamps. Invited absence earns 0; NOT_INVITED earns no score or maximum. EXCLUDED events are ignored. NULL-mode invitations stay unclassified, and inconsistent attendance stays unscorable with NULL points. Both make the affected row PARTIAL. Counts distinguish attended, absent, included invitations and unclassified invitations; earned and possible totals represent known values independently. This is attendance scoring only, not performance/KPI evaluation. PM approval of the F1 migration remains separate before shared-database application; no migration is added by F2/F3.

**PM-07 approved implementation baseline (2026-12-15):** Compute lateness from the end of the configured grace period, using exact timestamps. EARLY/ON_TIME = maximum (10 or 6). LATE up to and including 15 minutes beyond grace: with approved late excuse 8/4.8, without 7/4.2; later: with excuse 6/3.6, without 5/3. Approved absence 5K = 4/2.4, non-5K = 3/1.8, unexplained absence = 0. These are the current `attendance/points-policy.ts` rules; preserve classification/eligibility and unscorable handling. HCO stakeholder confirmation of the interpretation of §7.3 remains a validation action, not an instruction to change the code.

F3 established “Rekap Poin Kehadiran” for all backend-authorized structural HCO members/SUPERADMIN. The original `/events/points` screen selects an SR period, displays one matrix row per period SR, searches NIM/name and pages 15 rows. Event headers identify title/date in WIB/full ID. Department and building columns explicitly describe **current** assignments because historical period assignments are unavailable; event-specific data retains its snapshots. Summary values are F2 values, and incomplete results show “Belum lengkap” rather than a final evaluation. Event filter checkboxes keep draft and applied state separate; archive visibility does not select events, and reset/clear require Apply. CSV uses the matrix's applied event IDs. No-event reports retain SR rows and are explicitly labelled as having no assessed events. Export CSV always contains the full selected-period roster for the applied event set regardless of search/page, with safe Excel-compatible text/numeric output. Read-only scoring period options do not grant account-period administration. Browser/mobile/Excel UAT and F4 remain pending; no production release is authorized by F3. At the Phase 0 checkpoint `/events/points` redirects to the Penilaian points tab. The active path presents a summary; full matrix discoverability is tracked as CF-05 in the [compliance register](audit/phase-0/code-compliance-register.md#cf-05--attendance--penilaian).

### 6.2 NEED-007 — Adaptif activity registration and attendance

**Historical NEED-007 requirement baseline:** the rules below preserve the original Adaptif/student activity scope. Current code supports department-owned event configuration, registration windows/quotas, self-registration/cancellation, history, reports/CSV and class/session configuration. Waiting-list and reconfirmation flags exist, but participant waiting-list, reconfirmation and session selection are not available in the audited self-registration flow. General student onboarding is separate. PM-06 keeps regular participant and KADEP registration menu placeholders disabled pending release; eligible dedicated SYSTEM_ADMIN must receive a functional administrative entry and full management scope across departments, not participant rights. Current frontend `registrationOperator()` and backend `registrationDepartment()` require SR KADEP and therefore exclude dedicated SYSTEM_ADMIN: this is an implementation gap against the approved target. Subsequent NEED-001/Activity reconciliation must retain the existing ordinary-user and business-state restrictions.

Adaptif configures the event registration form with a **positive maximum capacity** or **unlimited** capacity. A successful registration immediately establishes attendance eligibility **while not cancelled**; there is **no confirmation/approval step required** for eligibility. When a limited-capacity event is full, new registrations are **rejected automatically**, not accepted into an implicit waitlist. A cancellation releases a slot for new applicants **if registration is still open**. Concurrent requests must not exceed capacity.

A participant (mahasiswa/maba, or another eligible RESORA user including SR) **must log in** and have an **active successful registration** to check in. Authorized **Adaptif** operators alone set session location/radius and manage QR/session and manual insertion/correction, with mandatory reason and audit. HCO does not take part. Attendance uses **the same MOD-03 engine**, but eligibility comes from the **MOD-06 registration domain**, not an SR invitation snapshot. The exact student onboarding/login flow and module-wide event-creation permissions remain to be specified before NEED-007 release.

Applicable existing activity FRs include `FR-040`, `FR-042–FR-047`, with Adaptif-specific session/manual FRs `FR-133–FR-134`. NEED-007 is **not** implicitly included in the NEED-001 pilot deliverable.

### 6.3 Broadcast / Pengumuman SR — B1

Broadcast adalah pengumuman plain text untuk seluruh SR eligible, terpisah dari event dan kepanitiaan. B1 menyediakan fondasi backend; B2 menambahkan dashboard cards, View All, History dan form pengelolaan. UAT B3 serta release tetap merupakan tahap terpisah.

- Read: SR aktif dengan penugasan struktural valid dan periode ACTIVE, atau SUPERADMIN sah termasuk SYSTEM_ADMIN. Mandatory password rotation tetap memblokir akses sesuai policy autentikasi existing; flag password awal SR biasa bukan mandatory rotation.
- Create: INTI struktural KETUM/WAKETUM/SEKRETARIS/BENDAHARA, KADEP struktural di seluruh departemen non-INTI, atau SUPERADMIN sah. Jabatan kepanitiaan tidak memberi authority.
- Update/archive: pembuat yang masih mempunyai hak manage, atau SUPERADMIN untuk pengumuman siapa pun. Status dan permission diperiksa ulang secara live pada mutation.
- Pengumuman langsung terbit, maksimum **168 jam** dari publikasi pertama; expiry lebih pendek diperbolehkan. Edit tidak mereset waktu publikasi. Aktif iff belum diarsipkan dan `published_at <= now < expires_at`; History iff archived atau expired. Semua dibaca langsung dari database tanpa snapshot/cron/pemindahan row.
- Pengumuman expired/archived tidak bisa diedit, direstore, atau diaktifkan kembali; terbitkan pengumuman baru bila diperlukan. Tidak ada hard delete.
- Judul 1–150 dan isi multiline 1–5000 karakter setelah trim, tanpa rich text/HTML. Link opsional HTTP(S), maksimum 2048 karakter. Riwayat tetap dapat dibaca walaupun pembuat kemudian tidak aktif.

Implementasi, kontrak API, migration dan verifikasi dijelaskan di [Architecture — Broadcast B1](architecture.md#broadcast--pengumuman-sr--fase-b1).

Alur B2: dashboard menampilkan tiga pengumuman aktif terbaru; `Lihat Semua` menuju `/broadcasts` dengan pagination 10 item, dan History berada di `/broadcasts/history`. Detail lengkap dibuka melalui dialog. Tombol Create memakai capability session backend, sedangkan Edit/Archive mengikuti capability record. Form mendukung link opsional dan expiry WIB; archive memerlukan konfirmasi, History read-only. Setelah perubahan, hanya data Broadcast yang diperbarui tanpa reload aplikasi. Masa berlaku, ownership, eligibility, dan otorisasi tetap mengikuti B1. Konfirmasi penerapan migration DEV dan UAT keyboard/mobile/role pada B3 diperlukan sebelum release.

### 6.4 P1 files and publication — historical planning baseline reviewed 2026-11-24

This records approved planning scope at that date, not current implementation status; see §7 and the module PRDs. Cloudflare R2 is the
PM-selected object-storage provider; technical realization is specified in
[Architecture §10.3](architecture.md#103-cloudflare-r2-object-storage--foundation-2026-11-24).

- **Pelanggaran:** FR-VIOL-003 requires name, NIM, date, description and exactly
  one KTM photo when creating a report. Identity is entered manually; no student
  directory or verification/approval workflow is introduced. The photo is private;
  all authorized active SR who can read the report and legitimate SUPERADMIN may
  access it after server authorization. Report edits/deletion follow
  FR-VIOL-014/025–027, including reasons, audit and soft delete. Soft-deleting a
  report does not authorize destruction of its KTM evidence. Retention, access to
  the photo after report deletion, and replacement-history policy remain TBD.
- **CMS:** FR-CMS-002/006/009/010 require images, selection/upload and authorized
  draft preview. Only published content and explicitly published media are public;
  draft/internal files remain private. Unpublish must withdraw public media access
  as well as the page. CMS is the P1 publication entry for Prestasi
  (FR-WEB-016/FR-CMS-011), without requiring P2 Akademik integration or exposing
  internal achievement evidence. FR-CMS-012 approves automatic web publication
  after HCO/SUPERADMIN approval of appropriate PX content, without a second Media
  publication step; building the PX modules themselves is outside P1.
- **Penilaian:** FR-EVAL-015–018 approve file import, validation, preview and
  duplicate handling; FR-EVAL-021 approves export. They do not require permanent
  retention of the original import/export files. File formats, limits and any
  retention of source files must be decided before the affected implementation.
- **CMS implementation (2026-11-30):** the landing page is a separate service;
  RESORA implements the CMS and backend only. Editor permission is decided as all
  active MEDIA SR plus SUPERADMIN; see the [CMS module PRD](modules/cms/prd.md).
- **Aspirasi Anonim implementation (2026-11-30):** PX-02 is implemented; the
  open actor questions were decided by best practice at the user's direction
  (submit: active SR + DT; manage: HCO + SUPERADMIN; publication is
  maker-checker). Decisions D1–D9 are in the [Aspirasi module PRD](modules/aspirasi/prd.md).
- **Berita Acara Harian implementation (2026-11-30):** PX-03 internal reports
  (FR-LOG-001..018, 023, 024) are implemented as a social-feed style module at
  `/berita-acara`. Actors marked "perlu ACC" were decided by best practice
  (write: active SR; oversight: Pimpinan SR/INTI + SUPERADMIN for all, KADEP for
  own department; DT pending). Public publication FR-LOG-019..022 stays pending.
  Decisions D1–D10 are in the [Berita Acara module PRD](modules/berita-acara/prd.md).
- **Remaining decisions:** permitted file formats/size/count by purpose (KTM count
  is already one), retention and purge authority,
  public-profile fields/source, publication cache withdrawal target and backup
  RPO/RTO remain TBD. Existing HCO threshold/access questions remain tracked by
  RSA-27/28; category was Pending under RSA-31 at the earlier snapshot. The [Pelanggaran PRD](modules/pelanggaran/prd.md) records the later 2026-12-02 approval of six fixed categories. Remaining decisions not explicitly superseded stay open. Do not invent these policies.

R2 bucket/credential configuration, database schema changes, remote operations and
deployment still require the explicit implementation approval specified in the
source and repository governance. This documentation update performs none of them.

## 7. Current delivery scope, milestones and implementation state

The earlier plan identified **2026-10-18 as a target for a controlled NEED-001 pilot**. It is a historical planning target, not an upcoming deadline or evidence of approval.

### Current implementation inventory — Phase 0 (2026-12-14)

| Capability | Code status / remaining boundary |
| --- | --- |
| Identity / authentication | SR, DT, Ditmawa, SYSTEM_ADMIN; account/period management, live eligibility, password reset and QR identity for SR/DT implemented. SMTP delivery and actual environment state not verified here. |
| NEED-001 / Attendance | Internal events, snapshots, QR/geofence, manual correction, scoring, excuse evidence, recap/history/CSV implemented; grace-based threshold confirmed by PM-07, HCO validation remains separate. |
| Committee / Broadcast / Activity | Committee catalog and member management, broadcasts, activity configuration, class/session configuration, quotas, self-registration/cancellation, history and reports present; participant waiting-list, confirmation and session-selection flows not available in audited path. PM-06 keeps regular menu disabled; SYSTEM_ADMIN management access is an implementation gap. |
| Clean-Dorm | Inventory, periods, inspections, drafts, evidence media and finalization present; PM-04 retains grant and approves provisioning/revocation integration, not yet implemented through general Identity catalog. |
| Penilaian | Evaluation periods, event/department evaluation, GForm/import, in-app/public forms, points, analytics, revision/finalization implemented in code; HCO rules and open evaluation scope tracked separately. |
| Pelanggaran | Reports, private KTM evidence, normalized offender data, audit and analytics implemented. |
| CMS | Article/achievement, editorial events, building metadata, SR preview, structured pages, photo tour and video implemented in code; canonical prefix `/api/v1/public/cms`, legacy core compatibility; see [CMS OpenAPI](../packages/api/src/modules/cms/public-api.openapi.json). Remote media/consumer UAT not inferred. |
| DT | Membership/account lifecycle and portal implemented; independent PX eligibility decisions remain open. |
| Aspirasi / Berita Acara | Approved internal capability implemented; public publication/DT scope remains pending; PM-05 retains disabled regular navigation while eligible routes/API remain available. Dedicated SYSTEM_ADMIN administrative oversight follows full-access target. |
| Dashboard | Personal/management views and separate Ditmawa read-only aggregator implemented; unavailable sources, granular permissions, assignment and export tracked in Ditmawa PRD. |
| Deployment | Coolify-based release workflow and Supabase-managed PostgreSQL configuration present; see [ADR 0005](decisions/0005-deployment-and-integrations.md). Actual production state not checked. |

This inventory does not claim every FR, UAT, migration, or runtime integration is complete. Module-specific reconciliation remains in subsequent batches.

### Historical delivery evidence (October 2026; retained for traceability)

The following table records earlier phase evidence and gates, not current delivery status.

| Capability                                                                                                   | Current known state                                                                              | Next gate                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js/Express/tRPC monorepo and technical scaffold                                                         | Present in repository                                                                            | Keep builds, lint/type-check and configuration stable.                                                                                                                                                                                                                                                                                                          |
| PostgreSQL/Drizzle identity foundation                                                                       | **Three reviewed migrations applied and verified on Supabase Development** (Phase 2A/2A.5/2A.6). | Do not modify applied identity migrations without reviewed follow-up migration.                                                                                                                                                                                                                                                                                 |
| Better Auth SR sign-in (NIM/password), active checks, no-public-signup and first-password-change enforcement | **Implemented; synthetic local HTTP/browser validation passed in Phase 2B**                      | Review [implementation evidence](modules/need-001/resora-need-001-data-model.md#16-phase-2b-sr-authentication); pilot UAT still required.                                                                                                                                                                                                                       |
| Internal CSV SR provisioning                                                                                 | **Implemented/tested locally with synthetic data in Phase 2C**                                   | Dry-run/apply, Better Auth hashing, private credentials export; real imports/distribution require approval.                                                                                                                                                                                                                                                     |
| Email recovery/verification                                                                                  | **Pending**                                                                                      | Gmail SMTP and operational delivery are outside Phase 2C.                                                                                                                                                                                                                                                                                                       |
| NEED-001 event, roster builder, attendance sessions, QR, geofence and reporting                              | **Phase 4/4.5 PM accepted; Phase 5/6 Development verified; Phase 7 quality review**              | Event/session/QR/check-in implemented; Phase 5 applied by PM to Development and PostgreSQL verified with stated profile/mobile UAT limitations. Phase 6 manual/audit/recap/history/CSV migrated and verified on Development (17 PostgreSQL groups including five concurrency cases), with live-profile/role combinations and frontend/mobile UAT still pending. |
| NEED-007 student login, quotas, registration and Adaptif attendance                                          | **PM-confirmed business rules, not delivered**                                                   | Separate module specification and Adaptif UAT.                                                                                                                                                                                                                                                                                                                  |
| Production VPS and full product release                                                                      | **Planned, unverified**                                                                          | Security, backup, deployment, operations and PM go/no-go.                                                                                                                                                                                                                                                                                                       |

**No database migration or production action is authorized merely by this PRD.** Migration review and explicit approval are required; local disposable DB tests and Supabase Development must be clearly distinguished from production.

**Phase 5 PM decision (2026-10-12):** successful QR check-in stores one latitude/longitude/accuracy measurement as DOUBLE PRECISION on the attendance record. Failed scans and continuous location history are not stored. Explain this before GPS permission. Raw GPS is excluded from general responses, recaps and exports; dedicated audit access and retention require decisions before Production/real pilot. Manual attendance GPS is nullable. Initial maximum accuracy is 20 m, tunable to 30 m through one backend constant after UAT.

**Phase 6 PM final decisions (historical; later SA-01 and §3 explicit delegation extend authority):** KADEP HCO alone may insert/correct/audit attendance on PUBLISHED with INACTIVE/ACTIVE session or CLOSED/CLOSED, never DRAFT. Effective time must be <= server now and, for CLOSED, <= events.closed_at; CLOSED insertion requires explicit time. No scheduled-end cutoff or extra backdate window. Existing records of inactive historical invitees may be corrected, but new inactive/ineligible insertion is denied. Preserve original recorded_at, source, recorded_by_user_id, initial manual_reason and GPS; update only attendance_at/timing_class/updated_at and append mandatory-reason before/after audit atomically. Manual operations cannot reopen event/session/QR or change snapshots/frozen policy.

HCO recap/CSV starts from every invitation snapshot LEFT JOIN records by session/user. Presence is derived PRESENT/PENDING/ABSENT, with missing time/timing/source/duration NULL. Lateness is max(0, ceil(minutes after grace)), zero for EARLY/ON_TIME. Own history is session-user-only with bounded pagination, no arbitrary userId. UTF-8 CSV uses quoting/formula defense, an apostrophe text marker retaining NIM leading zeros without formulas, WIB timestamps and blank missing fields. No raw GPS, credentials or internal audit JSON. GPS/audit/export retention and export-access audit remain release decisions. See the canonical data model section 21 for implementation/verification limits.

## 8. Authentication, authorization and data governance

- Use Better Auth with Username Plugin for SR/DT NIM or username and administrative/Ditmawa username/password login. Preserve NIM formatting, including leading zeros; NIM is not a numerical counter. See §3 for current eligibility boundaries.
- **Public account registration is prohibited** for the SR pilot. Privileged import/provisioning is based on a validated CSV with NIM, name, real email, department, position, building and active status, using a secure first-credential delivery process.
- Historical first-login password-change requirements, authenticated sessions, disabled-account rejection and password recovery using real email remain recorded. Current mandatory rotation behavior is described in §3 and the Identity PRD; discrepancies require explicit policy review. Better Auth password recovery is implemented (15-minute token, session revocation on reset, server-side SMTP configuration); delivery depends on configured SMTP and is not verified here. Historical sender display name: **RnD SR XIV**. Student login for NEED-007 remains a separate readiness gate.
- Consent/privacy and data minimization govern personal identities and GPS; never expose password hashes, QR secrets, session tokens or raw GPS in general exports.
- Privileged changes (assignment, manual presensi, correction and relevant exports) must be traceable; the person who records/corrects and the effective attendance time are distinct facts.
- Business data ownership must be respected across modules even if technical administration of the database is centralized.

## 9. Non-functional requirements and minimum quality gates

| Quality area    | Required behavior                                                                                                                         | Remaining acceptance target                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Security        | Server-side RBAC/eligibility, TLS in production, secure session cookies, CSRF/CORS/trusted-origin policy, rate limiting, secret isolation | Security test plan and operational configuration pending.     |
| Data integrity  | Atomic event publication/snapshot, duplicate-safe attendance, quota reservation/cancellation, append-only correction audit                | Concurrent integration tests with test database.              |
| Privacy         | Least privilege, no secrets or raw GPS in CSV, controlled access to high-sensitivity attendance and account data                          | Retention, legal notice and audit access TBD.                 |
| Reliability     | Clear failures for revoked/expired QR, denied location, unavailable DB, and rejected registration                                         | Error-case UAT and recovery targets TBD.                      |
| Accessibility   | Mobile-first QR scan, permission prompts, error recovery, usable forms and keyboard access                                                | Browser/mobile acceptance matrix TBD.                         |
| Performance     | Arrival bursts and concurrent registrations must not corrupt data                                                                         | Numeric latency/load objective TBD.                           |
| Observability   | Health checks, structured backend errors, audit correlation and incident response                                                         | Logging, redaction and alerting policy TBD.                   |
| Maintainability | TypeScript strict, domain separation, tested services, repeatable reviewed Drizzle migrations, automated quality checks                   | CI/reviewer policy TBD.                                       |
| Recoverability  | Tested PostgreSQL backup/restore and reviewed migrations                                                                                  | Backup frequency, RPO/RTO, rollback/forward-fix strategy TBD. |

## 10. Product success metrics

For NEED-001, capture **invited SR count**, successful QR attendance, GPS failures, manual entry/correction counts, duplicate rejections, percent of missing/pending attendees at event close, and time needed to produce an accurate CSV. For NEED-007, later measure active registration count versus capacity, full-capacity rejections, cancellations/reopened slots, attendance eligibility failures and successful check-ins. Aggregates must not bypass authorization to individual records.

**No numerical target is yet approved**; PM and the corresponding owner establish targets and UAT sampling before release. KPI/character points must not automatically infer outcomes from attendance data without a separately approved policy.

## 11. High-level technical architecture and repository policy

RESORA follows a **TypeScript modular monolith** with Next.js frontend, Express backend (Bun runtime), tRPC boundary, Better Auth, PostgreSQL/Drizzle and shared packages. The **directory standard** is:

- **Frontend:** Next.js — thin route/layout structure in `apps/web/src/app/`, feature/domain-owned implementation in `apps/web/src/features/`, genuinely reusable presentation components in shared locations.
- **Backend:** thin runtime in `apps/server/`, feature/domain-owned tRPC routers, services, repositories, input schemas, access policies and tests in `packages/api/src/modules/`.
- **Data and cross-cutting packages:** Better Auth in `packages/auth`, Drizzle schema/migrations in `packages/db`, reused UI primitives in `packages/ui`, and shared configuration in `packages/config`.

**This is a target development standard, not an assertion that all folders already exist.** Folder trees, import boundaries, dependency direction and conventions are specified in [Technical Architecture §3–5](architecture.md); the PRD does not maintain a per-file repository inventory.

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

**NEED-001 UAT** must cover HCO's combined participant builder and snapshot, QR validity and session activation, distance checks, start/grace timing boundaries, duplicate scans, inactive/not-invited SR, KADEP-only manual changes with audit, explicit closure, and CSV including non-attendees. **NEED-007** has an independent Adaptif acceptance gate for successful/uncancelled registrations, quota concurrency, returned slots, login, Adaptif-only session control and manual audit.

## 14. Requirements traceability and change control

**Canonical traceability:** `Stakeholder NEED → FR Master → module PRD → acceptance scenario → implementation/test → UAT evidence → release decision`.

When a rule changes: (1) record the PM/owner decision and affected NEED, (2) update existing FR rather than duplicating it where possible, (3) update any affected module PRD/acceptance tests, (4) update Architecture, data-model and ADR **if the solution boundary changed**, and (5) confirm old text is marked superseded or removed before handing over work. Do not delete a valid FR merely because the technical implementation is shared; use a correct `Related Module` and stakeholder-need mapping.

Official reference for SR attendance: **FR-086 and FR-119–FR-130**. Core dependencies: **FR-001, FR-094–FR-096, FR-101, FR-131–FR-132**. NEED-007 activity attendance: **FR-044–FR-047 and FR-133–FR-134**, alongside activity registration/quota FRs. Actual implementation progress is tracked separately from approval of these requirements.

## 15. Open decisions (do not infer answers)

### Phase 0 PM decision register — approved baseline 2026-12-15

**PM update (2026-12-15):** PM accepts all audit recommendations and explicitly approves full administrator access for dedicated SYSTEM_ADMIN (including PM-06). All seven decisions have an approved documentation direction. Implementation gaps and stakeholder validation remain separately tracked; approval does not mean code fixes, test execution or deployment occurred. Reconcile documentation first, then audit code against the approved baseline.

| ID | Topic | Evidence / unresolved question |
| --- | --- | --- |
| PM-01 | Authenticated workspace font | **Resolved — Documentation Fix:** Plus Jakarta Sans is the effective application sans-serif default and workspace font (`index.css`, `workspace-foundation.css`, `workspace-shell.css`). The imported shared UI Inter default is overridden by the application; root font registration alone does not select a family. Runtime/individual component exceptions not verified. |
| PM-02 | Responsive breakpoint | **Resolved — Documentation Clarification:** workspace shell and modal presentation use the 1200px boundary; content breakpoints are independent. The 1024px boundary and pointer coarse rules govern control density, not shell switching. At widths ≥1200px the shell is desktop in the reviewed CSS, including coarse-pointer devices; touch-specific controls remain applicable. |
| PM-03 | Design authority | **Approved baseline; code/document follow-up:** adopt DS v2 technical baseline where consistent; unify specifications without discarding unsuperseded approved rules. Standard sheet radius 24px; native 28px and remaining legacy token divergences are audit findings. |
| PM-04 | Clean-Dorm permission | **Approved target; implementation gap:** keep KADEP Adaptif, eligible SUPERADMIN and valid `CLEAN_DORM_PERIOD_MANAGE` grant paths. Integrate audited grant/revoke in Identity; verify issuer/recipient eligibility before implementation. Catalog/API/UI do not yet expose this grant. |
| PM-05 | Berita Acara menu | **Resolved — documentation:** retain disabled regular menu (`Segera hadir`) as intentionally tested. Eligible route/API access remains; DT author access and public publication remain pending. Dedicated SYSTEM_ADMIN administrative oversight follows full-access policy; regular rollout remains separate. |
| PM-06 | Event registration menu and administrative access | **Approved target; implementation gap:** retain ordinary SR/DT participant and KADEP management menu placeholders until release. Dedicated SYSTEM_ADMIN receives full administrative management access including cross-department registration and a discoverable admin entry. Current frontend/backend SR-KADEP-only gates exclude SYSTEM_ADMIN. No participant/roster rights or business-state bypass. |
| PM-07 | Attendance lateness basis | **PM approved; HCO validation pending:** retain exact duration after grace, including the 15-minute boundary, as implemented and asserted in source tests. No scoring code change; confirm HCO interpretation before stakeholder sign-off. |

**Code audit follow-up (not implemented by this revision):** CF-01 native bottom-sheet radius 28px vs 24px; CF-02 remaining v1/v2 token overlap (explicit migration aliases are not inherently defects); CF-03 Clean-Dorm grant provisioning; CF-04 SYSTEM_ADMIN administrative access to registration and cross-module authorization/navigation consistency. For each, verify the actual implementation and write acceptance tests against the approved policy before changing code.

**Additional observation (not a new PM decision):** historical first-login rotation requirements differ from the current `requiresPasswordChange()` gate; see §3 and Identity ID-02. The admin-create UI wording also needs review. Preserve the historical requirement until PM explicitly resolves the discrepancy.

### Earlier open decisions (historical scope; revalidate against module PRDs)

1. **NEED-001:** future invitee amendment/cancel/reopen policy; none is implemented in Phase 4. INTI membership and publication freeze of all session configuration are final.
2. **Location and manual attendance:** permissible radius range, GPS retention and dedicated audit access, audit/export retention/access and export-access logging; Phase 6 effective-time bounds/lateness rounding confirmed.
3. **Identity:** complete real SR roster, secure first-credential handoff, operational password recovery/SMTP, and login/provisioning for mahasiswa/maba.
4. **Shared attendance architecture:** future Activity-to-session parent reference and registration consistency. Phase 4 internal event ownership, exactly-one session and close-event-only lifecycle are final; no universal cross-module FK is selected.
5. **NEED-007:** historical general-student activities outside Adaptif and full module MVP/UAT policy remain separate; department-owned registration and dedicated administrator management follow PM-06. Configurable registration-window edges remain subject to their existing rules; **capacity, cancellation and immediate eligibility rules are already confirmed**.
6. **Product/release:** NFR numerical thresholds, privacy retention, physical hosting/domains, budgets, backup targets, UAT participants and release dates.
7. **Other NEEDs:** domain-specific stakeholder workflows, permissions, scoring and data rights remain unapproved unless separately documented.

## 16. Document map and handover references

| Reference                                             | Role                                                                                                                                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/prd.md`                                         | This system-wide business/product baseline.                                                                                                                             |
| `docs/architecture.md`                                | Implementation architecture, target FE/BE folder conventions, data boundaries, environments.                                                                            |
| `docs/modules/need-001/prd.md`                        | Detailed HCO/SR attendance behavior; must use the revised version aligned with this PRD.                                                                                |
| `docs/modules/need-001/acceptance-tests.md`           | NEED-001 roster/session scenarios and historical identity test evidence; unbuilt domain scenarios await implementation/UAT.                                             |
| `docs/modules/need-001/resora-need-001-data-model.md` | Canonical roster-builder and session-based domain proposal; Phase 4 internal binding is implemented; future Activity binding and listed later policy gates remain open. |
| `docs/decisions/`                                     | ADR and historical decisions; obsolete assumptions must be superseded explicitly.                                                                                       |
| `docs/setup.md`                                       | Verified local setup and technical commands.                                                                                                                            |
| `AGENTS.md`                                           | Repository assistant/developer instructions.                                                                                                                            |
| **RESORA MAIN DOCUMENT**                              | Official FR and NEED registry, ownership, product backlog and change notes.                                                                                             |

**Handover rule:** The PRD, detailed NEED PRD, Architecture, FR Master and acceptance tests must agree before beginning attendance-domain migrations or event feature implementation. A document update does not change source code or authorize deployment.

**Phase 4 PM FINAL (2026-10-11; historical scope, later SA-01/SA-03 override the SUPERADMIN exclusion):** roster/schedule and center/radius/late-grace/QR TTL are immutable after publication; only title/description may change. HCO manages internal events regardless of creator; non-HCO can view only published events inviting them. INTI and explicit SUPERADMIN grant no HCO operational bypass. No cancel/reopen/republish, scanner, attendance record or export is delivered in this phase.

## 17. Snapshot user flow frontend terimplementasi — 6 Desember 2026 (historis) dan inventaris Phase 0

[Peta user flow frontend](frontend-user-flows.md) mengindeks penelusuran seluruh 49 file halaman pada **`resora-v2`**, termasuk route dinamis, mode aktor, validasi, state kegagalan/kosong, hasil aksi, preview sintetis dan batas implementasi. Flow detail ditambahkan langsung pada PRD modul terkait: [Identitas/Akun/Navigasi](modules/identity/prd.md), [Events/Committee/Activity/Attendance/Broadcast](modules/need-001/prd.md), [Penilaian](modules/penilaian/prd.md), [Formulir](modules/penilaian/forms-prd.md), [DT](modules/dt/prd.md), [Aspirasi](modules/aspirasi/prd.md), [Berita Acara](modules/berita-acara/prd.md), [CMS](modules/cms/prd.md), [Pelanggaran](modules/pelanggaran/prd.md), [Clean-Dorm](modules/clean-dorm/prd.md), [Dashboard RESORA](modules/dashboard/prd.md), dan [Dashboard Ditmawa](modules/dashboard/ditmawa-prd.md).

**Inventaris Phase 0 (14 Desember 2026):** `main@4b8dea7` berisi 57 file `page.tsx`, sementara indeks 6 Desember mencakup 49. Delapan route belum masuk indeks: `/cms/buildings`, `/cms/senior-residents`, `/cms/pages`, `/cms/photo-tour`, `/cms/events`, `/cms/events/new`, `/cms/events/[contentId]`, dan `/i/[token]`. P0.5 menambahkan delapan route tersebut ke [indeks frontend](frontend-user-flows.md) dan menautkan [inventaris runtime](audit/phase-0/runtime-inventory.md). Flow QR identitas tetap berada di PRD Identity.

Snapshot ini adalah observasi kode frontend, **bukan perubahan persetujuan bisnis, bukti runtime/UAT, atau rilis**. Kebutuhan historis dan Pending/TBD tetap dipertahankan; perbedaan dengan implementasi dicatat pada bagian snapshot masing-masing. Tidak ada perubahan kode, lingkungan, kredensial, database, schema, atau data. Browser dan transaksi API tidak dijalankan untuk pembaruan dokumentasi ini.
