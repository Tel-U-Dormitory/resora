# RESORA — Technical Architecture & Repository Standards

> Frontend design authority: [Design System](design-system.md) and its linked specifications. The 2026-11-26 baseline is a documentation target; no runtime architecture or dependency migration is implied. Record future library/dependency/architecture changes here or in the relevant ADR.

> **2026-11-06 modular refactor:** [ADR 0006](decisions/0006-modular-monolith.md) governs current module ownership and public contracts. Earlier phase folder listings are historical. Business behavior is unchanged.

**Document type:** System-wide Technical Architecture  
**Version:** 0.4.0 — implemented modular structure, 2026-11-06
**Owner:** RnD engineering, subject to PM approval for consequential scope, data and deployment changes  
**Status:** Modular boundaries and maintainability follow-up implemented and verified locally. Deployment, remote state and manual UAT have separate records and approval gates.

**2026-11-24 storage foundation:** [§10.3](#103-cloudflare-r2-object-storage--foundation-2026-11-24)
records the implemented server-only R2 adapter and the remaining manual/provider
and domain integration gates. The [PRD amendment](prd.md#64-p1-files-and-publication--historical-planning-baseline-reviewed-2026-11-24)
records the approved business scope separately from implementation state.

> **Document boundary:** The [system-wide PRD](prd.md) owns **business rules, user actors, feature scope and ownership**; this document owns **how the implementation is organized, boundaries, constraints, interfaces, migration strategy and operations**. Module PRDs and FR Master are the authoritative reference for feature acceptance. A technical pattern written here does not grant new business permissions.


## Phase 0 source checkpoint

The current implementation was inspected at `0cf4cddc86686cc80e3bafdaac54d93790777d4d`. Application, schema, deployment and verification sources match the previously audited `4b8dea71d99b60d250ec24f06856e60656f5c046`. Sections with milestone dates retain their original scope and evidence. See the [runtime inventory](audit/phase-0/runtime-inventory.md) for source routes, procedures, tables and workspaces.

- Next.js and Express communicate through tRPC and a limited set of HTTP routes. The [composition root](../packages/api/src/routers/index.ts) owns router mounting. Runtime services share the PostgreSQL/Drizzle and optional R2 adapters across the [persistent](../apps/server/src/index.ts) and [Vercel](../apps/server/src/vercel-app.ts) entrypoints. Runtime deployment evidence is recorded separately.
- PostgreSQL schema files define constraints, RLS and DTO inputs to owner operations. RLS and revocations vary by table and migration. Verify the effective DB role and policies independently from application authorization. See [ownership and transaction boundaries](module-data-ownership.md).
- Ditmawa oversight is a dedicated backend aggregation of domain-owned read DTOs. Personal and management views of the general Dashboard remain distinct. See the [dashboard implementation](modules/dashboard/implementation.md).
- The canonical CMS public mount is `/api/v1/public/cms`. The legacy `/api/public/cms` mount shares the content router; directory and OpenAPI mounts are versioned only. Editorial CMS event content has its own state, slugs and media. Operational Events retains attendance and registration authority. See the [landing API contract](modules/cms/landing-page-api-contract.md).
- Current repository CD uses reviewed SHA-tagged image publication and the Coolify API. The earlier forced-SSH/digest-pinned engine and Rumahweb/NPM topology are historical. See [ADR 0005](decisions/0005-deployment-and-integrations.md#amendment-coolify-deployment-2026-12-10).

## Current module boundaries — ADR 0006

The 2026-11-06 refactor changes implementation ownership only. Earlier dated phase
sections below retain design/test history; their old folder examples do not override
this section or change previously approved business behavior.

```text
apps/web/src/
  app/                         URL/layout composition through feature entry points
  features/
    identity/                  public.ts (client), server.ts (SSR)
      auth/ accounts/ permissions/ periods/ profile/ server/
    events/                    public.ts, roster and location controls
      form/                    model, draft editor, roster, schedule, session fields
      detail/                  model, metadata, session, invitation, admin panels
    attendance/                scanner, own history, recap/manual UI
    committee/                 committee UI and public.ts
    broadcast/                 announcement UI and public.ts
    landing/                   public welcome UI
  tests/workflows/             cross-feature JSX/callback regression suites
  components/event-feedback.tsx  reused display labels, date formatting and errors
  utils/internal-event-queries.ts  actual shared cache invalidation workflow
packages/api/src/
  routers/index.ts             tRPC composition root; the only importer of `*.router.ts`
  transport/                   routers for multi-owner workflows (activity, attendance, dt)
  contracts/attendance.ts      attendance.* compatibility contract; composes owner inputs
  utils/                       technical kernel: database clock, LIKE escape, Jakarta date,
                               uploaded-image pipeline (no business rules or tables)
  application/internal-events/
    index.ts                   explicit atomic workflow entry
    context.ts                 lock/authorization coordination
    lifecycle.ts sessions.ts administration.ts advanced-edit.ts queries.ts
    tests/                     workflow tests, fixtures/, integration/
  modules/
    identity/                 accounts/, provisioning/, public server contracts
    events/                   explicit facts, queries, commands, invitations, policy
    attendance/               check-in/, sessions/, QR, manual records and reporting
    committee/                reusable committees, divisions and member assignments
    broadcast/                announcement lifecycle
    violations/               violation reports, private KTM lifecycle, audits and source analytics API
    cms/                      website CMS content, CMS media publication and public read API
    activity/ aspiration/ clean-dorm/ daily-log/ dt/ penilaian/  later approved owners
    <owner>/<owner>.router.ts module transport, mounted by routers/index.ts only
    <owner>/tests/integration/ owner-local guarded PostgreSQL suites
packages/db/src/               central Drizzle schema, FKs and immutable migration history;
                               schema/<owner>.ts defines only that owner's tables
packages/config/src/architecture.ts  executable boundary policy
```

### Contracts and ownership

- Domain consumers import explicit `.public.ts` server operations or `.contracts.ts`
  browser-safe data/helper entry points. No wildcard API package export is available.
  A public entry never re-exports the module's tRPC router: routers are transport and
  only `routers/index.ts` mounts them, so module-to-module calls stay in-process
  function calls and browser-to-server calls always go through tRPC.
- Each owner validates its own inputs (`event.inputs.ts`, `attendance.inputs.ts`);
  `contracts/attendance.ts` only composes them for the legacy `attendance.*` routes.
- The current dependency DAG is recorded in
  [ADR 0006](decisions/0006-modular-monolith.md#boundary-alignment-follow-up--2026-12-02).
- Identity owns account/organization data and provider integration. Historical author
  names are obtained through `getUserDisplayNames` in one batch per result page.
- Events owns `events`, invitation snapshots and event audits. Attendance owns sessions,
  QR challenges, attendance records and attendance audits. See the complete
  [table ownership matrix](module-data-ownership.md).
- Pelanggaran owns `violations_reports`, `violations_audits`, and
  `violations_upload_intents`. It consumes minimal Identity facts through
  `identity.public.ts` (`getLiveOperationalIdentity`, active SR candidate and
  active building readers); it must not query Identity tables directly or copy
  SR/building/RBAC data into its own tables.
- Events uses Identity/Committee public contracts. Attendance uses Events/Identity.
  Committee and Broadcast use Identity. Events never imports Attendance: the application
  layer coordinates both through named public operations. No generic SQL/CRUD port is
  exposed. Public trusted operations document lifecycle/authorization prerequisites;
  the transport and application maintain existing gates and live rechecks.
  Facts are explicit DTOs with explicit select/returning projections; adding a database
  column must not silently expand an integration contract. Owner commands revalidate
  destructive/lifecycle invariants; application checks still coordinate other owners.
- The composite legacy `attendance.*` input contract remains stable, including its
  session configuration; it is not an ownerless business model or a new Event API.
- FE routes and features consume `public.ts` or SSR `server.ts`. Server-only session
  access remains in Identity. Shared UI helpers have demonstrated callers in multiple
  features; they do not decide backend permissions or eligibility.

### Transactions and integrity

Application workflows keep one transaction and pass its handle to owner operations.
The handle is server-only infrastructure, never a DTO or permission to query foreign
persistence. Lock order remains Committee (when applicable) -> Event -> Session ->
live Identity, with record/grant ordering preserved. Check-in keeps SHARE locks and
unique conflict handling; administrative mutations keep UPDATE locks. Exactly-one
session, immutable binding and append-only triggers remain in place.

**2026-12-05:** `violations.statistics` and `committee.ownMemberships` recheck the
live identity without row locks, inside one repeatable-read, read-only transaction.
A revocation committing during such a read applies from the next request. Writes
keep their locks.

Cross-owner reporting composes materialized data inside repeatable-read transactions.
Recap starts from ordered invitation snapshots and merges Attendance records by user
ID. Own history paginates invited Events first, then reads sessions/records in a batch;
hidden/archived historical evidence and pagination semantics are retained. Event detail,
Broadcast and audit display-name composition use a consistent read snapshot.

No physical schema, data, business rule, route, dependency or deployment change is
required. No external-participant support or broader post-publication roster editing
is introduced. The existing SUPERADMIN advanced-edit exception is preserved.

### Enforcement and adding a capability

Run `pnpm check:architecture`. CI runs it before lint, types, unit tests and builds.
There are no transitional import exceptions. The checker resolves aliases/relative
imports, rejects private cross-owner imports, router imports outside the composition
root and domain/feature cycles (contract imports included), checks table imports and
explicit SQL/relational access for every production location (ownerless code such as
transport, utils, `apps/server` and `apps/web` may not touch tables at all), and
traverses browser runtime dependencies. The single sanctioned read-only cross-owner
access, authentication resolving an active DT actor, is listed in ADR 0006.
Production code cannot import test suites or fixtures. Tests and test-support folders
are outside the production ownership graph; this is not an exception for application code.
Dynamic SQL assembled at runtime still requires review and integration tests; static
analysis is not proof of every possible database access.

Add new domain code only for approved scope. Declare its tables and dependencies in
the ownership policy; keep its internals feature-local, add narrow public operations
for actual consumers, compose its tRPC router centrally and expose only approved
package paths. Keep UI under its feature with a deliberate public entry. Add negative
boundary fixtures and behavior/contract tests, then update this map. Do not create
unused layers, an event bus or a package merely to match a template.


## 1. Current technology baseline and readiness

| Layer                | Baseline                                                          | Current state / caution                                                                                                                              |
| -------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend             | **Next.js**, React, TypeScript                                    | Feature capabilities and explicit client/server entries implemented; Event screens decomposed.                                                                    |
| Backend entrypoint   | **Express.js** with **Bun 1.3.13** runtime                        | Repo present; keep runtime bootstrap thin.                                                                                                           |
| API boundary         | **tRPC** + Zod schema validation                                  | Existing domains have public server contracts. Pelanggaran exposes upload/create/list/detail/history/update/remove/statistics. |
| Identity             | **Better Auth** + Username Plugin (`username=NIM` for SR)         | Phase 2B SR login/logout, live active-account enforcement and first-password-change gate tested locally; provisioning/recovery and pilot UAT pending. |
| Primary database     | **External Supabase PostgreSQL (production for now)**                                   | Docker PostgreSQL is optional development-only; local manual SUPERADMIN backups remain available, disabled in production.                                                                      |
| ORM & schema         | **Drizzle**                                                       | Central schema and immutable migration history. Follow-up validated the chain on scratch PostgreSQL; remote state is recorded separately in Setup. |
| Workspace            | **pnpm 10.33.4**, pnpm workspaces, Turborepo                      | Project scaffold exists.                                                                                                                             |
| Shared packages      | `packages/api`, `auth`, `db`, `config`, `ui`                      | Some package content still scaffold-level.                                                                                                           |
| Tooling              | TypeScript strict checks, Biome, Varlock/environment schema       | Boundary checks, lint, types, offline/loadtest-tool tests and builds in verify:pr / CI.                                                                                      |
| Deployment           | Rumahweb VPS + Docker Compose + existing NPM | **Not deployed or production-proven.** Proxy/limiter, TLS/pool, secrets, operations and backup gates remain. |
| Development database | Supabase Development; optional disposable local Docker PostgreSQL | Never confuse successful Development migration with production readiness.                                                                            |

**Migration evidence:** Earlier phase-specific deployment statements below are historical. The [Setup migration records](setup.md) record later authorized staging work. This structural follow-up changed no migration and performed no remote database operation.

## 2. Logical architecture

```text
 Browser / mobile (SR and, later, mahasiswa/maba)
                         |
                    HTTPS / TLS
                         |
                  Web routing / HTTPS proxy
                     /         \
                    /           \
          apps/web (Next.js)   apps/server (Express: Node/Bun)
                    |                |
                tRPC client <----> packages/api (tRPC boundary)
                                     |
                              Domain services/policy
                                /            \
                      packages/auth       repositories
                                               |
                                          packages/db
                                               |
                                     PostgreSQL (Supabase)
```

**Non-negotiable boundaries**

1. **Browser/web does not access PostgreSQL directly.** Database access flows through protected backend use cases. Next.js server-side rendering does not become an alternative DB permission bypass.
2. **Authentication ≠ authorization.** Better Auth establishes the user/session; backend domain policies decide whether that user may operate on the event/session/row.
3. **Modular monolith first.** Multiple business domains share one deployment and database but do not share permission scope or reach into one another's private repository logic.
4. **Shared engine, separate domain owners.** MOD-03 Attendance is reusable; its HCO and Adaptif contexts must remain isolated by operator and eligibility policy.
5. Shared code is extracted only when there is a genuine reused, stable contract. Avoid a universal god-service or `shared/` folder as a dump for business rules.

## 3. Repository structure standard — feature-first and shallow

The current tree is documented in **Current module boundaries — ADR 0006** above.
Use one directory per stable business domain, with related files colocated. Identity
Accounts/Provisioning and Attendance Check-in are capability submodules, not new
independent domains. Do not create mandatory technical-layer directories or empty
future modules. Next.js route groups remain optional and existing URLs are retained.

### Test placement and navigation

- Small unit/policy tests stay beside their implementation (`*.test.ts`). Colocation
  is intentional; a directory per file type is not required.
- Large workflow suites use `tests/` with adjacent `fixtures/`; PostgreSQL suites use
  their owning capability's `tests/integration/*.integration.test.ts`.
- Event/Attendance atomic workflow tests live in `application/internal-events/tests`;
  frontend cross-feature workflows live in `apps/web/src/tests/workflows`.
- Submodules are internal capabilities, not separately deployable services. Consumers
  still use the owning module's public entry; do not expose each private file.
- Shared UI stays in `packages/ui` only for reusable primitives; shared domain business
  rules keep their owner. Avoid a general shared service or generic repository facade.
- Add directories when several cohesive files need navigation. File length is a review
  signal, not a requirement to split a coherent unit or build pass-through layers.

The tRPC boundary serves browser/server transport. Backend domains communicate through
explicit in-process public operations; they do not make loopback HTTP requests.
Future service extraction must replace that integration and redesign shared atomic
transactions/read consistency; moving a folder alone does not provide that guarantee.

### 3.1 Rules against unnecessary abstraction and nesting

| Rule              | Standard                                                                                                                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Primary grouping  | One directory per stable business feature/domain.                                                                                                                                                                |
| Default depth     | Keep small capabilities shallow; group growing capabilities such as accounts, sessions, Event form/detail. No one-file technical-layer subfolders.                                                                                                                          |
| File creation     | Introduce `.service.ts`, `.repository.ts`, `.schema.ts`, hooks or test files **only when responsibilities justify them**; not every feature must contain every layer.                                            |
| Subfolders        | Add a subfolder only when it groups several genuinely related files or a substantial **business subfeature** and demonstrably improves navigation. Do not group by file type reflexively.                        |
| Naming            | Directories in `kebab-case`; feature files use descriptive names with predictable suffixes, e.g. `attendance.router.ts`, `attendance.service.ts`, `use-attendance.ts`, `attendance-form.tsx`.                    |
| Imports           | Prefer feature-local imports. Keep a deliberate public API for cross-domain access; never import another feature's private repository or policy implementation directly.                                         |
| Common code       | Extract to app-level shared folders or `packages/ui` **after real reuse**. Avoid premature shared abstractions and overlapping design systems.                                                                   |
| Tests             | Co-locate relevant unit tests beside implementation, e.g. `attendance.service.test.ts`, rather than creating `tests/` for one file. Large integration/E2E suites may use a separate test harness when justified. |
| Existing scaffold | Evolve the current structure gradually. A folder-standard change is **not** a mandate for an immediate, broad relocation.                                                                                        |

### 3.2 Ownership of the top-level locations

| Location                             | Responsibility                                                                                                                                                 |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/app/`                  | Next.js URLs, page/layout files, loading/error boundaries and composition of features; no business-rule authority.                                             |
| `apps/web/src/features/{domain}/`    | Domain-owned React components, feature state/hooks, API integration, form validation and types **co-located in one feature folder**.                           |
| `apps/web/src/components/`           | Truly reusable UI within the web application; `packages/ui` owns reused design-system primitives.                                                              |
| `apps/server/src/`                   | Express/Bun entrypoint, transport wiring, runtime config, middleware and health endpoints; not the main location for domain use cases.                         |
| `packages/api/src/modules/{domain}/` | tRPC routers, business services, policy, domain data access, Zod validation and colocated tests.                                                               |
| `packages/auth/`                     | Better Auth provider, session and identity infrastructure. Account/organizational domain operations still require authorization in API modules.                |
| `packages/db/`                       | Drizzle schema/migration ownership and backend database integration; feature-local `.schema.ts` files are **Zod input schemas**, not duplicate Drizzle tables. |
| `packages/api/src/shared/`           | Stable, reusable transport/error infrastructure; never a dumping ground for business logic or an authorization bypass.                                         |

## 4. Frontend: co-located feature implementation

**Default example:** `apps/web/src/features/attendance/` may contain `attendance-view.tsx`, `attendance-form.tsx`, `use-attendance.ts`, `attendance.schema.ts`, and a test beside the behavior under test. These are **illustrative names, not mandatory scaffolding**. If one simple component and a typed tRPC call suffice, there is no requirement to invent an API wrapper, separate type declaration, hook, or validation module.

- **Routing vs implementation:** `app/` determines the URL, layout and page-level composition; the feature directory owns nontrivial UI and orchestration. Avoid duplicating the full `app/` route structure under `features/`.
- **UI state and server state:** a hook is useful only when stateful logic is reused or complex enough to extract. Use the existing typed tRPC integration rather than wrapping every procedure in a redundant function.
- **Validation and types:** use a feature-specific Zod schema when a form needs it; backend validation is mandatory regardless. Prefer inferred tRPC/Zod types over copied DTO interfaces.
- **Sharing:** keep attendance-specific UI within `features/attendance`, activity registration UI within `features/activity`, and general design-system primitives in `packages/ui`; do not place business-specific components in global `components/` solely to shorten an import.
- **Growth:** if a feature genuinely grows into multiple coherent business areas (e.g. `roster` versus `check-in`), evaluate business-subfeature extraction **when needed**. A subdirectory containing one file is not an architectural milestone.

Frontend still follows the established NEED boundaries: HCO event/roster screens for SR and Adaptif registration/attendance screens for general activities call the shared attendance backend with context-aware permissions; the UI never independently decides who may attend.

## 5. Backend: flat domains, clear boundaries

**Default example:** `packages/api/src/modules/attendance/` keeps `attendance.router.ts`, `attendance.service.ts`, `attendance.repository.ts`, `attendance.policy.ts`, and `attendance.schema.ts` **side by side**, with optional colocated test files. This is a **responsibility model**, not an obligation to create six files or six folders for every feature. For simple workflows, direct service-to-Drizzle access may be appropriate; introduce a repository abstraction when query reuse, transactional clarity or testing benefits justify it.

| Responsibility  | Common file name (when needed) | Purpose                                                                                                                                          |
| --------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Transport       | `attendance.router.ts`         | Typed tRPC procedures, input parsing, authenticated context and permission entry points.                                                         |
| Use cases       | `attendance.service.ts`        | State transitions, eligibility enforcement, orchestration and transactions.                                                                      |
| Persistence     | `attendance.repository.ts`     | Domain-owned reusable Drizzle queries. **Optional**, not a universal mandatory layer.                                                            |
| Access policy   | `attendance.policy.ts`         | HCO/Adaptif operator rules, KADEP HCO restrictions, invitation/registration eligibility. Extract when policy complexity merits a dedicated file. |
| Input contracts | `attendance.schema.ts`         | Zod validation/input/output; not the Drizzle database schema.                                                                                    |
| Tests           | `attendance.service.test.ts`   | Unit/integration tests next to the implemented unit; cross-domain E2E tests can be grouped by actual test suite later.                           |

**Preferred logical flow:** `tRPC router → business use case / policy → Drizzle access → packages/db → PostgreSQL`. This is a **call-direction constraint**, not a mandate for a separate class/file/folder per arrow.

- Route handlers should not accumulate business rules. Service-level checks also protect future jobs/internal callers from bypassing policies.
- Domain modules cannot directly import another module's private persistence implementation. Share explicit typed contracts/services; avoid circular references.
- Keep database transaction ownership clear: event publication + snapshot and registration quota + cancellation must be atomic. Attendance scan must enforce idempotency and single-record uniqueness.
- Do not copy a QR engine into `activity`. Use one MOD-03 attendance implementation and activity eligibility lookup through a constrained interface.
- Avoid generic `BaseService`, `BaseRepository`, pass-through API wrappers, one-method classes, duplicate type definitions, barrel files with no public-boundary benefit, and files/directories created purely for a template.

### 5.1 Domain-to-module mapping

| Domain folder  | Business capability / owner                               | Notes                                                                                                |
| -------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `identity`     | MOD-01; RnD/SUPERADMIN-controlled administration          | Better Auth provider configuration itself stays in `packages/auth`.                                  |
| `attendance`   | **MOD-03 shared**; HCO/Adaptif according to event context | One QR/session engine, context-specific eligibility/permissions.                                     |
| `events` | Internal Event lifecycle, invitations and evidence | Independent ownership; internal workflow still requires exactly one Attendance session. |
| `committee` | Reusable committees, divisions and member assignments | Existing relationship to Events is preserved. |
| `broadcast` | SR announcements | Historical author display via Identity contract. |
| `activity`     | MOD-06/NEED-007; Adaptif                                  | Event registration, quotas, cancellation; delivers registered-participant eligibility to attendance. |
| `resident`     | MOD-02 resident information                               | Student occupancy and official data sync separate from SR organizational identity.                   |
| `inspection`   | MOD-04                                                    | Policies/details await owner validation.                                                             |
| `complaint`    | MOD-05                                                    | Policies/details await owner validation.                                                             |
| `performance`  | MOD-07                                                    | KPI rules remain a different domain from attendance.                                                 |
| `inventory`    | MOD-08                                                    | Separate inventory lifecycle.                                                                        |
| Future domains | MOD-09–MOD-14                                             | Create when corresponding scope is approved.                                                         |

**Caution:** A `need-001` source folder is appropriate under `docs/modules/` for requirements history, but implementation belongs to the reusable business `attendance` domain and supporting `identity` domain. Do not create a different code tree per NEED or stakeholder department.

## 6. Authentication, identity and RBAC

### 6.1 Identity baseline

Backend organization: `identity/` retains the `identity.*` router, public Identity boundary, authorization policies, permission catalog and grants. Internal `identity/accounts/` owns account administration and SR period management; `identity/provisioning/` owns SR account creation, CSV parsing, credential preparation, provisioning and system-admin bootstrap. Existing services and tests remain intact, with domain tests colocated (including the cross-module `system-admin.integration.test.ts` in Provisioning). Server CLI entrypoints stay in `apps/server/src/scripts/`. This organization does not change public API contracts, authorization, account lifecycle, transactions or CLI behavior; consumers continue using `identity.public.ts` for operational Identity access.

- Use Better Auth with Username Plugin: **SR `username = NIM`**, preserving leading zeros as a string. Confirm status for a user before permitting protected actions; session alone is not an active-account guarantee.
- The user has one primary actor: `SR`, `MAHASISWA`, `ASUS`, `DITMAWA`, or dedicated `SYSTEM_ADMIN` (SA-03). SR attributes include exactly one department, one position and one building; **Inti** means the official INTI department; approved pair validation restricts executive positions to INTI and KADEP/SEKDEP/ANGGOTA to other departments.
- Pilot authentication accepts **SR and explicitly privileged SYSTEM_ADMIN only** (SA-03). Prevent public sign-up on backend, not merely UI. Phase 2C supplies guarded local CSV provisioning and temporary credentials; real imports/distribution still require approval; use real email addresses for eventual recovery, with SMTP settings only in server environment.
- `SUPERADMIN` is an explicitly assigned system privilege, separate from `actor=SR` and any department membership. SA-01 grants eligible active SUPERADMIN cross-department operational access, including HCO manual/audit and Adaptif policies. It never bypasses authentication/password gates, valid assignment, resource lifecycle, invitation/target validation, integrity or audit.
- Phase 2B enforces `user_profiles.must_change_password` on protected tRPC procedures and dashboard routes; Better Auth verifies the old password, rotates sessions and then clears the existing flag. Phase 2C implements local synthetic provisioning and credential output/recovery; SMTP/password recovery remain deferred Phase 2D work.

**Phase 2B implementation:** `apps/web/src/features/identity` contains login, password-change, dashboard, session and account-menu files; App Router pages compose them. `packages/api/src/modules/identity/identity.router.ts` exposes a minimal identity DTO. `packages/auth/src/sr-access.ts` reads current identity through Drizzle; Express injects initialized services into its application/context. SSR also calls Express/tRPC and never imports a database client. See [validation evidence](modules/need-001/resora-need-001-data-model.md#16-phase-2b-sr-authentication).

The read-only `/profile` page shares the authenticated layout and its first-password-change gate. `identity.profile` uses `protectedProcedure`, derives the user ID from the verified session and projects only personal fields and organization labels. The existing password-change form supports mandatory changes at `/change-password` and voluntary changes that remain on `/profile`; session verification and revoking other sessions are preserved. Theme preferences continue through next-themes. The shared account menu portals into the native mobile navigation dialog when used there.

Public auth POST requests require a configured trusted Origin. Signup and email login are unavailable; NIM uses the Username Plugin. Better Auth 1.7.7 limits login/password-change each to 75 requests per 60 seconds per IP/path bucket. Phase 8B selects its native database storage whenever auth configuration or process NODE_ENV is production; local/test keeps memory. A new `rate_limit` migration is prepared but unapplied. Database failures fail closed with a sanitized Express 503, never memory fallback. Express overwrites the limiter IP header using a single valid x-vercel-forwarded-for address only on genuine Vercel runtime (VERCEL=1); local/Docker uses the socket IP. Invalid/missing addresses share a fixed loopback fallback bucket, and proxy trust stays disabled. Original visitor preservation and ingress spoof rejection through the actual two-project Vercel rewrite still require Preview verification; header presence alone is not proof of that topology. Users behind the same NAT share the configured limit; no username-based bypass was introduced. Cookies remain HttpOnly, SameSite=Lax, and Secure for HTTPS auth URLs. Cross-site domains, HTTPS and production proxy behavior require deployment review, not relaxed validation.

**Phase 3 implementation:** `getActiveSr` reloads actor, active state, password-change flag, department/position/building and explicit SUPERADMIN in one indexed Drizzle join. `sessionProcedure` rejects invalid sessions/ineligible SR; `protectedProcedure` blocks pending password change. Pure functions in `packages/api/src/modules/identity/identity-policy.ts` consume this server identity after those gates. The public `identity.session` DTO stays unchanged. HCO membership grants internal operations; HCO + KADEP alone grants manual internal correction; ADAPTIF membership grants general operations/manual attendance without a KADEP requirement. No extra operator flag, generic permission engine, parallel session/provider or dummy endpoint is added. SUPERADMIN grants identity administration only, not an operational bypass.

**SA-01 (2026-10-13) supersedes the historical Phase 3 no-bypass clause above.** Existing Identity policies are the single source of truth and use live DB `isSuperadmin`, never substituted department/position. `identity.session` now exposes `canManageInternalEvents`, `canManageInternalAttendanceManually`, `canOperateGeneralActivity` and gated `isSuperadmin`. Sidebar consumes the existing backend operator capability, so non-HCO SUPERADMIN sees HCO management navigation. Event/QR and manual mutations reload eligibility/grant through Identity's public `getLiveOperationalIdentity` after event/session locks (before inserts for creation), then reuse the same policy. Identity/reference rows and present privilege rows are share-locked; revoked grants are not carried from earlier request context. The next request re-reads DB privilege without login refresh. Audit creator/recorder/operator IDs remain the authenticated user. No new role, engine, module or schema is added.

Organization code definitions and idempotent seed live in `packages/db/src/organization.ts`; the local-only server CLI reuses the provisioning target guard. CSV validates official codes plus active DB references and resolves building TEXT code to UUID. See [canonical lists](modules/need-001/resora-need-001-data-model.md#42-departments-positions-buildings--canonical-organization-dictionaries) and [matrix](modules/need-001/resora-need-001-data-model.md#8-server-side-authorization-phase-3). Phase 4 adds INTI and reusable pair validation without changing identity schema, authentication or runtime.

### 6.2 Authorization matrix for attendance

| Protected operation                                             | Needed principal + contextual permission                                                                                                           |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create, configure, publish, close internal SR event             | Active eligible `SR` with **HCO membership or explicit SUPERADMIN**, followed by resource/state checks.                                                                                    |
| Build/select internal SR participant roster and preview         | Same HCO/SUPERADMIN permission, limited to eligible active SR roster.                                                                                         |
| Issue/revoke/reissue internal SR QR; view/export complete recap | Authorized active HCO or SUPERADMIN operator and event of **SR_INTERNAL** context.                                                                               |
| Scan SR internal QR                                             | Active authenticated **SR**, present in **published event snapshot**, valid session/QR/location, not already checked in.                           |
| Manual insert/correct internal SR                               | Active eligible SR with **HCO + KADEP or explicit SUPERADMIN**, invited target and mandatory audit reason.                              |
| Create/update/cancel activity registration                      | Authenticated eligible RESORA user, controlled by open registration window and MOD-06 rules.                                                       |
| Configure/activate/revoke/close general activity attendance     | Active authorized **Adaptif or SUPERADMIN** operator, event of **GENERAL_ACTIVITY** context.                                                                     |
| General activity QR check-in                                    | Authenticated account, **successful active/non-cancelled MOD-06 registration**, valid QR/session/location, not previously checked in this session. |
| Manual insert/correct general activity attendance               | **Authorized Adaptif or SUPERADMIN operator**, valid registration target, mandatory reason and immutable audit; no KADEP requirement.                        |
| Update SR department/position/building/account active flag      | Explicit `SUPERADMIN` privilege with audit; HCO/Adaptif/ordinary RnD membership alone insufficient.                                                |

The uppercase context names above are **proposed code-level discriminators**, not confirmed persisted database enum names. Backend policy must check resource context, not just who owns the QR link or which page rendered the form. Policy tests include direct tRPC requests with forged department/position or another event ID.

### Event attendance scoring mode — F1

`events.attendance_scoring_mode` is nullable TEXT constrained to `INCLUDED` / `EXCLUDED`; NULL means unclassified. Migration `20261120162537_event_attendance_scoring_mode` adds the column without default/backfill and extends the existing event-audit action CHECK. SQL and Drizzle snapshot are versioned together; historical migrations remain unchanged.

`attendance.setScoringMode({ eventId, scoringMode })` returns `{ scoringMode, changed }`. Only operational HCO KADEP and legitimate SUPERADMIN may classify PUBLISHED/CLOSED events, including historical/archived events accessible under existing management policy. DRAFT is rejected. Identity's dedicated `canManageEventScoring` policy never consults explicit manual-attendance grants. The application locks event → session, then rechecks live Identity using existing locks before changing only the mode and normal update timestamp. Identical values return `changed: false` without writes/audit; the strict input accepts no client-supplied reason.

Every actual change atomically appends `ATTENDANCE_SCORING_MODE_CHANGED` with actor, event, timestamp, a nonempty server-generated reason derived from persisted before/after modes, and typed `{ attendanceScoringMode }` before/after states. Existing append-only guards and SUPERADMIN-only audit access remain unchanged. The safe audit projection exposes only the scoring field change, never arbitrary stored JSON. No roster, participant snapshot, session, QR, attendance or visibility state is changed.

Event detail adds `event.attendanceScoringMode` and `canManageScoringMode`, preserving its access restrictions. The “Penilaian Kehadiran” panel uses this backend capability, needs only a classification selection, shares the existing action lock/pending/error feedback, and refreshes attendance queries after success. Failed saves retain the prior displayed mode and form input; no optimistic update is used. DRAFT has no classification control. F1 performs no calculation or cross-event export; those remain F2–F4 scope.

Validation covers offline policy/transitions/DTO/UI callbacks plus disposable PostgreSQL migration ancestry, legacy NULL compatibility, audit rollback, concurrent identical writes, grant isolation and existing event regressions. Manual mobile UAT remains pending. **Migration approval is separate:** deploy the additive schema before code that selects the column. Prefer application rollback while retaining the nullable column/audit history. Dropping the column loses classifications; reverting the audit action CHECK would reject existing scoring audit records. Never delete immutable audits as a rollback shortcut. No shared DEV/staging/production migration is applied by this implementation.

F1 verification evidence: 11 focused scoring/UI tests, 90 focused event/Identity/UI regression tests and 14 disposable PostgreSQL event-administration tests passed; all 22 migrations applied locally and a pre-migration event retained NULL classification without other changes. Drizzle regeneration reports no schema drift. Typegen, repository architecture check, Biome, workspace typecheck, the 35-test offline load harness and web/server builds passed. The full `verify:pr` gate is **not green on this Windows host**: offline discovery ran 506 tests (486 passed, 20 failed), with 4 existing virtual-path architecture fixtures and 16 existing POSIX deployment-harness tests failing. Their source/implementation hashes match the base commit; they were neither modified nor skipped. Linux CI verification remains required before release.

### Cross-event attendance points — F2

`attendance.pointsRecap({ periodId, selectedEventIds? })` is a protected read-only query restricted by the separate `canReadAttendancePoints` capability to all eligible structural HCO members and legitimate SUPERADMIN. Non-HCO manual-attendance grants do not authorize it. Classification writes remain protected by `canManageEventScoring` (KADEP HCO/SUPERADMIN only). Identity's `readOperationalIdentity` revalidates the operator's account, tenure, active references, assignment and password gates inside the report transaction without row locks; write operations keep their existing live-lock helper. All report reads use one `repeatable read, read only` snapshot, so an in-flight correction cannot mix old and new data in one response. Authorization reflects that snapshot; this endpoint performs no writes.

Identity owns period metadata and the period SR roster through `readSrPeriod` / `readSrPeriodRoster`. Membership is keyed by userId, includes inactive/expired former SR and zero-event members, and excludes SYSTEM_ADMIN-only accounts. Roster name/NIM are current identity labels; each invited cell separately preserves historical participant name/NIM and structural/committee assignment snapshots. Events owns the bulk CLOSED-event and invitation queries. Starts-at filtering uses inclusive period calendar dates in PostgreSQL's `Asia/Jakarta` zone (exclusive midnight after endsOn). The eligible catalog retains VISIBLE, HIDDEN and ARCHIVED events. Omitted `selectedEventIds` selects all eligible non-ARCHIVED events; an explicit list selects exactly those eligible IDs, and `[]` selects none. IDs must be unique UUIDs (maximum 1000); unknown/out-of-period/ineligible IDs are rejected. One authoritative selection occurs before bulk invitation/attendance reads; no classification or visibility is changed. EXCLUDED, DRAFT and PUBLISHED events do not enter the matrix; CLOSED NULL-mode events remain explicitly unclassified. Attendance owns the bulk session/record join. There are six report SELECTs for SYSTEM_ADMIN and seven for SR operators, independent of event/member count, with empty invitation/attendance batches skipped.

Response: `{ period: { id, name, startsOn, endsOn, timeZone }, events, availableEvents, participants }`. `availableEvents` contains only eligible eventId/title/startsAt/scoringMode/visibility metadata, including archived choices. Selected events are ordered by startsAt/id and expose eventId/title/startsAt/scoringMode/context/historical committeeName/maximumPoints. Each participant has userId/name/NIM, ordered event cells, attendedCount, absentCount, eventCount, totalPoints, maximumPossiblePoints, unclassifiedCount and `scoringStatus: COMPLETE | PARTIAL`. Cells expose eventId, minimal historical snapshot, attendanceStatus, scoringStatus, points and maximumPoints. No GPS, QR tokens, credentials or audit JSON are selected for this report.

Only persisted SR `allSr === true` with an explicitly empty exclusion list yields maximum 10; all other INCLUDED rosters yield 6, including committees. Historical invitation counts are never compared with today's directory. Missing/unclear roster coverage conservatively uses 6; there is no inference from matching counts or live membership. A valid EARLY/ON_TIME record earns the maximum. LATE earns 7/4.2 through exactly 15 minutes beyond startsAt + session grace, then 5/3; comparison uses milliseconds. The stored timing class must agree with the current effective attendance timestamp and existing classifier. Invalid/missing session or inconsistent record data is UNSCORABLE with NULL points, never ABSENT/zero. A valid CLOSED-session invitation without a record is ABSENT/0. Uninvited cells are NOT_INVITED with NULL score/maximum and do not affect totals.

NULL-mode invitations add only unclassifiedCount and make the row PARTIAL, with NULL score/maximum. INCLUDED invitations increment eventCount even when attendance is unscorable; only valid records increment attendedCount and only confirmed missing records increment absentCount. Known roster maximums remain included independently of unknown earned scores. Thus partial totals contain known earned points and known possible maximums only; they are not a finalized evaluation. Earned totals accumulate in integer tenths to avoid decimal drift. Query/matrix cost is bounded by selected-period data, with in-memory output proportional to members × events; no N+1 queries, score persistence, cache, cron, UI or CSV export is introduced. F1 migration remains an independently approved deployment prerequisite and is unchanged in F2.

F2 verification: 89 focused points/F1/Identity/check-in/reporting tests passed (including 10 new points tests), plus 4 PostgreSQL integration tests on a fresh guarded disposable database covering historical membership, date/ID ordering, boundaries, snapshots, grants/revocation and a real concurrent correction under read-only MVCC. Typegen, architecture check, Biome, workspace typecheck, the 35-test offline load harness and web/server builds passed. Full `verify:pr` remains blocked on Windows: 496 PASS / 20 FAIL across 63 files. Before edits, the unchanged F1 baseline reproduced the same 4 architecture-path and 16 POSIX deployment-harness failures. They remain unchanged and were not skipped. Ubuntu is installed, but no Linux Node/Bun runtime was found; the Linux gate was not run and release verification remains incomplete. No shared database or F1 migration was modified.

### Attendance points matrix and CSV — F3

`/events/points` composes the Attendance feature behind the backend-derived `identity.session.canReadAttendancePoints` capability. The Events management entry uses that same verified SSR session (request-cached with the authenticated layout). The direct page redirects missing sessions, password-gated sessions and unauthorized users. API enforcement remains mandatory: `attendance.pointsPeriods`, `pointsRecap` and `exportPointsCsv({ periodId, selectedEventIds? })` authorize all eligible structural HCO members/SUPERADMIN and revalidate operational Identity in read-only snapshots. `identity.listPeriods` and all account-period writes remain SUPERADMIN-only; manual-attendance grants never expand scoring read access to non-HCO users.

The compact event filter keeps draft checkboxes separate from applied IDs; revealing archives does not select them. Reset default/clear require Apply; period changes reset filter/search/pagination. Matrix and CSV use the applied event set, with export freezing the displayed report IDs and blocking while a report changes. Empty selections retain every SR and display `Tanpa event penilaian`, not a final evaluation. Refresh preserves the applied selection.

`pointsPeriods` exposes only periodId/name/startsOn/endsOn. Period-level report identity adds `currentDepartmentCode/Name` and `currentBuildingCode/Name` with bulk LEFT JOINs, preserving inactive/expired period membership. These are **current assignments**, not period snapshots: the membership schema contains no historical department/building assignment. The UI and CSV explicitly label these columns “saat ini”. Event cells separately retain historical participant department/position/building/committee snapshots; no historical assignment is invented. Query count and F2 scoring are unchanged.

The page selects one period, searches name/NIM locally, pages 15 SR rows and horizontally scrolls dynamic event columns. A period-specific query key and identity check prevent displaying the previous period's result; no placeholder dataset is carried across periods. On-screen headers (matrix columns and the event filter) use event title and WIB date/time; a short ID (`#` + first 8 UUID characters) is appended only when two listed events share title and time, so they remain distinguishable without exposing UUIDs everywhere (`pointsEventDisplayHeadings`, user decision 2026-12-03). CSV headers keep the full event UUID for traceability (`pointsEventHeading`). Cells render numeric scores, “Belum dinilai”, “Tidak dapat dinilai” or “—”; scored absence remains numeric 0. Summary values come directly from F2. PARTIAL is “Belum lengkap”, with an explicit known-scores-only notice. Counts remain global, independent of search/pagination. Loading, denied/error/retry, empty periods/roster/events and export feedback are handled locally without polling.

`exportPointsCsv({ periodId, selectedEventIds? })` calls the existing `pointsRecap` engine once with the same selection semantics and serializes its complete ordered period roster, never the UI page/search. Columns: NIM, Nama, Departemen (saat ini), Gedung (saat ini), dynamic F2 event headers, Jumlah Hadir, Jumlah Tidak Hadir, Jumlah Event, Total Poin, Maksimal Poin, Belum Dinilai, Status Rekap. `points.contracts.ts` shares only presentation labels/headers/values with the client; no scoring algorithm is copied. UTF-8 BOM, CRLF, comma separation and the existing `csvCell` escaping/formula guard are retained. NIM uses the existing text marker, numeric scores are unquoted decimal-dot values, and UI decimals use Indonesian formatting. The safe filename contains period UUID/dates, never user-supplied names. Blob/download cleanup and a synchronous export lock prevent duplicate downloads. Generated data is not persisted and does not include GPS, QR tokens, credentials or audit JSON. Excel import should use UTF-8/comma/decimal-dot settings; desktop/mobile UAT remains separate.

F3 also corrects a **type-only F2 defect**: callback assignments made TypeScript infer only COMPLETE in the report DTO despite runtime PARTIAL results. The returned union is now explicit and has compile-time regression coverage; calculation behavior is unchanged. No schema, migration or dependency is added. The F1 schema still requires separate PM-approved application before shared-environment UAT. F4/release approval is not implied by CLI verification.

F3 evidence: 92 focused backend/UI/regression tests and 5 disposable PostgreSQL tests passed, including period-options authorization, account-administration isolation, current-vs-historical metadata, safe CSV and read-only export. Typegen, architecture check, Biome, workspace typecheck, 35 offline load-harness tests and both production builds passed. Full `verify:pr` ran 526 tests in 64 files: 506 PASS / 20 FAIL, the unchanged Windows architecture-path/POSIX harness baseline reproduced separately (4 PASS / 20 FAIL in those two files). No tests were skipped to conceal failures. Ubuntu still lacks a Linux Node/Bun runtime, so Linux verification is NOT RUN. Keyboard/focus/touch, physical Android/iOS and real Excel import/download remain PENDING MANUAL UAT; release verification is incomplete.

### Explicit HCO manual attendance grants — P1/P2

Identity's static `permission-catalog.ts` contains only `ATTENDANCE_MANUAL_MANAGE` under `HCO` / **HCO**, labelled **Input & Koreksi Absensi Manual**. Category groups the UI by department; `eligibleDepartment` independently restricts eligibility. `applicablePermissions()` filters metadata by the target's current structural department: HCO receives HCO; other departments receive no categories or placeholders. The global catalog remains complete. The catalog is code-defined; new codes require a reviewed additive migration. Categories and committee positions confer no authority. Existing synchronous intrinsic policies remain unchanged: all eligible HCO manage events, KADEP HCO and valid SUPERADMIN intrinsically manage manual attendance. Initial-password and mandatory-reset behavior continues to use the existing operational Identity gates.

Migration `20261026122216_user_permission_grants` adds server-only RLS table `user_permission_grants`: `(user_id, permission_code)` PK, noncascading user/actor FKs, grant/revoke timestamps and actors, supported-code and paired/ordered revocation CHECKs, actor FK indexes. PUBLIC/anon/authenticated privileges are revoked without client policies. It extends only the existing account audit action CHECK; immutable audit triggers remain intact. No historical migration is modified.

Protected SUPERADMIN-only `identity.permissionCatalog()` returns metadata; `identity.accountPermissions({userId})` returns a safe target summary and distinct `intrinsic`, `explicit`, `effective`, `eligibleForGrant` plus grant/revoke timestamps and the applicable catalog. The permission state includes its label/description even when the catalog is empty, allowing cleanup of an existing inapplicable grant. `identity.setAccountPermission({userId, permissionCode, enabled})` grants/revokes with live grantor validation. Eligible recipients are active, valid, ACTIVE-tenure HCO SR meeting existing operational/password gates. Intrinsic holders return `PERMISSION_ALREADY_INTRINSIC`; ineligible new grants return `PERMISSION_TARGET_INELIGIBLE`. Revoke remains allowed for inactive, expired, gated or out-of-HCO recipients. Repeated effective states return `changed:false` without extra audits; re-grant resets current grant metadata and appends history. `ACCOUNT_PERMISSION_GRANTED` / `ACCOUNT_PERMISSION_REVOKED` record actor, target, code, before/after active state and server timestamp atomically. Audit failure rolls back the grant.

`identity.public.canManageManualAttendance(dbOrTx, verifiedIdentity, lock)` owns the active grant lookup. Manual insertion/correction recheck after event → session → live Identity locks and hold a grant row `FOR SHARE` until commit; grant/revoke uses a per-target/code transaction advisory lock (including the no-row case) and `FOR UPDATE`, without event/session locks. Thus an authorized in-flight manual write may finish before revoke; an operation ordered after revoke is denied, including stale sessions. Management reloads live authorization after its serialization wait. There is no cache or logout requirement. Recap retains all eligible HCO readers; `canManual`, attendance audit access and session's `canManageInternalAttendanceManually` use effective permission. UI hints may briefly lag a concurrent revoke; mutations remain authoritative.

A stored unrevoked grant becomes ineffective outside HCO, without ACTIVE tenure, or while account/password gates fail. It becomes effective again if the same user returns to eligible HCO; revoke it to prevent that reactivation. A revoked grant never revives implicitly. No event/QR, Committee, Broadcast, advanced-edit, visibility/delete or SUPERADMIN authority is added.

P2 adds **Kelola Hak Akses** to the existing `/admin/users` account actions. Its separate AccountModal loads only the selected user, groups the backend catalog, and distinguishes intrinsic read-only access, explicit grants and current effective access. Ineligible HCO cannot receive a grant but existing grants remain revocable; out-of-HCO grants appear only under **Izin lama tidak berlaku**. If a former recipient now holds intrinsic access, its redundant explicit grant can be cleaned up separately without removing intrinsic access. Revocation requires inline confirmation. Pending mutations block duplicate submits and closing; failures retain selection and refresh server state. Successful writes update and invalidate only that user's permission query, without optimistic writes, polling or account-profile changes. Reopening waits for a fresh server read; target-keyed dialogs prevent selections crossing accounts. Account listing remains protected by SUPERADMIN-only backend APIs. P3 mobile/keyboard/focus and live revocation UAT remain pending. Migration `20261026122216_user_permission_grants` must be applied by PM to verified DEV before UAT; merging P1 alone does not prove it is applied. No remote migration or release is performed by P2.

Targeted verification: `bun --no-env-file test packages/api/src/modules/identity/account-permissions.test.ts packages/api/src/modules/identity/identity-policy.test.ts packages/api/src/modules/identity/identity-profile.test.ts packages/api/src/modules/identity/accounts/account-admin.test.ts packages/api/src/modules/attendance/tests/reporting.test.ts`; opt-in real PostgreSQL suite `packages/api/src/modules/identity/tests/integration/account-permissions.integration.test.ts` uses only a verified empty loopback `resora_identity_test_permissions` via `RESORA_PERMISSION_TEST_DB_URL`. It checks all migration hashes, RLS/FKs/CHECKs, audit rollback/idempotency, role/tenure/password transitions, intrinsic regression, manual insert/correct/audit and both revoke/write transaction orders with deterministic lock coordination. Existing account lifecycle integration is also run on a separate empty scratch database. Use the target-aware migration workflow in `docs/setup.md` only after separate operator approval for DEV/PROD.

P2 targeted CLI UI coverage: `bun --no-env-file test apps/web/src/features/identity/permissions/account-permissions-dialog.test.ts` uses the existing React hook/transport-double pattern, without a browser. Category and Identity/attendance regression tests plus the disposable PostgreSQL suite verify filtered catalogs, inapplicable grant cleanup and unchanged authorization. Actual dialog focus, Escape, responsive layout and cross-session revocation presentation require P3 manual UAT.

P2 read-only DEV preflight (`pnpm db:migrate dev --check`, 2026-10-26) verified the isolated configured DEV project with certificate/hostname verification and a compatible applied migration prefix. It reported exactly one pending migration: `20261026122216_user_permission_grants`. No migration was executed; manual UAT remains gated on PM applying it to the intended DEV target.

P2 verification: 104 focused offline tests (including 11 permission UI cases), 8 disposable PostgreSQL permission tests and 25 migration CLI tests passed. Workspace typecheck, scoped Biome, web/server builds and diff checks passed. The first web build stopped at the existing Next.js 16.4.0 security upgrade reminder; the repeated build passed with the warning still present. Dependency remediation is a separate release-readiness item, outside P2. No browser UAT, remote mutations, schema changes or dependency upgrades were performed.

## 7. Shared attendance engine and module contracts

**Principle:** common check-in mechanics, **separate eligibility providers and operators**.

```text
  NEED-001 / HCO                         NEED-007 / Adaptif
  -----------------                      ---------------------
  SR internal event                       General activity
         |                                    |
  Published invited SR snapshot            MOD-06 registration
         |                                    |
     Eligibility check <----- typed -----> Eligibility check
                     \                 /
                      \               /
                   MOD-03 Attendance
                  (session, QR, geofence,
                   record, audit, reports)
```

### 7.1 Event, session, challenge and record

| Concept                              | Technical responsibility                                                                                                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `events` / activity event reference  | Who organized the event, business context, schedule, publication/closure and policy configuration. Attendance owns current internal events; future Activity parent binding is deferred.                            |
| `event_participants`                 | For NEED-001, immutable **publish-time snapshot** of the final invited active SR after composable filters and manual include/exclude.                                                                         |
| `activity_registrations`             | For NEED-007, authoritative successful/not-cancelled registration and capacity allocation; **owned by activity domain**.                                                                                      |
| **`attendance_sessions`** | Explicit session active/closed state, event/context reference, configured operator/location/QR policy. NEED-001 **one session per event** initially; multiple sessions later only with approved requirements. |
| `qr_challenges`                      | Unpredictable token/challenge attached to session; activation, current challenge, expiry, revocation and controlled reissue.                                                                                  |
| `attendance_records`                 | Actual presence per **`(session_id, user_id)`**; effective time, immutable recorded time, timing classification and source.                                                                                   |
| `attendance_audit_logs`              | Immutable actor, time, reason and before/after changes, including manual inserts/corrections.                                                                                                                 |

Do **not** retain old `UNIQUE(event_id,user_id)` as the universal shared-engine uniqueness rule. The proposed new invariant is **`UNIQUE(session_id,user_id)`**, with a separately enforced entitlement to that session's eligible source. For one internal SR session/event, this still gives one attendance per event. This is a **conceptual design direction**, not an instruction to alter applied SQL before review.

**Current model baseline:** [the canonical data model](modules/need-001/resora-need-001-data-model.md) now follows composable active-SR selection, immutable publication snapshots, session-bound QR/records and domain-owned eligibility. Historical sections retain prior proposals/test evidence. **Phase 4 PM FINAL:** Attendance owns internal events; session has UNIQUE NOT NULL `internal_event_id` FK. Atomic create plus deferred inverse triggers enforce exactly one session at commit; binding cannot change. There is no standalone close-session API/UI. No shared registry or polymorphic design; future Activity association requires later review. See [open decisions](modules/need-001/resora-need-001-data-model.md#10-decisions-to-close-before-implementation--production).

### 7.2 NEED-001 event/attendance flow

1. HCO drafts an event with schedule, map point (Dorm Hall preset or a custom pin) and radius (default 20 m), grace period (default 15 min) and QR TTL (default 360 min). HCO selects **all active SR**, one/multiple departments, **all KADEP across departments**, specific individuals, or combined criteria. **Inti** means department INTI; **Inti+KADEP** unions it with every non-INTI KADEP, with explicit exclusion winning. Manual individual include/exclude applies to the **draft**.
2. A roster resolver produces a **deduplicated draft preview** from the current active SR directory and the explicit include/exclude set. The resolver must not change SR master assignments or treat an invitee as already present.
3. **Publish** re-resolves the final active roster from a consistent directory view; its transaction freezes the resulting participants and required historical identity/organizational snapshots, then makes the event discoverable by invited SR. Only title/description are confirmed editable afterwards; postpublication roster amendments are TBD.
4. HCO activates the attendance session and issues a **static verifiable QR challenge**. Default expiry = activation + six hours; configurable TTL, explicit revoke/reissue; no automatic rotation. QR expiration alone does not close the event.
5. QR scan validates live authenticated SR account, snapshot, session active state, **current** QR challenge, validity, location and uniqueness. The server chooses attendance timestamp; it may accept scans before scheduled start/after scheduled end **while both session and QR are valid**.
6. Presence record has `PRESENT` plus `EARLY`/`ON_TIME`/`LATE` using event start and configured grace; 15-minute grace boundary is **inclusive**. Missing invitees are `PENDING` until HCO **explicitly closes event**, then `ABSENT` is derived from no record.
7. KADEP HCO only may insert/correct manually for an invitee, using reason, effective time and append-only audit. Original record timestamp and source stay immutable; enforce transaction atomicity.
8. HCO explicit event closure atomically closes its one attendance session and invalidates the current QR; session activation/closure is distinct from event publication/scheduled end. There is no standalone close-session API/UI or reopen/cancel/republish in NEED-001. HCO recap/CSV begins from **all participant snapshot rows**, resolving the event's one session and joining records on `(session_id, user_id)`, not merely listing attendance records. Exclude tokens, credentials and raw GPS from exported data.

**Geolocation:** The browser provides a location measurement and its accuracy; the backend verifies distance (meters) from configured center (latitude/longitude). Client data and GPS can be spoofed; initial maximum accuracy is 20 m via one backend constant (adjustable to 30 m after UAT); event radius defaults to 20 m and is frozen at publish. Backend Haversine validation accepts distance <=radius; numerical inputs remain untrusted. Successful QR attendance stores only one DOUBLE PRECISION scan_lat/scan_lng/gps_accuracy_m package; no failed scan or continuous GPS history. General DTOs/recaps/exports omit raw GPS; dedicated audit access and retention require approval before Production/real pilot. Explain storage before GPS permission. Location failures do not create a record; KADEP HCO manual correction is the controlled fallback.

**Published policy:** final PM decision freezes roster, schedule and all session configuration (center, radius, grace, QR TTL); only title/description remain editable.

### 7.3 NEED-007 registration and Adaptif attendance flow

#### P2-01 registration configuration

P2-01 registration configuration follows the approved FR-REG requirements. It
extends existing Events records through Activity-owned configuration keyed by
event ID. An active KADEP creates the configuration for their current department
alongside an Events draft and its required inactive Attendance session in one
transaction. Subsequent configuration reads and writes require a live KADEP
assignment in that department. Existing event management permissions still
apply to the Events and Attendance workflows. The registration switch and
window are stored configuration. Participant acceptance and its relationship
to publication and attendance remain separate from this path.

Existing events without an Activity configuration have no recorded registration
department. The configuration procedures return `NOT_FOUND` for those events.
Initial configuration requires an approved ownership and adoption rule.

Authorized management responses include the event lifecycle and visibility, UTC
window timestamps, and server-evaluated facts for whether each timestamp has been
reached. A missing window produces unknown boundary facts. Reaching a timestamp
includes equality. Participant-facing publication and timing rules remain open,
including availability at either boundary or when no window exists.

REG-03 reuses the Events creation form for registration drafts. The frontend
defaults to registration enabled, no window, and unlimited capacity. These are
form defaults. Availability for participants remains undetermined. After
creation, the form opens `/events/[eventId]/registration`. The existing Events
list is scoped to internal event management, DT, or invitations. KADEP users
rediscover registration drafts through `/events?view=registration`.
`activity.listManagedEvents` checks live Identity and reads one page of the
department's Activity configurations, then batches the Events summaries for
those IDs in the same snapshot. The browser scopes the listing cache by account,
department, and page. It checks the server-confirmed account and department
before caching each response. The listing also includes disabled configurations.
Pages use offset pagination ordered by event ID. Page boundaries are stable
while the dataset stays unchanged. Inserts or deletes before an offset can cause
a repeated or skipped row between requests because each page has its own snapshot.

REG-04 stores Activity participant attempts against the event configuration and
Better Auth user. Uncancelled rows consume one slot. Cancelled rows retain their
timestamps and release one slot. The partial unique index permits one active
event-level registration per user in this phase. Class or session enrollment
requires a separately reviewed scope and corresponding uniqueness migration.
Foreign keys prevent deleting a referenced configuration or user and prevent
the Events cascade from deleting registration history. Slot consumption for
verification and waiting-list states remains undecided.
Registration, cancellation, and capacity updates acquire the Events row lock
before live Identity reads and Activity writes. Counts for writes are read
after locking under PostgreSQL read committed. A finite capacity cannot be
reduced below the active count. A future trusted policy callback must not open
a separate transaction that waits on the locked row. Transaction failures roll
back the write. No automatic retries are configured.
The manager configuration response includes that count and remaining capacity
(`null` means unlimited). The personal status query returns only the caller's
own registration. Participant catalog, detail, registration, and cancellation
routes remain unavailable pending the applicable eligibility, visibility,
timing, and cancellation decisions.

REG-05 displays the server's active count, configured limit, and remaining
capacity in KADEP settings. Quota exhaustion is separate from configuration
enabled state and participant-facing availability. The department listing
still displays configured quotas only.

The authenticated Events area lists the caller's registration history and
allows opening an owned attempt by registration ID. Event titles, schedules,
and descriptions are limited to visible published or closed events. A
restricted event is represented only by the caller's own status and attempt
timestamps.

KADEP registration settings support class/session names and quotas, a saved
waiting-list preference, and a confirmation requirement for limited-quota events.
Class settings leave event-level uniqueness in place until session enrollment is
approved. Waiting-list and confirmation settings do not run participant workflows.

The per-event registration report and CSV use the live KADEP department check
and a repeatable-read snapshot. The report includes active and cancelled
attempts, names, and timestamps. The list and CSV share a registration-status
filter and show event-wide totals. Confirmation and attendance metrics require
authoritative records. CSV exports over 10,000 matching attempts return an
error before reading participant rows.

#### NEED-007 attendance design

1. Adaptif configures a registration window and **limited positive integer capacity** or **unlimited** capacity. Successful registration immediately makes the participant eligible for attendance, until cancelled.
2. On a limited-capacity event, count/reserve seats **atomically** under concurrent requests. Full capacity → new request **rejected**, not queued or silently accepted. An eligible cancellation releases capacity; fresh applicants may register again **only while the registration form is open**.
3. Activity domain exposes a typed, backend-only **eligibility check for a given event and logged-in user**. A cancelled or nonexistent registration must fail. The student/maba login and account-provisioning mechanism is a separate dependency, not delivered by NEED-001.
4. **Authorized Adaptif operators** configure session location/radius, issue/revoke QR, activate/close sessions, and perform manual attendance/corrections with reasons and append-only audit. HCO is not in this workflow. Adaptif operator authority comes from active SR membership in `ADAPTIF`, not a mandatory `KADEP` title.
5. Check-in uses the shared Attendance service, but replaces SR snapshot eligibility with **current successful, uncancelled registration**. No duplicate records per session.

**Boundary:** Registration form, capacity and cancellation are implemented in `activity`; QR/geofence/check-in/manual audit in `attendance`. Shared code must not force registration on SR-internal meetings or invitee snapshots on Adaptif activities. Attendance for NEED-007 must be blocked until the non-SR authentication and registration lifecycle is ready.

## 8. Candidate API/tRPC contract boundaries

Phase 4 uses flat `attendance` procedures: `list`, `detail`, `directory`, `create`, `editDraft`, `editMetadata`, `preview`, `publish`, `activate`, `qr`, `revokeQr`, `reissueQr`, `close`. Future records/manual/Activity names below are illustrative only; no standalone session-close procedure is delivered.

| Domain                   | Candidate actions                                                                                        |
| ------------------------ | -------------------------------------------------------------------------------------------------------- |
| `identity` / Better Auth | Sign-in, sign-out, active-account gate, authorized roster/provisioning, privileged SR assignment update. |
| `attendance.events`      | `createDraft`, `previewInvitees`, `publish`, `updateAllowedFields`, `close`, `listEligible`, `get`.      |
| `attendance.sessions`    | `activate`, `qr`, `revokeQr`, `reissueQr`; closure only via event `close`.                                 |
| `attendance.records`     | `checkIn`, `ownHistory`, `byEvent`, `exportCsv`.                                                         |
| `attendance.manual`      | `insert`, `correct`, `auditHistory` (scoped to operator context).                                        |
| `activity.events`        | Manage activity fields, registration-window and quota (subject to activity creation policy).             |
| `activity.registrations` | `register`, `cancel`, `getOwn`, internal `isEligibleForAttendance`.                                      |

**Transport pattern:** `protectedProcedure` authenticates, Zod validates, domain service enforces operator/context/row policy, and repository/transaction enforces persistence invariants. Use typed DTOs; avoid accepting `actor`, department, KADEP status or target owner supplied by the client as authority. Separate API public types from raw DB row types. Add pagination/filtering and export streaming limits if volume requires them.

## 9. Database integrity, transactions and audit

### 9.1 Foundations already present

Four Better Auth core tables plus six identity-domain tables are part of the **applied Phase 2A schema chain in Supabase Development**. Continue through reviewed additive migrations; do not re-run, reset or edit applied migrations to backfill conceptual attendance changes. The database must remain private behind backend transport.

### 9.2 Domain schema — Phase 4 locally validated; records/audit proposed

- `events`: Attendance-owned internal schedule/roster/lifecycle; future Activity events remain Activity-owned. No generic event registry.
- `event_participants`: one row per SR invitee/event at publish, with required publish-time SR identity/organization snapshot for reports; Phase 4 stores NIM/name, department/position codes and building code/name.
- `activity_registrations`: active/cancelled participant registration per activity and a capacity-invariant strategy; source for NEED-007 eligibility.
- `attendance_sessions`: immutable internal_event_id UNIQUE NOT NULL FK, INACTIVE/ACTIVE/CLOSED, geofence/radius/TTL/grace and activation/closure. Future Activity parent binding is deferred.
- `qr_challenges`: NN session FK; partial unique current challenge per session; reviewed secure mechanism that redisplays the same static QR. A one-way token hash alone is insufficient for redisplay; only current/unexpired/unrevoked challenges on active sessions are accepted.
- `attendance_records`: uniqueness on `(session_id,user_id)`, immutable origin/source and recorded_at, effective attendance time, timing classification and successful-QR GPS evidence (MANUAL GPS NULL).
- `attendance_audit_logs`: append-only session/record/actor, original/updated values and mandatory reasons for privileged operations.

A universal attendance FK to `event_participants` is not part of the shared-engine baseline: NEED-007 eligibility is owned by Activity. Design eligibility through a **context-aware service/constraint combination**; keep hard database uniqueness and foreign keys where possible, without pretending a general FK can reference both event participants and activity registrations automatically.

**Atomic operations and race-safety:**

- Publish event and its final active SR snapshot in one transaction, preserving preview/publish distinction. Review concurrent membership consistency and one-session association enforcement with the parent binding.
- Create QR/reissue with transaction-safe “current challenge” behavior. Never accept an expired or revoked challenge, and never expose the raw token in logs/exports.
- Check-in locks event then session in the same order as Phase 4 lifecycle mutations; validate current signed QR, locked live eligible identity and immutable invitation before GPS and record lookup. Use server time after locks and return only an explicit attendance DTO. Insert attendance idempotently; use DB uniqueness to guard racing scans/manual entries. Avoid replacing the original `attendance_at` or `recorded_at` on duplicates.
- Capacity-limited registration cannot be implemented as an unprotected `COUNT(*)` followed by `INSERT`; use a transaction-safe locking/counter approach with clear cancellation semantics. Reject overflow.
- Manual changes and their audit entry must succeed or fail as **one transaction**; original source and original operation time remain available.
- Use server timestamps in **UTC**, display local dates in **Asia/Jakarta**; NIM stays a string; latitude/longitude use decimal degrees and distance/accuracy use meters.

## 10. Environment, secrets and deployment architecture

### 10.1 Local and Development

- Workspace commands follow existing package scripts, verified via `package.json` rather than assumed. Start the web app on its Next.js-supported runtime and the Express server on **Bun**.
- The current remote dev database is **Supabase Development**. Runtime backend connectivity uses a configured `DATABASE_URL` (Session Pooler); reviewed migration operations prefer `DIRECT_DB_URL` (Direct Connection). Do not silently fall back to a different DB connection when one fails; document and approve any deliberate alternative.
- Production uses external Supabase PostgreSQL for now. Docker PostgreSQL is an optional development service (`local-db`), not a production primary. Existing manual SUPERADMIN dump functionality remains limited to explicitly configured local Docker PostgreSQL; it is disabled in production. No scheduled synchronization or automatic restore/failover.
- Keep secrets in ignored environment files or deployment secret stores; env schemas/examples must have placeholders only. Do not embed private credentials, SMTP secret, raw QR tokens or user production data in source/tests.
- Maintain synthetic SR accounts in development until a PM-approved real roster has been supplied securely.

### 10.2 VPS production configuration / portable deployment

- The Main Server runs Next.js on Node 24 and Express on Bun as Coolify Docker Image applications with external PostgreSQL, behind Coolify's Traefik. The app containers publish no host ports. Vercel can operate in parallel under its separate ingress contract. [Main Server CI/CD](setup.md#11-main-server-cicd) · [Parallel operation](parallel-vercel.md)
- Browser auth/tRPC use the web origin through configurable Next rewrites; SSR uses the explicit backend URL and forwards the session cookie. Better Auth URL/trusted Origin stay the exact HTTPS web origin, with host-only cookies. No cross-subdomain cookie or proxy-trust relaxation. Never publish PostgreSQL or internal database/admin ports.
- Runtime uses only explicitly mapped `DATABASE_URL`; serverless Transaction Pooler is a candidate with pool max 1, short idle eviction, unnamed pg statements and verified TLS. No automatic Production connection selection; migration connections stay off the runtime. Live Transaction Pooler and Vercel packaging verification remain pending.
- Better Auth keeps its PostgreSQL limiter. Cloudflare and Traefik authenticate visitor-IP metadata through a private ingress token. Express strips the token and keeps proxy trust off. Its separate private listener handles cookie-only SSR sessions and database readiness. Development and Vercel retain their separate IP policies. [Ingress runbook](../deploy/traefik/README.md)
- Configure separate least-privilege access to external Postgres and operational secrets; test session behavior across the intended hostname design.
- Production readiness includes project/domain ownership, funding, monitoring, secure backup/restore, recovery targets, migration runbook, rollback/forward-fix plan, incident response and PM approval.
- Backup ownership and production Supabase subscription/point-in-time restore capabilities must be verified, not inferred from Development behavior. No production deployment is approved by this architecture.

### 10.3 Cloudflare R2 object storage — foundation 2026-11-24

**State:** Provider selected by PM; the local server-only adapter is implemented
on branch `feature/r2-object-storage-foundation`. R2 account, buckets, custom
domain, credentials and live compatibility remain unconfigured/unverified. The
existing `packages/ui/src/components/attachment.tsx` remains a presentation
primitive, not a storage integration. This foundation does not create an upload
API or file metadata schema; domain authorization, record binding and lifecycle
remain with the first consuming feature and require reviewed schema work.

#### Requirement coverage and first consumers

All 12 tabs of [FR Modul Sistem](https://docs.google.com/spreadsheets/d/1oDqX5oEaxT7wscJVUJHIsRL_y6rlSXeiVOiDTx2hr2Y/edit)
were inspected. Only P1 Approved requirements form the current implementation
baseline; see the [PRD](prd.md#2-governance-and-sources-of-truth) for decision counts,
source discrepancies and unresolved permissions. P2/P3/PX inform reuse only.

| Tab / capability | Storage implication | Delivery boundary |
| --- | --- | --- |
| P1-01 Penilaian & Analitik | Import validation/preview; exports generated from authorized data | FR-EVAL-015–018/021; permanent file archive not required |
| P1-02 Landing Page & CMS | Private drafts/previews; selected images; published public media | FR-CMS-002/006/009/010/011, FR-WEB-007/009/016/018 |
| P1-03 Pelanggaran | One mandatory private KTM photo; authorized report access; evidence retention | FR-VIOL-003/014/025–027; upload failure must not produce a complete report |
| P2-01 Pendaftaran Event | No explicit attachment upload requirement in inspected rows | Pending; do not invent poster/document upload |
| P2-02 Manajemen Prestasi | Potential private achievement evidence (FR-ACH-009/013); separate public selection if later approved | Upload/publication rows Pending; no automatic CMS integration |
| P2-03 Kebersihan Kamar | Potential private inspection photos (FR-CLEAN-008/016) | Pending; optional attachment and access rules not final |
| P2-04 Manajemen DT | No explicit attachment upload requirement | Pending; membership does not automatically grant storage access |
| P3-01 Penilaian Sesama SR | Structured responses/exports; no explicit attachment requirement | Pending; do not require R2 for questionnaire data |
| P3-02 Penilaian Maba ke SR | Structured responses/exports; no explicit attachment requirement | Pending; no assumed file archive |
| PX-01 Proyek Event | Tasks/progress; no explicit attachment requirement | Pending/optional; no speculative file feature |
| PX-02 Aspirasi Anonim | No attachments; moderated public text only via `/api/public/aspirasi` | Implemented without files; anonymity design in [module PRD](modules/aspirasi/prd.md) §4 |
| PX-03 Berita Acara SR Harian | Private photos (max 4, R2 private bucket, signed URLs after visibility check) | Implemented for internal reports; public version (FR-LOG-019..022) still pending, see [module PRD](modules/berita-acara/prd.md) |

#### Package, ownership and dependency direction

Use **one server-only workspace package `@resora/storage`** for R2 object
operations. It uses `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`.
The current API can create opaque UUID keys, sign private PUT/GET URLs (5-minute
and 1-minute expiry), read private metadata, copy a verified private object into
the public bucket with explicit content type/cache control, delete from either
bucket, and form a public URL. Use the S3-compatible endpoint and region `auto` per
[R2's SDK example](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/).
Do not install a separate SDK per domain or add a provider adapter framework,
generic CRUD router, standalone file service deployment, or media-library UI.

Responsibilities as implemented (decision 2026-12-02; this supersedes the earlier
proposal of one shared `modules/files` owner for every upload intent, which was
never built):

- `packages/storage`: configuration passed from the server; narrowly named
  signing, read/write, metadata, copy and delete operations as actually needed.
  It has no DB access, user permission logic or browser export.
- `packages/api/src/utils/uploaded-image.ts`: the one stateless verification
  pipeline (`promoteUploadedImage`: bounded read-back, signature/format/dimension
  checks, full decode, internal copy to the canonical key, post-copy check). It owns
  no tables and makes no authorization decision.
- Consuming modules (`violations`, `cms`, `daily-log`): each owns its upload-intent,
  media and audit tables, purpose-specific limits, authorization and error codes,
  and calls the shared pipeline. Keeping intents per owner preserves table
  isolation without duplicating logic; merging them would need a reviewed
  migration and gains no behavior.
- `apps/web/src/utils/image-upload.ts`: the one browser helper for local
  compression and the direct presigned PUT, used by every upload screen.
- `packages/db`: central Drizzle schema/migration composition as today. A consumer
  must not query Files' private tables. Compose record creation/attachment and
  audit atomically through owner operations sharing the DB transaction.
- `apps/server`: optional Varlock R2 configuration and storage-client construction
  injected through the API context; partial configuration fails startup and all
  values empty leaves local storage disabled. `apps/web`: file input/progress and
  direct upload using temporary URLs. Reuse the attachment primitive if
  appropriate; extract shared upload UI only for demonstrated common behavior.

The storage package is included in the architecture source graph and browser
runtime-import ban. Upload tables are declared under their owning module in the
boundary checker. Keep modules shallow; no mandatory service/repository layers or
empty future consumers.

**Data flow guarantee.** The API never receives file bytes from a client: tRPC
carries only `{ contentType }` (intent) and `{ uploadIntentId }` (completion), and
PostgreSQL stores only object keys and metadata (size, type, dimensions). The server
reads at most the purpose limit back from private storage once, solely to verify the
content before binding it, because a declared MIME type or HEAD metadata is not
evidence of a safe image.

#### Buckets, identity and access

Use separate **private and public buckets per environment**, not private/public
prefixes in one publicly exposed bucket: `resora-private-dev`,
`resora-public-dev`, `resora-private-prod`, and `resora-public-prod`. All four
are created in APAC with the default jurisdiction and `Standard` storage class.
Private contains upload staging, KTM and CMS originals/drafts; public contains
only explicitly published, verified media. Private buckets have no public URL.
The public dev bucket uses Cloudflare's rate-limited `r2.dev` URL; production
public delivery still requires a reviewed custom domain, not `r2.dev`. See
[R2 public access](https://developers.cloudflare.com/r2/buckets/public-buckets/).

Runtime uses separate bucket-scoped object credentials for dev and prod, not
account administration credentials; environment credentials must not cross
environments. Secrets remain server-only. The optional server env schema defines
account ID, scoped key, private/public bucket names and the public HTTPS base URL;
configure these only in the server secret store. The four buckets and their
baseline CORS rules are provisioned. Dev CORS allows the local web origin
(`http://localhost:3001`); production CORS allows the production web origin
(`https://resora.telkomdormitory.com`). Private rules permit only the required
upload/read methods; public rules are read-only. The private-prod `r2.dev` URL is
disabled. S3 credentials still need to be created and entered into each server
environment, and the production public custom domain remains pending because its
Cloudflare DNS zone is not connected to the account. The public-prod bucket has no
public endpoint until that domain is configured. Restrict browser CORS
origins/methods/headers to actual clients; CORS is not authorization. See
[R2 authentication](https://developers.cloudflare.com/r2/api/tokens/) and
[CORS](https://developers.cloudflare.com/r2/buckets/cors/).

R2's default rule aborts incomplete multipart uploads after seven days; no object
expiry lifecycle rule or bucket lock rule is configured. Keep this cleanup default
separate from the future business retention policy.

The browser submits a purpose and resource identifier, never an arbitrary trusted
bucket/key. Generate opaque keys without NIM, names or raw filenames. Metadata
needs an opaque ID, bucket role/key, purpose, uploader, declared and verified
size/type, lifecycle timestamps and technical state; store explicit domain FKs or
join rows for references. Exact schema awaits review. Store neither file binary
nor persisted signed URLs. A technical file state is not a Pelanggaran approval
status. A file ID or uploader identity alone grants no read/delete/attach access.

#### Upload, validation and binding

1. A protected domain procedure checks live Identity/permission, target resource,
   purpose, allowed format/count/size and quota before reserving a bounded upload
   intent in PostgreSQL. For a new report, bind it to the authorized creation
   intent until the report exists; no unrestricted attachment endpoint.
2. Frontend compresses the selected image locally, then requests an upload intent.
   Sign a short-lived PUT for a fresh private staging key with `If-None-Match: *`
   included in the signature. The browser sends the exact signed Content-Type and
   conditional header, uploads bytes directly to R2, then requests completion
   using the intent ID. R2 CORS must allow `If-None-Match`; CORS is not auth.
   The signer endpoint itself is rate-limited; declared limits do not prove actual
   size. No image compression library is installed in the frontend, so use
   `createImageBitmap` + canvas APIs rather than adding a dependency; recommend
   orienting from image metadata, resizing to at most 1600x1600 and exporting
   JPEG quality 0.82. Client settings improve upload size only; they are not
   security guarantees.
3. Completion rechecks live permissions and intent ownership/expiry. Read object
   metadata and bounded content; verify actual bytes/format, size and decodability
   against the purpose policy. Filename, browser MIME and HEAD alone are
   insufficient. Reject unsupported active content; apply resource limits to
   image decoding and import parsing. Numerical limits remain TBD.
4. R2 evaluates `If-None-Match: *` atomically for PutObject, so reuse/replay cannot
   replace an object while that key exists. Read a bounded snapshot, verify actual
   size/type/signature and fully decode within pixel/dimension limits. Do not
   trust client compression as validation. After validation, use R2 `CopyObject`
   internally to a fresh server-only canonical key that was never signed for
   browser writes; this avoids routing image bytes through the API server and
   avoids a second client transfer. Bind only this canonical key. Invalid or
   abandoned staging objects need cleanup after their presigned URL expires;
   report KTM objects follow the separate business retention policy.
5. In one DB transaction, consume the ready intent once, bind the canonical file
   to the authorized domain record and append the appropriate audit. Repeated
   requests return the recorded result; a file cannot be rebound to an unrelated
   resource. Recheck resource lifecycle/required attachment invariants under lock.
   Report creation needs exactly one verified KTM and affirmative building
   confirmation; cancellation does not create a report. Abandoned uploads expire.

[R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
use the S3 endpoint, not a custom domain, and are bearer capabilities until expiry.
Do not log their query strings or include them in audit JSON/browser persistence.
Set the expiry policy before implementation; do not assume one-time URLs or
immediate revocation after access changes. If immediate revocation is required,
review a backend-streamed read that checks access on every request.

#### Read, replace, delete and publication

- **Read/list:** list references through the domain's authorized DB query, not
  bucket listing. For KTM/drafts, recheck current report/editor access on each
  signed GET request, use short expiry and private/no-store responses; ensure any
  image proxy/optimizer cannot turn private bytes into a public shared cache.
- **Replace:** upload/verify a new immutable object, atomically swap the permitted
  reference with audit, then consider old-object cleanup. For KTM, retention of
  prior versions is a PM decision; do not destroy evidence by generic replacement.
- **Delete:** report soft delete preserves record/audit and does not delete KTM
  objects. Until retention and deleted-report photo visibility are approved, no
  automatic hard purge or new access route for deleted photos is introduced.
  Referenced/evidence files are not orphan uploads. Any physical purge checks
  reference/retention rules again and is retryable/idempotent.
- **Publish:** CMS promotes only explicitly selected, verified media to fresh
  public keys; originals remain private. Reusing a selected CMS image does not
  make every file uploaded by that editor public. Track which published content
  still references a public rendition. Never promote KTM or internal proof as a
  side effect of publishing a page.
- **Unpublish:** stop public page/media resolution, remove renditions that have
  no remaining authorized public references, and purge edge caches. Check the
  direct asset URL, not only the page. Persist pending withdrawal and retry on
  failure; do not report full withdrawal while origin/cache cleanup is pending.
  Update does not overwrite a cached key: use a new rendition and retire the old
  one. Asset reuse and withdrawal must serialize to prevent deletion of a newly
  published reference. A direct public bucket cannot recheck CMS status on every
  read; if the PM requires immediate revocation, use a publication-aware delivery
  gate instead and review its cache policy before release. Withdrawal latency is
  TBD; previously downloaded copies cannot be recalled.
- **Import/export:** Evaluation owns parsing, preview, duplicate checks and atomic
  import results. Use bounded temporary input; if an R2 import source is retained,
  keep it private with an explicit retention policy. Do not create a permanent
  media object for every import/export by default. Audit import provenance does
  not itself require indefinite storage of the original spreadsheet.

#### Consistency, operations and verification gates

PostgreSQL transactions cannot atomically commit R2 operations. Use small durable
DB work records for publication/withdrawal/cleanup retries where needed; a periodic
server job is sufficient initially, with no new queue service. Handle crash after
object write but before DB commit, commit with lost response, duplicate completion,
expiry during upload, cancellation, access revocation and transient R2 failure.
Cleanup needs a grace period covering in-flight URLs/uploads plus a live reference
recheck and concurrency guard; lifecycle rules must never expire referenced KTM
or media indiscriminately. Retry records must survive server restart.

PostgreSQL backups contain references, not object bytes. Define separate object
backup/restore, inventory reconciliation, credential rotation, storage/traffic
monitoring and recovery tests with synthetic private/public files. RPO/RTO,
retention, numeric quotas, cleanup intervals and purge authority remain TBD in
the PRD; provider durability or a second copy is not a verified backup strategy.

CLI verification for implementation must cover authorization/IDOR, inactive or
revoked actors, purpose/key substitution, invalid actual bytes/size, signed PUT
replay after validation, one-time binding, missing KTM, retries and concurrent
replace/cleanup, soft-delete evidence retention, draft/direct URL isolation,
shared media publish/unpublish and failed cache purge. Use a fake storage client
for offline tests; real R2/CORS/cache/restore checks require an explicitly approved
isolated environment with synthetic data. Browser/mobile UAT remains separate
and is performed only when explicitly requested.

#### Jira P1 traceability — inspected 2026-11-24

Board 1 resolves to RSA's `SCRUM board`. The complete P1-labelled board result
contains RSA-5–31, all To Do at inspection time; Jira state is not implementation
or release evidence. This is a documentation mapping, not a Jira mutation or a
new sprint commitment.

| Existing Jira scope | Required storage integration / boundary |
| --- | --- |
| [RSA-22](https://telkomdormitory.atlassian.net/browse/RSA-22), [RSA-23](https://telkomdormitory.atlassian.net/browse/RSA-23) | Shared R2 foundation, mandatory verified KTM, protected report/photo reads; RSA-22 already records provider choice and configuration/schema gates |
| [RSA-24](https://telkomdormitory.atlassian.net/browse/RSA-24), [RSA-25](https://telkomdormitory.atlassian.net/browse/RSA-25) | Audited edits/soft delete; no physical KTM deletion before retention decision |
| [RSA-20](https://telkomdormitory.atlassian.net/browse/RSA-20) | Same storage foundation, selected CMS images, private draft/preview validation |
| [RSA-19](https://telkomdormitory.atlassian.net/browse/RSA-19), [RSA-21](https://telkomdormitory.atlassian.net/browse/RSA-21) | Published renditions, direct URL/cache withdrawal and Prestasi CMS without P2 coupling |
| [RSA-11](https://telkomdormitory.atlassian.net/browse/RSA-11), [RSA-15](https://telkomdormitory.atlassian.net/browse/RSA-15) | Import/export; private transient input if needed, no assumed permanent archive |
| [RSA-30](https://telkomdormitory.atlassian.net/browse/RSA-30) | Future PX-approved public versions use the same publication boundary; no second Media approval and no PX implementation in P1 |
| [RSA-27](https://telkomdormitory.atlassian.net/browse/RSA-27), [RSA-28](https://telkomdormitory.atlassian.net/browse/RSA-28), [RSA-29](https://telkomdormitory.atlassian.net/browse/RSA-29), [RSA-31](https://telkomdormitory.atlassian.net/browse/RSA-31) | Preserve unresolved decisions; storage does not grant assessment access, choose thresholds, expose profiles or make categories mandatory |

Implement the shared storage foundation together with the first approved consumer
(KTM or CMS), then reuse it for the other; no disconnected package scaffold.
Review the schema and unresolved policy for that slice before implementation.
Keep rollout/verification status in Jira; do not mark these tasks complete from
this architecture amendment.


**Attendance excuse evidence (2026-12-11).** Attendance owns `attendance_excuse_media` and `attendance_excuse_upload_intents` and reuses this pipeline for photo/video evidence (max 3 files, 15 MB after on-device compression, video ≤ 60 s). Video bytes are checked at container level by the shared `packages/api/src/utils/uploaded-video.ts` (no server transcoding; the server may run serverless). The browser compresses video with `MediaRecorder` over a downscaled canvas (`apps/web/src/utils/video-compress.ts`). Signed GET URLs accept an optional expiry (default 60 s, capped at 1 h); excuse media uses 30 min so ranged (HTTP 206) progressive playback keeps working, and URLs are signed only by `attendance.excuseDetail`. Details: [NEED-001 implementation §9a](modules/need-001/implementation.md).

### 10.4 CMS Website (P1-02) — implemented 2026-11-30

The public landing page is a separate service and stack; RESORA provides only the
CMS editor UI and backend ([module PRD](modules/cms/prd.md)).

**Repository correction — 2026-12-06:** the landing frontend stays in the independent
`landing-page-asrama` repository. RESORA contains no `apps/landing` source or dependency
importer. Communication is server-to-server HTTP through the public CMS contract, with
separate package managers, images and deployments. Configuration comes only from each application .env through the existing loader;
there is no extra launcher/profile or alternate database configuration.
See the [API contract](modules/cms/landing-page-api-contract.md) and
`landing-page-asrama`.

- **Module:** `packages/api/src/modules/cms` owns the `cms_*` tables (migration
  `20261130021720_cms_foundation`, not applied to any remote database). Editor
  procedures live under the protected tRPC `cms.*` router and recheck
  `canManageCms` (Identity policy: active MEDIA SR or SUPERADMIN) inside every
  transaction.
- **Media:** upload intent → signed private PUT to `cms/tmp/*` → server reads the
  object, verifies signature, format and full decode with `sharp` → copies to a
  canonical private `cms/media/*` key. Publication copies each image referenced by
  PUBLISHED content to a fresh public key `cms/<uuid>` (`cms_public_renditions`).
  `syncPublicMedia` reconciles renditions after every state change under a
  transaction-scoped advisory lock: missing renditions are created, unreferenced
  ones are retired immediately (never served) and deleted from the public bucket;
  failed deletes remain retryable rows. R2 calls run inside that low-volume
  reconcile transaction; a rollback deletes copies it created. No periodic job
  and no edge-cache purge yet (TBD).
- **Public delivery:** `apps/server/src/public-cms.ts` mounts a cookie-less,
  read-only REST API at `/api/public/cms` before the credentialed CORS policy:
  `GET /taxonomy`, `GET /contents?section=&category=&categories=&page=&pageSize=` and
  `GET /contents/:slug`. `category` and CSV `categories` are mutually exclusive;
  union filtering, stable sorting and pagination/count happen in the database.
  CORS `*` without credentials; content list/detail/404 use `Cache-Control: no-store`,
  taxonomy retains `public, max-age=60, stale-while-revalidate=60`. Unpublished/draft slugs are
  indistinguishable 404s; DB failures are sanitized uncached 503s. Responses
  carry only slug, section/category, title, summary, body (plain text),
  public image URL/alt/size and timestamps. Rate limiting belongs at ingress.
- **Consumer and media:** the separate `landing-page-asrama` consumer uses a server-only repository entry,
  validated HTTP DTOs, a 5-second timeout and no-store fetch. Summary and detail
  models are separate. Only news/documentation may appear on `/berita/[slug]`;
  achievements are list-only. Null announcement summaries receive a plain-text
  fallback in the public DTO, never a DB rewrite. New versioned public image
  renditions use `max-age=300,must-revalidate`; older immutable objects/CDN expiry
  still require separate verification. No new database migration is needed.
- **Web:** `apps/web/src/features/cms` (`/cms`, `/cms/new`, `/cms/[contentId]`),
  navigation mirrors the `canManageCms` session capability.

## 11. Testing strategy and release gates

**Identity/RBAC tests:** deny public signup, invalid NIM, inactive user with an old session, direct request from non-HCO, ordinary HCO manual attempt, KADEP of another department, Adaptif attempting internal HCO operations, HCO attempting Adaptif events, unprivileged RnD attempting superadmin updates, forged client role fields.

**NEED-001 tests:** every roster builder filter and combination, explicit add/remove and deduplication, preview and publish snapshot, late department changes, session activation/expiry/revoke/reissue, QR scans outside scheduled time but within active QR, boundary geofence and 15-minute grace, duplicate and concurrent requests, manual KADEP audit and preserved source, explicit event close and absent projection, full CSV without sensitive secrets.

**NEED-007 tests (later):** account login and valid active registration required, no approval gate, limited/unlimited capacity, rejection when full, concurrent overbooking attempts, cancellation returns slot if form open, cancelled participant refused check-in, Adaptif-only session/multiple manual permissions and immutable audit.

**Engineering quality gate:** review SQL diffs before migration; type-check/lint/test; integration tests on disposable local database; inspect exact target and explicit approval before Supabase Development migration; UAT on appropriate devices and location conditions; stage/production backup and security review before release.

**Do not** treat a new directory tree, complete markdown spec, compiled UI, or successful identity migration as proof of attendance feature readiness.

## 12. Open technical/policy decisions

| Decision                                                                       | Impact                                            | Owner / timing                                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------- | -------------------------------------------------------------- |
| Postpublication invitee amendments / canceled/reopened events                  | Snapshot invariants, history and audit            | HCO + PM, before lifecycle implementation.                     |
| Radius/accuracy/TTL/grace bounds and indoor GPS tolerance                      | UX, spoof risk and field UAT                      | HCO/Adaptif as relevant + RnD.                                 |
| Manual effective timestamp bounds                                              | Audit and backdating controls                     | HCO/PM and Adaptif policy owner.                               |
| Future Activity/session binding (internal-only FK implemented)                                | DB ownership and FK design                        | RnD architecture review before attendance migrations.          |
| Future multiple attendance sessions per event                                  | UI, state and analytics                           | Not needed in NEED-001 MVP; approve only when use case arises. |
| Student/maba Better Auth onboarding                                            | NEED-007 authentication dependency                | Adaptif + PM + RnD before NEED-007.                            |
| Cross-department activity creation authority                                   | MOD-06 creation RBAC                              | Adaptif + PM; attendance operator rule already final.          |
| Privacy, raw coordinate retention, export logs, backup RPO/RTO and rate limits | NFR, production sign-off                          | PM + data owners + RnD.                                        |

## 13. Related documents and consistency obligations

- [System-wide PRD](prd.md): product scope, actors, owners, priorities and acceptance governance.
- [NEED-001 module PRD](modules/need-001/prd.md): current HCO internal attendance, composable roster and single-session requirements; INTI/session binding and configuration freeze are final; future lifecycle extensions remain out of scope.
- [NEED-001 acceptance scenarios](modules/need-001/acceptance-tests.md): active roster/session specifications aligned; dated identity test evidence retained; unbuilt domain tests await implementation.
- [NEED-001 data model](modules/need-001/resora-need-001-data-model.md): current roster/session/contextual eligibility proposal; event-reference storage and policy gates must be reviewed before Phase 4. Identity migrations remain intact.
- [NEED-001 PRD](modules/need-001/prd.md): approved behavior and user flows.
- [ADRs](decisions/README.md), especially attendance-related ADR: active roster/session decisions synchronized while dated Phase 2–3 history is preserved.
- [Setup and operations](setup.md): run commands, environment requirements, actual migration verification and deployment instructions.
- `AGENTS.md`: agent/developer execution guidelines, subordinate to business decisions and repository safety gates.
- **RESORA MAIN DOCUMENT**: approved IDs and requirement/decision mapping. Relevant official attendance FRs: NEED-001 `FR-086, FR-119–FR-130`; shared identity `FR-001, FR-094–FR-096, FR-101, FR-131–FR-132`; activity attendance NEED-007 `FR-044–FR-047, FR-133–FR-134` plus relevant registration/quotas FRs.

**Handover rule:** Never initiate event/attendance domain SQL migrations until the revised module PRD, acceptance scenarios, data model, and affected ADR all agree with the master FR and these owner/eligibility boundaries. This Architecture is **not** permission to mutate Supabase Development or production.

### Phase 4 implementation boundaries

`packages/api/src/transport/attendance.router.ts` retains the thin protected compatibility router; `contracts/attendance.ts` retains its input validation. `modules/events/` owns event facts, invitations, audits and roster resolution. `modules/attendance/` owns sessions, manual attendance, reporting and internal `check-in/`. `application/internal-events/index.ts` coordinates atomic lifecycle/QR workflows through both public interfaces. Domain tests are colocated; the mixed `attendance.test.ts` stays in Attendance. The public namespace remains `attendance.*`, with unchanged signatures and exports. Identity exposes `identity.public.ts` for current eligible SR directory and HCO policy; these modules do not read private Identity tables. Publishing obtains a locked consistent directory view and stores historical snapshots atomically. Event/session row locks serialize all lifecycle/QR mutations; partial unique current-challenge index is a second concurrency guard. Event/session creation and event/session/QR closure are atomic; exactly-one inverse and immutable binding are custom versioned SQL triggers. All HCO members can manage internal events regardless of creator; invited non-HCO sees PUBLISHED events only, without roster or QR secrets.

**Historical Phase 4 verification (later implementation is described above):** `attendance.public.ts` initially exposed backend-only QR verification for Phase 5. Stable signed payloads use HMAC-SHA256 and a domain-separated HKDF key derived from existing Better Auth secret. No raw bearer token is persisted; secret rotation invalidates signatures. `qrcode` is the only added runtime dependency, for actual PNG rendering. No new auth provider, permission engine or session system. Frontend `features/attendance/` reuses existing UI/tRPC with thin `/events` routes and existing session/password redirects. Four-table additive migration is applied only to guarded local scratch; remote application still requires PM approval. Check-in, records, audit, reports and future Activity integration remain unimplemented.

### Phase 5 check-in implementation boundaries

`check-in.ts` owns the transaction; `check-in-policy.ts` holds Haversine/timing and the single initial MAX_GPS_ACCURACY_M=20 constant. Attendance reads locked live SR eligibility via Identity public `getCheckInSr`, never private Identity tables; protectedProcedure continues existing auth/password enforcement. Locks match event?session lifecycle order; request time is taken after lock waits, invalid QR never discloses existing attendance, and insert uses UNIQUE(session_id,user_id)/ON CONFLICT DO NOTHING. Check-in responses select only own effective time/classification, status and event title; raw GPS never reaches general DTOs. PM applied `20261012032606_phase5_checkin` to Supabase Development. Read-only verification matched all five migration hashes, columns, indexes, constraints and enabled triggers. Eighteen distinct targeted PostgreSQL cases passed, including parallel duplicate, close, revoke/reissue and SQL origin/constraint checks. Twelve isolated fixture events were cleaned with existing data unchanged. Live inactive/invalid-assignment DB-profile reload remains unverified (service-context rejection tested); mobile HTTPS UAT is pending. Frontend `/scan` joins the existing authenticated shell, lazy-loads qr-scanner with worker fallback and stops media tracks after scanning and releases its worker/media on navigation or retry. No Activity, manual/audit/report or new auth system.

### Phase 6 manual attendance and reporting boundaries

Flat protected Attendance procedures: manualInsert, manualCorrect, auditHistory, recap, ownHistory and exportCsv. `manual-attendance.ts` owns transactions/state/participant checks; `reporting-policy.ts` owns time/presence/lateness/CSV rules; `reporting.ts` selects safe DTOs. Identity public getCheckInSr reloads/share-locks live operator and getActiveSrCandidate validates new targets without requiring their first-login completion. No direct private Identity table reads. Writes lock event → session → record; correction reads current locked before-state and commits/rolls back with audit. Recap uses read-only repeatable-read, own history is bounded/session-bound. UI reuses the shared shell, flat Attendance features and thin `/attendance/history` route.

KADEP HCO alone may insert/correct/audit attendance on PUBLISHED with INACTIVE/ACTIVE session or CLOSED/CLOSED, never DRAFT. Effective time must be <= server now and, for CLOSED, <= events.closed_at; CLOSED insertion requires explicit time. No scheduled-end cutoff or extra backdate window. Existing records of inactive historical invitees may be corrected, but new inactive/ineligible insertion is denied. Preserve original recorded_at, source, recorded_by_user_id, initial manual_reason and GPS; update only attendance_at/timing_class/updated_at and append mandatory-reason before/after audit atomically. Manual operations cannot reopen event/session/QR or change snapshots/frozen policy.

HCO recap/CSV starts from every invitation snapshot LEFT JOIN records by session/user. Presence is derived PRESENT/PENDING/ABSENT, with missing time/timing/source/duration NULL. Lateness is max(0, ceil(minutes after grace)), zero for EARLY/ON_TIME. Own history is session-user-only with bounded pagination, no arbitrary userId. UTF-8 CSV uses quoting/formula defense, an apostrophe text marker retaining NIM leading zeros without formulas, WIB timestamps and blank missing fields. No raw GPS, credentials or internal audit JSON. GPS/audit/export retention and export-access audit remain release decisions.

Phase 6 migration `20261012071912_phase6_reporting` was applied with separate PM approval to verified Supabase Development using Session Pooler 5432 and verified TLS. History contains six matching migrations, no pending migration. Seventeen real PostgreSQL test groups passed (12 rollback-based, five committed concurrency cases), including audit guards, rollback on audit failure, manual/QR uniqueness, correction chain and concurrent close. Six temporary events rolled back completely; one explicitly approved concurrency fixture remains CLOSED with two records/four immutable audits. Data outside the fixture was unchanged. Live inactive-target/historical-inactive and additional role combinations remain unverified; Phase 7 does not mutate remote identities or repeat those suites. Manual frontend/HTTPS field UAT remains pending.

### Phase 7 transport security and CI (2026-10-12)

Express rejects foreign Origin on tRPC and requires exact configured frontend Origin for unsafe methods before session/DB work; originless GET remains available for Next SSR. CORS grants credentials only to that exact origin. Auth endpoints retain Better Auth trusted-origin/CSRF checks, HttpOnly/SameSite=Lax/Secure-on-HTTPS cookies, closed public signup, mandatory-password and active-SR gates. Trust proxy stays false; development uses the socket and the production NPM path uses authenticated single-IP metadata (section 10.2). Live proxy verification and multi-worker limiter deployment remain release gates.

Express/Next add nosniff, DENY framing and strict-origin-when-cross-origin; Next disables framework disclosure and allows camera/geolocation only for self (no restrictive CSP that would break Next assets). Auth/tRPC HTTP responses use no-store. Frontend query errors use safe messages; scanner releases captured media tracks on stop/unmount/late start and invalidates Attendance queries on success. Manual mutation invalidation already refreshes recap/audit/history. Draft and manual datetime inputs explicitly use WIB, independent of device timezone; server storage remains UTC. Raw QR/GPS/credentials are excluded from general DTOs/CSV/logging; audit access stays KADEP HCO only.

**QR location reliability F1:** Buka Kamera starts high-accuracy geolocation alongside camera startup. Native Geolocation handles existing/prompt/denied permission without depending on Permissions API; blocked permission requires browser/device settings and an explicit retry. A cancellable watcher uses `maximumAge: 0`, a 20-second total window and the backend's unchanged 40 m accuracy limit (guarded by an offline consistency test). The first valid reading ends tracking; prepared readings older than 10 seconds are reacquired before submission. GPS failure preserves the decoded QR only in component memory for **Perbarui Lokasi**, which always starts a fresh acquisition; no check-in request occurs during location-only preparation. Stop, unmount and replaced attempts cancel watchers/timers and ignore stale callbacks. Each scanner instance owns a separate keyed video element, synchronously committed before construction: qr-scanner 1.4.2 delayed `pause()` cleanup and late startup completion cannot touch a newer instance's stream. Explicit cleanup reads only the owning scanner's video. The CLI regression reproduces overlapping startup A/cancel/startup B with the installed library's real lifecycle methods and synthetic media. A decoder attempt and synchronous submission guard prevent duplicate requests. Backend expiry/revocation still requires a new scan; geofence, eligibility, transactions and duplicate protection are unchanged. CLI verification: `bun --no-env-file test apps/web/src/features/attendance/check-in-ui.test.ts packages/api/src/modules/attendance/check-in/check-in.test.ts` and `pnpm --filter web check-types`. Actual permission prompts, device GPS behavior and mobile interaction remain **PENDING MANUAL UAT**; scanner restart/decoder improvements belong to F2.

Code Quality runs on dev, staging and main PRs. Docker Build runs on dev and staging PRs and exercises both loaded production images in an isolated Linux network. Pushes to staging and main use the same quality gate before publishing SHA-tagged images. After a successful main publication, `CD — Deploy to Coolify` sets both Coolify applications to the published SHA and deploys server then web, restoring the previous tag on failure. Releases that change migrations stop for a manual migration-first deployment. Schema and business compatibility remain separate release checks. [Main Server CI/CD](setup.md#11-main-server-cicd)

**QR scanner reliability F2:** **Mulai Ulang Pemindaian** explicitly destroys the old decoder/worker and owned media stream, replaces its keyed video, and starts a new instance without logout. It is available while scanning or initial startup is pending; repeated restarts are blocked during restart, and QR/GPS processing or submission cannot be restarted through a stale control. Stop remains available. F1 generation/ownership guards, GPS bounds and memory-only QR recovery remain unchanged. Native video readiness and track-ended events provide recovery hints; visibility pause/resume remains owned by qr-scanner to avoid competing frame loops. No automatic restart is triggered by ordinary empty frames.

`[ATTENDANCE_SCANNER]` console diagnostics contain only fixed `event` codes and an `attempt` ordinal, each code emitted at most once per camera attempt: startup/restart/failure, video ready/not ready, stream ended, technical decoder failure, frames without QR, QR callback/ignored callback, waiting GPS, submission, background/foreground and stop. `NO_QR_CODE_FOUND` is normal and produces no toast/error/network request; raw errors, QR tokens, GPS, user identity and authentication data are never included. A ready-video signal alone does **not** prove decoder frame progress; `FRAMES_NO_QR` proves at least one decode attempt and `QR_CALLBACK` proves callback delivery. Missing callbacks or a stalled private decoder still require device evidence; the reported device-specific root cause is unproven. Focused CLI tests cover restart, pending startup, the installed library's real delayed cleanup/visibility lifecycle with synthetic media, technical error sanitization, listener cleanup, duplicate guards and F1 GPS. Actual Android/iOS decoding, permission, background/foreground and camera restart remain **PENDING MANUAL UAT**. No scanner library/engine, backend rule, schema, dependency or deployment is changed.

**F3 regression review:** Two reproduced stale recovery hints were corrected: a later normal `NO_QR_CODE_FOUND` result clears only a decoder-failure hint; a ready preview backed by a live track clears video/old-stream hints. Playback alone cannot prove decoder recovery, and metadata from an ended track cannot prove video readiness. These changes do not stop/restart decoding or change bounded logging. Focused CLI verification covers transient readiness recovery, fresh GPS before QR, pending startup unmount, the F1/F2 lifecycle races and backend policy regression. PostgreSQL concurrency remains **NOT VERIFIED — ENV ACCESS** without a configured, verified migrated disposable target (`RESORA_IDENTITY_TEST_DB_URL`); no migration or seed is run during F3. Android/Chrome and iOS/Safari permission, GPS, restart, background/foreground, expiry/geofence and single-write UAT remain **PENDING MANUAL UAT**. For device reproduction collect model, OS/browser versions, permission state, UI phase and only fixed `[ATTENDANCE_SCANNER]` events; do not collect QR tokens, personal coordinates, credentials or session data. Device-specific decoder stalls remain an unproven hypothesis; F3 is review/UAT readiness, not release approval.

## Broadcast / Pengumuman SR — Fase B1

B1 implements only database, Identity policies and `packages/api/src/modules/broadcast/{broadcast.contracts,broadcast.service,broadcast.router}.ts`; [approved behavior](prd.md#63-broadcast--pengumuman-sr--b1). B2 frontend is described below; B3 UAT and production release remain pending. Notifications, targeting, attendance integration and schedulers remain out of scope.

**Storage:** additive Drizzle migration `20261026013410_dashboard_broadcast` follows `20261025050126_committee_event_snapshots`. `broadcasts` stores UUID, trimmed title/content, optional HTTP(S) link, creator/editor user FKs, publication/expiry/archive and creation/update timestamptz. Noncascading FKs preserve author references. CHECKs bound text lengths, URL protocol/length and `published_at < expires_at <= published_at + interval '168 hours'`. Indexes support publication/UUID ordering, unarchived expiry and FK lookups. RLS is enabled without client policies; PUBLIC/anon/authenticated grants are revoked following other server-only tables. Runtime uses the existing trusted server DB role, not a Supabase client role. Previous migrations and committee/attendance schemas are unchanged.

**Authorization:** `canReadBroadcast` accepts backend-verified eligible SR and valid SUPERADMIN; `canManageBroadcast` additionally requires structural INTI or structural KADEP unless SUPERADMIN. These policies neither read committee roles nor change event/attendance permissions. Protected procedures retain the password gate; services reload the live identity using existing locks/reference/tenure validation for reads and writes. A write locks its broadcast first (`FOR UPDATE`), then rechecks identity and ownership. Creator demotion/revocation/deactivation blocks later management. SUPERADMIN may manage others' broadcasts. History joins only the creator's display name, so creator deactivation does not erase historical announcements.

| API | Input | Result / behavior |
| --- | --- | --- |
| `broadcast.list` | `{view?: 'ACTIVE' \| 'HISTORY', limit?: number, offset?: number}` | Defaults ACTIVE/10/0; limit 1–50; nonnegative integer offset <= 1,000,000; `{items,total}`; newest publication then UUID descending |
| `broadcast.latest` | No input | Up to three ACTIVE DTOs, array or `[]`; client limit rejected |
| `broadcast.detail` | `{broadcastId}` UUID | Safe DTO including derived ACTIVE/HISTORY |
| `broadcast.create` | `{title,content,linkUrl?,expiresAt?}` | Server creator and timestamps; expiry defaults to +168h; returns `{id,publishedAt,expiresAt}` |
| `broadcast.update` | `{broadcastId,title,content,linkUrl?,expiresAt?}` | Full text replacement; omitted/null link clears it, omitted expiry preserves it; `{success:true}` |
| `broadcast.archive` | `{broadcastId}` | Owner with current manage permission or SUPERADMIN; `{success:true}`; no physical deletion |

`expiresAt` is an absolute ISO datetime with timezone. Strict Zod objects reject forged owner/publication fields, invalid dates, HTML tags, unsafe protocols and overlong text/links. Content remains plain text: B2 must render it as text, never raw HTML. Safe DTOs expose only `id,title,content,linkUrl,creatorName,publishedAt,expiresAt,archivedAt,status,canEdit,canArchive`; no profile, credentials or internal user IDs. Capability flags are presentation hints, never authorization.

**Time and concurrency:** use database `clock_timestamp()` after lock waits; compare to the same captured server time within the request. Edit preserves original `published_at`/`created_at`/creator. Expiry cannot be past/present or exceed the original seven-day window. Active means `archived_at IS NULL AND published_at <= now AND expires_at > now`; History means archived OR expired. Expired/archived writes return CONFLICT; archive/update serialize, so updates cannot reactivate an archived row. No restore/delete route exists. Stable errors include `BROADCAST_ACCESS_DENIED`, `BROADCAST_NOT_OWNER`, `BROADCAST_NOT_FOUND`, `BROADCAST_EXPIRATION_INVALID`, `BROADCAST_EXPIRATION_EXCEEDS_SEVEN_DAYS`, `BROADCAST_ALREADY_ARCHIVED`, `BROADCAST_EXPIRED`; unexpected write errors are sanitized. Listing uses fixed database time and, since B3, a REPEATABLE READ snapshot for items/count; concurrent changes appear on a subsequent request. Identity validation/locks remain active, and a concurrent incompatible identity update fails closed.

**Verification / reproduction:** `pnpm test:broadcast` runs schema/policy/input tests and an opt-in PostgreSQL suite; unset `RESORA_BROADCAST_TEST_DB_URL` skips live tests. For integration use only a newly created disposable PostgreSQL cluster and empty database `resora_test_broadcast`, explicit `postgresql://<scratch-role>@127.0.0.1:<scratch-port>/resora_test_broadcast`. The suite verifies connected host/port/role/name/empty schema before migrations and synthetic fixtures. It creates local Data API test roles; never point it at an existing operational cluster or Supabase. Dispose only that test cluster after execution.

B1 verification covers migration sequence/hash compatibility, unchanged snapshot ancestors, database CHECK/FK/RLS/grants, role matrix, live revocation/demotion, safe DTOs, ownership/SUPERADMIN override, expiry boundaries, pagination/latest/history, rollback and concurrent archive/update. CLI commands: `bun --no-env-file test packages/api/src/modules/broadcast/broadcast.test.ts packages/db/src/schema/broadcast.test.ts packages/api/src/modules/identity/identity-policy.test.ts`, separately the opt-in `broadcast.integration.test.ts`; affected DB/API/server typechecks, scoped Biome, backend build and diff checks. Migration application to DEV/PROD requires separate review and the existing `pnpm db:migrate <target>` workflow; none is performed during B1 implementation.

Local B1 evidence (2026-10-26): 55 focused offline schema/policy/input/migration-CLI tests and 31 committee/attendance/check-in regressions passed; eight integration test groups passed on verified PostgreSQL 18 loopback scratch storage, including all 20 migration hashes in order. Workspace typecheck (six packages), scoped Biome and server build passed. These results do not certify Supabase runtime-role grants or apply the new migration remotely. No browser UAT or B2 frontend is included.

### Broadcast frontend — Fase B2

`identity.session` adds the backend-derived boolean `canManageBroadcast`, using the unchanged B1 Identity policy. It is only a presentation capability: the B1 mutations still enforce live authorization/ownership. No structural-role comparisons or committee-role authorization exist in Broadcast components. Existing SSR session cache, authenticated layout, password gate and dashboard shortcuts are preserved; Broadcast adds no redundant identity polling.

`apps/web/src/features/broadcast/` contains the feed/cards, detail/form/confirmation dialog and small input/error/link helpers. Dashboard renders `broadcast.latest()` (at most three cards), `/broadcasts` calls `broadcast.list({view:'ACTIVE',limit:10,offset})`, and `/broadcasts/history` calls the HISTORY variant. The two routes reuse authenticated SSR session data. Active/History query keys include view and offset, with no previous-page placeholder data; shrinking totals clamp pagination before showing a corrected page. All readers can open View All/History; only backend-authorized controls are shown. History and its detail dialog remain read-only.

Detail/edit/archive fetch `broadcast.detail({broadcastId})`. Editors initialize only after a successful fetch after mount, then retain user input through mutation errors and conflict refetches. Create/update validate using the B1 input schema, convert blank links to NULL and optional WIB wall-time to ISO; unchanged edit expiry is omitted to preserve exact server timestamps. Empty create expiry uses the backend's +168-hour default; empty edit expiry preserves the current server value. Browser time is never authoritative for the seven-day rule. Publication/ownership are not editable. Archive is a separate explicit confirmation naming the announcement and its irreversible move to History; no restore/delete controls exist.

Dialogs use existing Base UI title/description/focus/scroll primitives, labeled global inputs and DateTimePicker. Synchronous refs block repeated submissions and closing during writes. Failures retain input and display fixed safe Indonesian messages; authorization/lifecycle conflicts invalidate Broadcast to refresh capabilities/status. Success invalidates only `trpc.broadcast.pathKey()` (latest/list/detail), then closes and shows a toast. A failed refresh does not misreport a completed write as failed. No optimistic updates are used. Queries are stale immediately and refetch on mount/default window focus; there is no polling, WebSocket or expiry timer. An already-open page learns expiry when refreshed/refocused/revisited; writes always recheck server state.

Content is rendered as escaped React text (`whitespace-pre-wrap`, word wrapping), with card excerpts and a full detail dialog; no HTML/Markdown parsing. Link guards accept only absolute HTTP(S), do not fetch metadata, and use `target="_blank" rel="noopener noreferrer"` with readable names. Responsive wrapping, scrollable dialogs and existing theme/tokens are reused without new dependencies or navigation redesign.

B2 CLI verification: `bun --no-env-file test apps/web/src/features/broadcast/broadcast-ui.test.ts packages/api/src/modules/identity/identity-profile.test.ts packages/api/src/modules/broadcast/broadcast.test.ts apps/web/src/tests/workflows/interaction-ux.test.ts --test-name-pattern '^(?!.*(?:CSV|csv|export)).*$'`. Tests execute actual JSX/callbacks with local hook/transport doubles and React server escaping; they are not browser E2E. Coverage includes latest/capabilities, pagination/clamping, detail fetch, inputs/WIB, create/edit/archive, confirmation, pending/cancel, conflict/error preservation and scoped invalidation. The existing B1 PostgreSQL suite is not rerun because its schema/business logic is unchanged. Workspace typecheck, scoped Biome, web/server builds and diff checks are separate validation gates.

Local B2 evidence (2026-10-26): **54 tests passed**, one unrelated CSV case excluded; workspace typecheck (six packages), scoped Biome, web/server builds and diff checks passed. New Next.js route types were regenerated using `next typegen` without TypeScript configuration changes. Installed Next.js 16.4.0 emitted an existing vulnerability notice and paused the first build; the identical retry succeeded after the reminder. Dependency upgrades are outside B2 and remain a separate security follow-up. No browser, database connection, migration, email or deployment was executed for B2.

**B2 handoff / B3 UAT gate:** B2 did not connect to or migrate DEV/PROD. B3's read-only DEV verification is recorded below. Browser/mobile UAT and production readiness remain separate approval gates.

### Broadcast verification — B3-A (2026-10-26)

Baseline `cb0f97a972ea4eeb982cdfa9b648408bbf47cdd3` on `feat/dashboard-broadcast`. No browser, browser automation, dev server, stress test or live application mutation was used. **READY FOR MANUAL UAT on isolated DEV; Production release remains blocked pending the security follow-up and PM UAT.**

| Gate | Executed evidence |
| --- | --- |
| DEV migration | `pnpm.cmd db:migrate dev --check`: PASS, verified project `unakmasqekglfsgcnbbo`, distinct from configured PROD, Session Pooler 5432, verified TLS/hostname and database/role identity, all 20 migration hashes match, zero pending/diverged |
| DEV schema (read-only) | BEGIN READ ONLY catalog queries: expected Broadcast columns/types/nullability, text/link/168h CHECKs, two noncascading user FKs, indexes, RLS enabled, no policies and no PUBLIC/anon/authenticated table privileges; no application rows read or changed |
| Offline focused/regression | 175 PASS across 14 files; seven mixed CSV/unrelated cases filtered out. Identity/session/password gates, Broadcast API/UI, Committee policy/UI/CRUD rules, SR/COMMITTEE roster, snapshot recap, manual attendance and QR authorization |
| Disposable Broadcast PostgreSQL | 12 PASS = 11 database cases plus target guard. Complete structural INTI/KADEP matrix, ordinary SR/SEKDEP denial, actual committee KADEP/PJ/PIC membership without authority, both SUPERADMIN actors, ownership, expiry, RLS/FK, rollback, deterministic pagination, two concurrent archives, archive/update and live demotion during a row-lock wait |
| Disposable Committee/Attendance PostgreSQL | 19 PASS = 18 database cases plus target guard; one mixed CSV export case excluded. CRUD, eligibility, division uniqueness/FK, rollback, event context migration, frozen historical snapshots, publication/committee mutation locking, manual attendance and historical recap |
| Static/build | Workspace typecheck (six packages), scoped Biome, web/server builds, diff checks PASS. First web build paused on the existing Next.js security reminder; identical retry passed with the warning still present |
| Browser/mobile/DateTimePicker interaction | **PENDING MANUAL UAT**. Hook/JSX and server-escaping tests do not prove calendar popovers, focus trap, touch, viewport layout or visual rendering |

Two narrow corrections: **MAJOR fixed** — READ COMMITTED let an archive between SELECT items/count return 11 items with total 10; list/latest now use one REPEATABLE READ snapshot. A deterministic real-PostgreSQL query barrier reproduces the failure before the fix and passes afterward. **MINOR test fixture fixed** — Committee's pre-Phase-3 migration subset previously included later Broadcast migrations; it now copies only the chronological prefix, preserving the intended upgrade test. No historical migration/schema/permission changes were made. Frontend tests additionally assert seconds-to-ISO and complete long-text preservation.

Reproduction commands (database suites require the existing explicit empty-loopback guards; never supply DEV/PROD URLs):

```powershell
bun --no-env-file test apps/web/src/features/broadcast/broadcast-ui.test.ts packages/api/src/modules/broadcast/broadcast.test.ts packages/db/src/schema/broadcast.test.ts packages/db/scripts/migrate.test.ts packages/api/src/modules/identity/identity-policy.test.ts packages/api/src/modules/identity/identity-profile.test.ts packages/auth/src/identity-access.test.ts packages/auth/src/password-policy.test.ts packages/api/src/modules/committee/committee.test.ts apps/web/src/features/committee/committee-ui.test.ts packages/api/src/modules/attendance/attendance.test.ts packages/api/src/modules/attendance/check-in/check-in.test.ts packages/api/src/modules/attendance/tests/reporting.test.ts apps/web/src/tests/workflows/interaction-ux.test.ts --test-name-pattern '^(?!.*(?:CSV|csv|export|protected Phase 6 routes)).*$'
# Dedicated fresh PostgreSQL 18 scratch cluster: 127.0.0.1:55438, role resora_b3_test.
# Set RESORA_BROADCAST_TEST_DB_URL only to its empty resora_test_broadcast database.
bun --no-env-file test packages/api/src/modules/broadcast/tests/integration/broadcast.integration.test.ts
# Set RESORA_COMMITTEE_API_TEST_DB_URL only to its separate empty resora_identity_test_committee_api database.
bun --no-env-file test packages/api/src/modules/committee/tests/integration/committee.integration.test.ts --test-name-pattern '^(?!.*manual attendance, QR duplicate/lifecycle gates and historical reporting).*$'
pnpm.cmd run check-types
pnpm.cmd --filter web build
pnpm.cmd --filter server build
```

Builds use synthetic loopback-only configuration, not DEV credentials. PostgreSQL suites verify host/port/database/role and empty schemas before writes; all writes are synthetic/local. Both databases use the unchanged migration chain; all 20 snapshot predecessors and unique IDs also passed static verification. The scratch cluster and temporary read-only verification scripts were removed after testing. There is no Supabase mutation, migration, seed, email or Production access during B3. CSV functional UAT is not repeated here.

**Open security release gate:** installed Next.js **16.4.0**, sharp **0.35.5**. Vendor advisories [GHSA-673q-mjm6-r5xr](https://github.com/vercel/next.js/security/advisories/GHSA-673q-mjm6-r5xr) (Critical 9.5, Cache Components/typed-array RCE), [GHSA-2464-fhr4-w9xw](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw) (Critical 9.5, SVG image optimization RCE on glibc Linux), and [GHSA-p3m5-59mp-jv5r](https://github.com/vercel/next.js/security/advisories/GHSA-p3m5-59mp-jv5r) (High 8.2, Server Actions DoS) include this Next.js version and identify **16.4.1** as patched. Repository inspection finds no Cache Components/`use cache` or `use server` declarations; sharp meets the vendor's SVG workaround. This narrows observed exposure, does not certify the deployed app as invulnerable. The [vendor recommends upgrading even without matching cache functions](https://nextjs.org/blog/nextjs-security-update-october-14-2026). Review/upgrade to a patched supported version and rebuild before Production; no dependency was upgraded by B3.

**PM manual UAT on Preview DEV:** (1) SUPERADMIN create and manage another user's announcement; (2) structural KADEP create/edit own; (3) ANGGOTA read-only and cross-user ownership denial; (4) Dashboard/View All/detail and more than ten synthetic announcements for pagination; (5) archive and verify History; (6) short expiry and correct active/history transition; (7) seconds/WIB/default/unchanged edit expiry; (8) keyboard Tab/Enter/Escape/Cancel, calendar/popover/focus and pending dismissal; (9) mobile touch/scroll/wrapping and HTTP(S) links; (10) refresh/reopen Dashboard, including revocation/conflict and retry feedback. All browser/mobile items remain **PENDING MANUAL UAT**, to be executed by PM rather than automation.

## SA-02 account administration

Identity owns flat protected `listAccounts`, `accountReferences` and `createAccount` procedures. All use `hasSuperadminPrivilege`; creation reloads/share-locks current identity/grant, validates active DB references, shares the CSV provisioning advisory lock and relies on DB uniqueness. The extracted `sr-account.ts` helper keeps Better Auth internal user/credential and profile creation shared with CSV provisioning; private backend auth configuration binds the adapter to the same Drizzle transaction. Account creation/audit are atomic and public signup remains disabled.

Thin `/admin/users` routes reuse the authenticated shell and add a session-backed admin layout gate. Backend session `isSuperadmin` controls desktop/mobile Administrasi navigation; direct backend authorization remains decisive. Listing has stable pagination (default 20, max 50), search and filters, and excludes credentials. Creation uses the existing tRPC client directly so the one-time plaintext response is absent from TanStack query/mutation cache and browser storage. Existing Express API `Cache-Control: no-store` applies; no credential URL/logging/email delivery is introduced. Success state is cleared when finished. Network/commit uncertainty tells the administrator to inspect the list before retrying, not that creation definitely failed. SA-02 was accepted by PM; its audit migration is tested locally during SA-03 and still requires remote application approval. No remote mutation or new deployment is performed.

## SA-03 dedicated administrative identity

Auth `getActiveIdentity` returns a discriminated SR/SYSTEM_ADMIN union; SR fields never exist on a system identity. SR participant contracts remain `getActiveSr`, directory/candidate and check-in reads. Authentication/session/protected procedures reload active identity/grant, and first-password-change clears the flag for both supported actors. Identity public `getLiveOperationalIdentity` share-locks profile/user/grant and validates current SR reference eligibility only for SR; it is not an attendance-participant resolver. Domain state/target/invitation/audit checks remain unchanged.

Session/profile/dashboard DTOs expose actor plus NIM for SR or username for SYSTEM_ADMIN. The existing layout, profile/password/theme/logout and sidebar are reused; system users see HCO/Administrasi, without Scan/own history. `SYSTEM_ADMIN` is the account actor, `SUPERADMIN` remains its required explicit privilege. Existing explicit SR grants still require valid assignment.

Standalone CLI bootstrap has no runtime startup path, public endpoint, imported `.env`, DATABASE_URL/PROD_* fallback or automatic migration. It verifies explicit target and the complete versioned migration hashes, uses an advisory lock for one dedicated account, and preserves private write-before-commit credential export. A nullable audit actor is permitted only for SYSTEM_ADMIN_BOOTSTRAPPED; ACCOUNT_CREATED still requires a real actor. Existing append-only guards remain. See [manual bootstrap/runbook](superadmin-bootstrap.md). SA-02/03 migrations and integration were exercised only on isolated loopback PostgreSQL, never remote databases.

### Event location picker (2026-10-19)

The Attendance event form loads Leaflet only in the browser, with OpenStreetMap raster tiles and visible attribution. Click/tap, marker dragging, and a keyboard-accessible center-selection button update the existing centerLat/centerLng payload; a circle previews the configured radius. Explicit zoom-in/out buttons, mouse-wheel zoom and touch pinch zoom are enabled; zoom level zero is preserved when synchronizing the pin. Tiles require internet access and send normal tile requests to OpenStreetMap; no API key is required. Existing edit capabilities and server coordinate validation remain authoritative. No schema change is required.

### Authenticated workspace presentation — implementation record (2026-10-19)

> This section and its dated subsections describe the existing implementation and verification state at the time they were written. They are not the target visual specification. The visual/navigation/theme/font/token parts are superseded by [Design System](design-system.md); product goals, permissions, API behavior and Architecture boundaries remain governed by PRD/ADRs and current code. Verify each technical claim against current source before changing it.

**Pre-refactor implementation snapshot (2026-10-19; visual rules superseded 2026-11-26):** The authenticated AppShell owns `.resora-workspace`, isolating workspace CSS from welcome/login. At the snapshot it used Geist, Lucide, shadcn-backed compatibility APIs, a white sidebar and RESORA red; the theme provider supported light/dark/system. These statements describe existing code at that date, not the approved target. For all future visual, typography, icon, token, responsive navigation and theme decisions, follow the [canonical Design System](design-system.md). Keep public `/` and `/login` isolated. Technical facts that remain relevant are the AppShell boundary, existing theme provider and component/API implementation; evaluate actual code before changing libraries or architecture. No specific primitive library is mandatory by this historical paragraph.

The dashboard stays a server component, uses the existing verified session and shows navigation according to SR/HCO/SUPERADMIN capabilities; it does not invent analytics or introduce polling. Dashboard content is limited to one greeting, a primary action and compact links; account identifiers are in a closed native details element. The event list shows title/status/schedule and a detail link, without summary metric cards or duplicated descriptions. Sidebar destinations are grouped into global SR features, HCO department operations and SUPERADMIN administration; creation actions remain in their management pages. Database backup is collapsed by default, with warnings still shown before its action becomes available. Account rows stack into name/NIM/status below 640px, with email/organization behind a native details element, and remain a complete table on wider screens; other wide operational tables retain their existing overflow containers. New workspace controls have at least 44px mobile targets. Source/CLI verification does not replace keyboard, screen-reader and responsive visual UAT at 375/768/1024/1440px in light/dark modes.

### Sidebar groups and icon rail (2026-10-19)

AppShell uses the official shadcn Base Lyra Sidebar/Sheet primitives with `collapsible="icon"`; a 72px desktop rail preserves clickable icons, accessible names, tooltip labels and the account dropdown when collapsed. Global, department and system administration destinations are separately configured in `config/navigation.ts` and filtered only by existing backend session capabilities. HCO is the currently implemented department group; no placeholder departments, permissions or future routes are introduced. The server remains authoritative. The active group follows management query state plus create/edit child routes.

Sidebar, Sheet and Avatar source is adapted from the official registry; unused optional primitives, cookie writing and the old native drawer are omitted. Existing shadcn Button, Tooltip, Skeleton and DropdownMenu are reused. The shadcn mobile hook is aligned to the existing 1024px desktop breakpoint. Mobile uses a focus-managed Sheet, closes on navigation and desktop resize, and always displays full labels independently of desktop collapse state. Sidebar surface/accent tokens match RESORA light/dark palettes. Width and icon feedback use 180–200ms transitions with reduced-motion overrides. Uiverse animated navigation controls were consulted as interaction references; implemented controls use shadcn primitives. Third-party license attribution is in `packages/ui/THIRD_PARTY_NOTICES.md`.

At the time of this implementation record, validation remained CLI-only; local browser UAT is now covered by the standing PM authorization and gate in [Design System](design-system.md). Keyboard/focus return, mobile nested account menus, rail tooltips and responsive animation still require explicit verification evidence. No database, remote environment, dependency installation or other page redesign belongs to this sidebar change.

### Workspace page presentation (2026-10-19)

Dashboard, event list and own attendance history reuse the existing shared shadcn Card primitives; the dashboard primary action uses a native Link styled with shadcn buttonVariants. Dashboard navigation retains the verified session capability matrix, with one primary action and separate workspace links. Event rows and history share a compact WIB date-range formatter; event rows expose schedule, status and detail action; history uses aligned desktop columns and stacked mobile articles with localized timing labels. Existing queries, server authorization and pagination contracts are unchanged. Shared page styles retain RESORA tokens, 44px actions and 180ms hover feedback with reduced-motion overrides. The shared inline loading spinner is adapted from Uiverse AHMED-MIT/curly-rabbit-4, uses currentColor and supports reduced motion; its source and MIT notice are recorded in packages/ui/THIRD_PARTY_NOTICES.md. No additional dependency is installed. Responsive visual and assistive-technology UAT remains required.

### Frontend consistency consolidation (2026-10-19)

Web Card, Button and Skeleton compatibility components now delegate to the existing shared shadcn primitives, preserving their public props, form button type, loading/disabled behavior and legacy content spacing. Profile and sidebar use the shared shadcn Avatar. Operational pages share the 72rem page container, with centered narrow account forms and an intentionally dark camera preview for QR contrast. Workspace cards use a 16px radius, controls use 12px corners, main actions retain 44px mobile targets, and labels use 14px text. Welcome/login layouts are preserved; login inherits the shared Button implementation.

Navigation links use native anchors/Next Link with shadcn buttonVariants rather than Base UI Button render anchors; sidebar and dropdown use their dedicated navigation/menu primitives. Existing backend capability gates, query contracts and operational actions are preserved.

### Event editor interaction (2026-10-19)

Create and existing FULL/LIMITED/METADATA edits continue to use one editor and the existing payload/mutation gates. Its form now has information, schedule, location/attendance and participant sections. Title/description stack, secondary grace/QR settings use native details, and the existing server-defined numeric bounds are exposed to native validation. A focusable error summary handles native invalid events, opens collapsed invalid controls and links to the field; time/API feedback remains supported. Browser focus/reading-order acceptance still requires UAT.

A disabled fieldset freezes form controls while saving; the existing submission lock also guards location updates, and the picker explicitly disables editable map/preset controls. The single submit action remains in the semantic form and uses a sticky action area offset above mobile quick actions, with selected count and clear draft/audit wording. Native disclosure keeps Dorm Hall compact, automatically opens the map for custom location selection, and moves precise coordinates to secondary details. Leaflet's existing ResizeObserver invalidates the map when its disclosure opens. Keyboard, zoom, dragging and OpenStreetMap attribution are preserved in source. All interaction/collision and map behavior needs browser UAT.

Participant group and individual review areas are separated visually; individual identity uses name then NIM/organization, with a 44px checkbox label target. Union/exclusion rules, cross-page selection, advanced-edit reasons and server eligibility remain unchanged. Loading uses shared shadcn Skeleton; failures use the existing error helper and a retry action rather than attributing every failure to HCO access.

### Date/time controls and detail panels (2026-10-19)

Event start/end and effective manual-attendance timestamps now use shared DateTimePicker, composing official shadcn Base Lyra Calendar/Popover with React DayPicker 9.14.0. Dates can be chosen from an Indonesian calendar or entered as YYYY-MM-DD; hours/minutes use 24-hour selects, with seconds retained for manual attendance. The component emits literal local date/time strings; existing Attendance WIB parsing remains responsible for ISO conversion. Invalid/overflow dates participate in native validity and the editor's error summary. Clearing an optional manual timestamp remains empty for existing server-time behavior. Popovers portal into the nearest native dialog when used by the manual-attendance modal.

Password visibility actions share an absolute full-height 44px-wide control with no press translation; credential state, aria-pressed and submit behavior are preserved. Shared CardHeader has complete padding even when the body is hidden; subsequent body spacing is adjusted with explicit data attributes, and action controls stack on mobile. Event audit actions live in the header; their bodies stay hidden and requests stay lazy until expanded. Closure remains explicitly confirmed and uses the existing operation/capability gates. No deployment or data/schema mutation is part of this change.

### Text containment and analog clock input (2026-10-19)

Event information uses an explicit minmax(0,1fr) single-column grid and shrinkable labels/content. Shared Textarea uses fixed field sizing, zero minimum inline width, wrapping of unbroken text and vertical resizing. Workspace textarea rules preserve a 6rem minimum height, bounded vertical scrolling and 16px mobile text rather than inheriting the 44px single-line input minimum.

DateTimePicker now composes timepicker-ui 4.5.0 in inline mode inside the existing shadcn Popover. Users can drag clock hands, switch the library's clock/keyboard view or type a 24-hour time directly. Time controls enable after a valid date is selected. Confirm commits the selected time; cancel leaves the draft unchanged. Optional seconds and empty manual timestamps retain their prior contracts. The library owns only an isolated uncontrolled input/clock container; initialization/destruction are effect-scoped, and native-dialog popover containment remains supported. RESORA clock palette/sizing use library CSS variables and respect reduced motion. Browser drag/touch, focus and responsive containment still require UAT.

### Administrator account directory cache (2026-10-19)

`identity.accountSnapshot` returns the full projected SR directory to a live authorized SUPERADMIN. The existing bounded `listAccounts` API remains available. Kelola Akun filters name/NIM, department and status and paginates this snapshot locally; typing does not submit or request another page. TanStack Query retains the snapshot in memory until explicit refresh, account mutation invalidation, logout/login or document reload. No personal directory or credential is persisted in localStorage. Authorization and operational eligibility are always server-derived, independent of this display cache. Full-roster payload size should be reassessed if roster volume becomes large.

Administrator reset uses a privileged transaction to lock the target SR profile, replace its credential with a Better Auth hash, revoke all target sessions and append `PASSWORD_RESET`. `password_reset_required` enforces rotation even for ordinary SR; successful native password rotation clears it with the initial-password flag. The one-time plaintext response is held only in component state, not TanStack cache, storage or audit. A failed/lost response must be treated as uncertain and a new explicit reset can issue a fresh credential. Dedicated SYSTEM_ADMIN accounts are outside this reset endpoint's target scope.

### SR tenure model and renewal (2026-10-19)

Two additive tables, `sr_periods` and `sr_period_memberships`, retain period definitions and historical membership. The membership FK targets `sr_profiles`, excluding dedicated administrators at the database boundary; its composite key prevents duplicate assignment and the reverse FK is indexed. Existing `account_audit_logs.details` records period creation/extension before/after values and per-user assignment using the append-only audit guard. Period writes serialize on an Identity advisory lock and recheck live administrative privileges inside each transaction. Extension only increases the end date; renewal appends a membership rather than replacing the old one. Manual inactive state is never reset by assignment.

The account snapshot includes period history and a statement-time, Jakarta-calendar tenure projection. The UI can create periods, extend a shared period and assign up to 200 selected members per operation across account pages; new-account UI requires a period. Existing provisioning/API clients may create unassigned records, which must be assigned before login once enforcement is enabled. No existing roster is modified or assigned by the migration. These commits are preparatory until the accompanying access enforcement is included.

Tenure enforcement is implemented in live `getActiveIdentity` and Identity's active directory/check-in/manual-target interface. Only SR with a current period is eligible, including SR with SUPERADMIN; SYSTEM_ADMIN bypasses tenure only, retaining active-account/grant/password checks. Expiry is a computed archive state rather than a scheduled destructive update or an overloaded `is_active` flag. Renewal therefore preserves manual deactivation, account IDs and historical records. No cron or table movement is needed. Directory reads re-evaluate statement time after row-lock waits. Correlated tenure/history SQL explicitly qualifies outer table and column identifiers so single-table Drizzle projections cannot accidentally match another SR's memberships.

The native username plugin verifies the password before the session-create hook. That hook emits `SR_TENURE_EXPIRED` with `maaf periode jabatan anda telah purna` for expired SR, or `SR_TENURE_NOT_ACTIVE` for unassigned/future-only SR; wrong credentials retain the generic denial. Existing sessions are rejected on their next protected request. The account list derives display state from cached dates using the Jakarta calendar (checked every minute), so midnight does not require a directory refetch. Server eligibility never uses client time or cache.

The public Express `/api/auth/change-password` route uses `handlePasswordChangeRequest`: a transaction-bound native Better Auth instance locks the same profile row as administrator reset before revalidating the session and verifying/updating credentials. Credential replacement, session replacement and gate release therefore serialize with reset; a stale password-change request cannot overwrite a completed reset. Error responses after possible writes roll back, including failed replacement-session writes. Native 400 validation/password-mismatch paths occur before credential writes and commit their production database rate-limit counters. Missing server auth configuration fails closed with 503. Internal code must use this transaction-bound handler for HTTP password changes, not invoke a separate unguarded native rotation path.

Opt-in legacy test suites explicitly assign synthetic active tenure through the loopback/scratch-only `sr-tenure.fixture.ts` helper, rather than weakening production unassigned-account denial. They remove fixture memberships before deliberate profile cleanup/reassignment. The dedicated bootstrap suite uses an isolated ignored credential root and cleans it afterwards; tests do not change private-directory permissions belonging to the user.

The tenure tables have RLS enabled and no direct client policies. The `sr_tenure_server_only` migration revokes privileges from PUBLIC and existing `anon`/`authenticated` roles to counter staging's automatic public-table grants, including privileges outside RLS such as TRUNCATE. Database access remains server-only through a role allowed to access the tables; the configured staging runtime role was verified to bypass RLS. These grants are scoped to the two new tables, with no global default-privilege changes.


### Administrator management UI and maintenance boundary (2026-10-19)

`/admin/users` is the cached account directory; `/admin/periods` is the period workspace. Both use the same server access guard and shared TanStack account snapshot. Search, selection and pagination stay local. Successful writes invalidate the snapshot; explicit refresh remains available. The shared Base UI/shadcn dialog provides focus containment and accessible title/description; plaintext reset credentials remain only in component state and are cleared on close. Component sources and adapted Uiverse decoration are recorded in [UI attribution](ui-attribution.md).

Identity `updateAccount` / `archiveAccount` recheck live SUPERADMIN authorization inside the transaction, lock the SR profile, validate the expected profile timestamp and revoke target sessions atomically with the write/audit. Updates validate active organization references and allowed department/position pairs; NIM/privileges cannot be forged through these inputs. Email changes clear email verification. The existing `is_active=false` flag represents manual archival; no additional archive table/column or destructive delete is needed. Period-driven purna remains derived separately. SYSTEM_ADMIN cannot be targeted through SR maintenance.

Migration `20261019033819_admin_account_maintenance` only expands the audit action constraint with ACCOUNT_UPDATED and ACCOUNT_ARCHIVED; it does not rewrite historical records or change user data. Existing audit append-only enforcement stays intact. The new migration must precede edit/archive use; it has been exercised on isolated local PostgreSQL, not applied remotely in this task.

### Manajemen Kepanitiaan — Fase 1–4

Satu kepanitiaan (misalnya Welcoming Day) dapat dipakai oleh beberapa event absensi. Fase 1 menyediakan schema/policy; Fase 2 menyediakan CRUD tRPC dan UI; Fase 3 menyediakan event/snapshot independen; Fase 4 menyediakan rekap/filter per event dan implementasi CSV 14 kolom. Validasi fungsional CSV **PENDING UAT Fase 5**. Perubahan kepanitiaan tidak menulis ulang bukti kehadiran historis.

- `committees`: UUID, nama nonblank, deskripsi default kosong, pembuat FK ke `user.id`, serta waktu pembuatan/perubahan `timestamptz` sesuai konvensi Drizzle.
- `committee_divisions`: divisi dinamis milik satu kepanitiaan. Nama nonblank dijaga unik per kepanitiaan melalui indeks `(committee_id, lower(btrim(name)))`; nama yang sama boleh digunakan oleh kepanitiaan berbeda.
- `committee_members`: PK `(committee_id, user_id)` membatasi satu divisi/jabatan per SR per kepanitiaan. SR dapat mengikuti beberapa kepanitiaan. `user_id` mengacu ke `sr_profiles.user_id`, sehingga akun sistem tidak menjadi anggota SR. FK komposit `(committee_id, division_id)` mengacu ke unique `(committee_id, id)` milik divisi, mencegah divisi lintas kepanitiaan.
- Jabatan kepanitiaan: `ANGGOTA` (Anggota), `SEKDEP` (Sekdep), `KADEP` (Kadep), `SEKRE` (Sekre), `BENDAHARA` (Bendahara), `PIC1` (PIC 1), `PIC2` (PIC 2), `PJ` (PJ). CHECK PostgreSQL membatasi nilai tersebut. Ini bukan jabatan struktural; `positions` dan `sr_profiles` tidak berubah.
- Semua FK baru memakai NO ACTION, bukan cascade. Divisi yang masih dipakai anggota tidak dapat dihapus; anggota harus dikeluarkan/dipindahkan secara eksplisit. Indeks mendukung lookup pembuat, anggota per SR, dan anggota per divisi. Ketiga tabel memakai RLS tanpa policy client dan mencabut grants PUBLIC/`anon`/`authenticated`, mengikuti pola server-only yang ada.
- K1: `canManageCommittee` tetap policy Identity independen dari `canManageInternalEvent`, mengizinkan SUPERADMIN sah atau seluruh SR struktural HCO yang eligible (KADEP, SEKDEP, ANGGOTA), memakai identitas backend yang sudah diverifikasi live. Gate aktif, tenure, assignment dan rotasi password tetap berlaku. Jabatan kepanitiaan tidak memberi permission struktural/sistem. Tidak ada batasan hanya pembuat kepanitiaan. Permission event, absensi manual, Broadcast dan administrasi akun tidak berubah; HCO SEKDEP/ANGGOTA tetap memerlukan grant aktif `ATTENDANCE_MANUAL_MANAGE` untuk absensi manual. Session DTO memakai capability `canManageCommittee` dari policy backend untuk guard/navigasi, bukan sebagai sumber otorisasi write. Explicit Committee grants bagi non-HCO masih future scope; K1 tidak menambah kode permission, schema atau migration.

FK tidak menjamin keaktifan atau tenure SR. Service Fase 2 memakai `getActiveSrCandidate` untuk penambahan/perubahan penugasan: SR aktif, referensi organisasi aktif, assignment struktural valid dan tenure ACTIVE. Setiap mutasi mengunci row kepanitiaan lalu memeriksa ulang operator melalui `getLiveOperationalIdentity` dalam transaksi. Perubahan divisi/anggota dan timestamp kepanitiaan atomik. Constraint unique/FK menjadi pengaman terakhir; konflik dipetakan ke error aman. Tidak ada cascade, perubahan profil SR, atau trigger eligibility baru. `updated_at` mengikuti mekanisme Drizzle dan disentuh pada mutasi anak.

Modul feature-first `packages/api/src/modules/committee` menyediakan protected procedures berikut:

| Procedures (`committee.*`) | Akses | Perilaku |
| --- | --- | --- |
| `list`, `detail` | `canManageCommittee` **atau** `canManageInternalEvent` | DTO eksplisit; list mencari nama, default 20/maksimal 50, urutan nama/UUID; jumlah divisi/anggota dihitung dalam query yang sama tanpa N+1. Detail mencakup identitas anggota termasuk yang tidak lagi eligible. |
| `candidates` | `canManageCommittee` | Pencarian nama/NIM minimal 2 karakter, maksimal 20 SR eligible yang belum menjadi anggota. |
| `create`, `update`, `delete` | `canManageCommittee` + live recheck | Nama trim 1–150 karakter, deskripsi maksimal 2000; pembuat dari sesi; delete hanya tanpa divisi/anggota/referensi FK. |
| `createDivision`, `updateDivision`, `deleteDivision` | Sama | Nama trim 1–150 karakter; unik case-insensitive per pemilik; delete ditolak jika masih dipakai. |
| `addMember`, `updateMember`, `removeMember` | Sama | Divisi wajib milik kepanitiaan yang sama; posisi dari konstanta Fase 1; update target harus eligible. Remove tetap diizinkan untuk anggota yang sudah inactive/expired/unassigned. |
| `addMembers` (K2) | `canManageCommittee` + live recheck | Strict input `{ committeeId, divisionId, positionCode, userIds }`; 1–30 user ID unik. Seluruh anggota memakai satu divisi dan satu jabatan yang sama. Response hanya `{ success: true, addedCount }`. |

K2 bulk insertion menggunakan transaksi `write()` existing: lock kepanitiaan → live recheck operator → validasi divisi pemilik → validasi kandidat aktif dengan helper Identity dan SHARE locks dalam urutan user ID → tolak membership yang sudah ada → satu batch INSERT → update timestamp kepanitiaan. Semua kandidat harus memenuhi eligibility single `addMember` (SR aktif, tenure ACTIVE, assignment serta referensi organisasi valid). Duplikasi dalam request ditolak BAD_REQUEST; membership existing/race ditolak `COMMITTEE_DUPLICATE`/CONFLICT. Divisi salah dan anggota ineligible menggunakan error BAD_REQUEST existing. Kegagalan validasi, INSERT atau update timestamp me-rollback seluruh batch; tidak ada partial success. PK/composite FK/CHECK tetap menjadi pengaman database. Mutasi divisi/single/bulk berbagi lock kepanitiaan sehingga tetap serial dan konsisten. Bulk tidak mengubah snapshot peserta event PUBLISHED atau attendance; roster event baru memakai resolution existing. Tidak ada schema, migration, dependency, permission code atau perubahan policy K1.

K3 mengintegrasikan `addMembers` pada dialog **Tambah anggota** existing. Pencarian `committee.candidates` aktif mulai dua karakter dan maksimal 20 hasil per keyword, bukan total kandidat. Checkbox menyimpan pilihan lintas pencarian di memory dialog, unik dan maksimal 30, dengan daftar pilihan yang bisa dibatalkan. Satu divisi/jabatan dari `committee.detail` berlaku untuk seluruh batch; submit **Tambahkan X anggota** memvalidasi pilihan dan assignment lalu memanggil satu mutation K2. Enter pada input pencarian tidak mengirim form. `CommitteeDialog` tetap memegang pending/ref guard, close protection, safe errors, success toast serta invalidation namespace Committee sebelum tutup; busy diteruskan ke checkbox non-native. Kegagalan mempertahankan pilihan dan isian tanpa klaim partial success. Edit penugasan tetap memakai `updateMember`; remove, CRUD divisi, pencarian/pagination anggota dan policy K1 tidak berubah. Pengujian CLI memakai `committee-ui.test.ts`; interaksi focus/keyboard/mobile nyata masih memerlukan manual UAT.

Seluruh HCO eligible dapat membaca dan mengelola kepanitiaan lewat API dan UI, termasuk SEKDEP/ANGGOTA. `/committees` dan `/committees/[committeeId]` memakai authenticated layout, guard `canManageCommittee`, serta menu HCO yang sama pada desktop/mobile. Tidak ada duplikasi policy berdasarkan jabatan di frontend. Alur: cari/buat kepanitiaan → kelola identitas → tambah/ubah divisi → cari SR eligible → pilih divisi/jabatan → simpan. Pencarian kandidat dibatasi, daftar anggota dipaginasi 15 per halaman. Dialog menahan close/double-submit saat pending, mempertahankan isian jika gagal, dan menginvalidasi query setelah sukses. Hapus kepanitiaan/divisi atau keluarkan anggota memerlukan konfirmasi eksplisit. Keanggotaan tidak eligible tetap terlihat dan dapat dibersihkan, tetapi tidak bisa diberi penugasan baru.

Migration additive `20261024151434_committee_foundation` dihasilkan pada Fase 1 melalui `pnpm --filter @resora/db db:generate --name=committee_foundation`, dengan tambahan pencabutan grants server-only sebagaimana migration tenure. Migration ini wajib tersedia sebelum memakai CRUD Fase 2; Fase 2 tidak menambah migration atau mengubah snapshot/SQL historis. Tidak ada perubahan schema/data event atau absensi. Setelah review dan otorisasi target, gunakan workflow [migration CLI](setup.md#current-supported-supabase-migration-workflow): `pnpm db:migrate dev --check`, lalu `pnpm db:migrate dev`; Production tetap memerlukan persetujuan terpisah, recovery plan dan konfirmasi project. Tidak ada migration remote yang dijalankan pada implementasi ini.

#### Integrasi event kepanitiaan — Fase 3

Form create/edit DRAFT menyediakan **Kepengurusan Event**: Struktural SR atau Kepanitiaan Kegiatan. Pilihan kepanitiaan memakai `committee.list/detail` (pencarian/pagination). Hak CRUD ditentukan policy Committee independen; K1 mengizinkan semua HCO eligible, bukan hanya KADEP. Mengganti konteks atau kepanitiaan pada DRAFT mengosongkan kelompok/include/exclude sebelumnya. Loading/error/retry tersedia; snapshot PUBLISHED menjadi basis checkbox FULL edit, termasuk identitas historis yang sudah tidak aktif.

Migration additive `20261025050126_committee_event_snapshots` dihasilkan melalui `pnpm --filter @resora/db db:generate --name=committee_event_snapshots`. `events.organization_context` adalah text NOT NULL default SR; CHECK mewajibkan SR tanpa `committee_id`/snapshot nama, atau COMMITTEE dengan FK valid ke `committees`. FK NO ACTION dan indeks `events_committee_idx` melindungi referensi tanpa cascade. `snapshot_committee_name` nullable saat DRAFT dan wajib nonblank setelah publikasi COMMITTEE. Event lama otomatis SR. `event_participants.snapshot_committee_division/position` nullable berpasangan; CHECK posisi menggunakan konstanta Fase 1. Snapshot identitas/jabatan struktural dan attendance records tidak berubah. SQL/snapshot historis tidak diedit; tidak ada migration remote pada implementasi ini.

`attendance.create/editDraft` memvalidasi konteks dengan Zod; konteks yang dihilangkan klien lama diperlakukan SR. SR memakai union kelompok existing, deduplikasi dan exclusion yang sama. COMMITTEE melarang allSr/departemen/INTI/KADEP; roster adalah `(anggota panitia eligible ∪ individuals ∪ include) − exclude`, unik per userId. Eligibility tetap dari direktori Identity (aktif, assignment valid, referensi aktif, tenure ACTIVE), bukan FK membership. `preview` menggunakan resolver yang sama dengan `publish`. Undangan non-panitia menyimpan kedua snapshot panitia NULL.

Publikasi atomik membekukan roster, identitas struktural, divisi/jabatan panitia dan nama kepanitiaan, tanpa mengaktifkan sesi. Pada jalur roster, committee SHARE diperoleh **sebelum event UPDATE → session UPDATE → live operator → directory SHARE**, selaras dengan committee CRUD yang mengunci committee UPDATE lebih dahulu. Pergantian DRAFT mengunci kedua committee ID secara berurutan; hint ID dibaca lalu diperiksa kembali setelah lock event. Bila ID berubah saat menunggu, operasi CONFLICT, tanpa mengambil lock committee baru setelah event. Ini juga menghindari siklus dengan pemeriksaan FK saat penghapusan kepanitiaan. Jalur QR/manual/close yang tidak membaca committee tetap memakai urutan existing event → session.

Setelah publikasi, context/committeeId tidak dapat diganti. Rename/move/remove anggota tidak menyinkronkan event lama. FULL edit SUPERADMIN hanya berlaku PUBLISHED + INACTIVE tanpa attendance: basisnya **event_participants saat ini**, bukan membership live. Include/individuals menambahkan undangan eksplisit yang eligible; exclude menghapus undangan. Peserta yang bertahan tidak ditulis ulang, termasuk snapshot dan invitedAt. Peserta baru mengambil identitas/penugasan terkini; snapshot nama event tetap pada publikasi awal. Audit existing mencatat delta jumlah/ID, reason dan operator dalam transaksi yang sama. Kriteria tidak berubah berarti tidak ada sinkronisasi peserta. SR advanced edit dan batas LIMITED/CLOSED tetap kompatibel. Detail hanya mengembalikan roster kepada operator; SR biasa hanya melihat konteks/nama event sesuai akses undangan existing.

Rekap/filter dan implementasi CSV Fase 4 dijelaskan di bawah. Rekap gabungan lintas event tetap di luar scope. Perubahan CSV, QR, geofence, auth dan permission kepanitiaan tidak termasuk Fase 3. UAT browser/mobile/keyboard tetap gate PM setelah migration diterapkan secara terpisah.

#### Rekap berdasarkan kepengurusan — Fase 4

Prasyarat tetap migration Fase 3 `20261025050126_committee_event_snapshots`; Fase 4 tidak menambah migration. `attendance.recap({ eventId })` mempertahankan MVCC read-only `repeatable read`, status PRESENT/PENDING/ABSENT, waktu, lateness, source dan izin manual/audit. `event` menambahkan `organizationContext` serta `committeeName` dari `events.snapshot_committee_name` (NULL untuk SR). Peserta menambahkan `committeeDivision/committeePosition` nullable dari `event_participants`. Tidak ada join ke committees/membership live. SR lama tetap memakai snapshot struktural; ordinary SR tidak memperoleh recap administratif.

Helper murni `attendance.contracts.ts` dipakai UI/server. SR menggunakan departmentCode/positionCode; COMMITTEE menggunakan divisi/posisi snapshot panitia dan label jabatan Fase 1. Kedua snapshot panitia NULL berarti **Non-Panitia / Undangan**, tanpa fallback ke jabatan struktural. Label jabatan direuse dari `committee.contracts.ts`; jabatan panitia tidak menjadi permission sistem.

Rekap menampilkan konteks/nama historis, mengutamakan divisi/jabatan panitia dan mempertahankan info struktural sekunder. Opsi filter berasal hanya dari snapshot event: division (departemen SR atau nama divisi panitia), position (kode jabatan), participantType ALL/COMMITTEE/GUEST (hanya COMMITTEE), serta pencarian nama/NIM case-insensitive. Semua kondisi dikombinasikan AND sebelum pagination lokal 15 peserta. Perubahan/reset filter kembali ke halaman pertama; event berganti me-remount state. Statistik global tidak difilter, jumlah hasil ditampilkan terpisah. Loading/error/retry/empty state dan keyboard controls tetap tersedia.

`attendance.exportCsv({ eventId, division?, position?, participantType?, search? })` memvalidasi input strict Zod (division/search maksimal 150 karakter; position 50). Tanpa filter: seluruh undangan; filter diterapkan server pada snapshot event yang telah diotorisasi, bukan pada ID dari frontend. participantType selain ALL untuk SR ditolak BAD_REQUEST. Izin recap/export tetap `canManageInternalEvent`, tanpa perubahan manual/audit. Filter tidak mengubah data historis.

CSV mempertahankan urutan awal: **NIM, Name, Department, Position, Building, Presence, Attendance At (WIB), Timing Classification, Late Minutes, Source**. Ditambahkan **Organization Context, Committee, Event Division, Event Position** (total 14). Department/Position tetap snapshot struktural. SR: Committee kosong, dua field event memakai kode struktural. COMMITTEE: Committee nama historis; divisi snapshot dan label jabatan panitia; kedua field event memakai Non-Panitia / Undangan untuk tamu. BOM UTF-8, CRLF, escaping, mitigasi formula injection, marker NIM leading zero, WIB, NULL dan urutan NIM/userId tetap dipakai. Filename tetap dari backend.

UI menyediakan Export Semua Peserta (mengabaikan filter aktif) dan Export Sesuai Filter (seluruh hasil, bukan halaman terlihat), beserta jumlah berdasarkan rekap dimuat. Request langsung melalui tRPC client menghindari cache export stale; ref/pending state mencegah double-submit. Mekanisme Blob/download existing dipertahankan.

**CSV fungsional: PENDING UAT.** Tidak ada pemanggilan generator/export atau download untuk verifikasi Fase 4. Tes baru hanya recap/filter/authorization/UI non-CSV; ekspektasi lama yang terdampak penambahan kolom dipelihara secara statis, tidak dieksekusi. Suite campuran CSV/export dikecualikan. PM memverifikasi seluruh 14 kolom, escaping/Unicode/NIM/WIB/NULL, Semua vs Filter dan seluruh hasil lintas pagination pada UAT Fase 5; belum ada browser UAT pada implementasi ini.

Perintah Fase 4 non-CSV dari root:

```sh
bun --no-env-file test packages/api/src/modules/attendance/tests/reporting.test.ts apps/web/src/tests/workflows/interaction-ux.test.ts packages/api/src/application/internal-events/tests/event-editing.test.ts packages/api/src/modules/identity/identity-policy.test.ts --test-name-pattern '^(?!.*(?:CSV|csv|export|protected Phase 6 routes)).*$'
bun --no-env-file test packages/api/src/modules/committee/tests/integration/committee.integration.test.ts --test-name-pattern 'Phase 4 recap'
pnpm run check-types
pnpm --filter web build
pnpm --filter server build
```

Command integrasi hanya dijalankan dengan `RESORA_COMMITTEE_API_TEST_DB_URL` pada PostgreSQL disposable yang lolos guard di bawah. Kasus Fase 4 membandingkan rekap dua event setelah rename/pindah jabatan, tamu, filter, manual attendance, lifecycle serta penolakan SR biasa; tidak memanggil export. Jangan memakai test:offline/test:committee tanpa seleksi untuk verifikasi Fase 4 karena suite existing mencakup CSV. Hasil non-CSV dan static checks dilaporkan terpisah dari status UAT CSV.

Targeted checks Fase 1–3 (historis; beberapa suite mencakup CSV):

```sh
bun --no-env-file test packages/db/src/schema/committee.test.ts packages/db/src/schema/committee.integration.test.ts packages/api/src/modules/identity/identity-policy.test.ts
pnpm run test:committee
bun --no-env-file test packages/api/src/modules/attendance/attendance.test.ts packages/api/src/application/internal-events/tests/event-editing.test.ts packages/api/src/modules/attendance/check-in/check-in.test.ts packages/api/src/modules/attendance/tests/reporting.test.ts apps/web/src/features/events/event-ui.test.ts apps/web/src/tests/workflows/interaction-ux.test.ts
pnpm --filter @resora/db check-types
pnpm --filter @resora/api check-types
pnpm --filter web check-types
```

Suite PostgreSQL hanya aktif melalui `RESORA_COMMITTEE_TEST_DB_URL`, tanpa fallback env aplikasi. Target harus database **kosong dan disposable**, bernama `resora_identity_test_committees` di `127.0.0.1`, dengan role/port eksplisit dan tanpa query/hash URL. Suite memverifikasi identitas koneksi, menerapkan chain lokal ke database kosong tersebut, dan memakai fixture sintetis dalam transaksi rollback. Tanpa opt-in, kasus database di-skip; skip bukan bukti integrasi PostgreSQL. Jangan arahkan variabel ini ke Supabase atau database operasional.

Suite API Fase 2: `bun --no-env-file test packages/api/src/modules/committee/tests/integration/committee.integration.test.ts`, opt-in terpisah `RESORA_COMMITTEE_API_TEST_DB_URL`, aturan target sama tetapi nama database **`resora_identity_test_committee_api`**. Suite menerapkan chain ke database kosong yang terverifikasi dan memakai fixture sintetis; buang hanya database scratch milik pengujian setelah selesai. Cakupan: read/write matrix, privilege live/revocation, target eligibility, unique/FK, perpindahan anggota, penghapusan kosong, pagination/count DTO aman dan rollback write terakhir. Tes UI CLI mengeksekusi JSX/callback aktual dengan hook/API doubles untuk form, pilihan anggota, konfirmasi, pending/error/invalidation; ini bukan pengganti UAT browser. Fase 2 tidak mengubah event/QR/rekap; integrasi event Fase 3 dijelaskan berikut.

> **Implementation evidence, not the current visual/diagnostic target:** The dated scanner sections below record behavior and API projections already implemented at their respective dates. Follow the current [Design System scanner contract](design/interaction-spec.md#6-scanner-dan-diagnosis-absensi) for scanner color/visuals, layout, zoom and future success diagnostics. In particular, preserving failed-location non-persistence and server-owned geofence decisions remains mandatory; success distance/radius needs an explicit API DTO update before FE presents it. Keep implementation facts below until the new contract is actually implemented and verified.

### Responsive self-scan implementation (2026-11-16)

The Attendance scanner warms only the existing qr-scanner module at mount, without requesting camera/GPS permission. It retains native BarcodeDetector/worker fallback and the library's single sequential frame loop; decoding is capped at 10 scans/second. Optional post-start capture constraints prefer 1280×720 at 15 FPS and tolerate rejected constraints. `check-in-camera.ts` maps the entire visible preview through centered `object-cover` cropping to source pixels, downsizing only to at most 640 pixels per side; the decorative focus box does not restrict scanning. The region object is refreshed after UI layout changes and viewport resize, while metadata/play recalculations remain library-owned.

A one-second health observer monitors video-time progress (three-second stall) and decoder callbacks (five-second silence). Normal empty frames count as decoder progress. Hidden tabs suspend failure detection and visibility changes reset grace periods; the library owns resume. At most one automatic scanner replacement occurs per user-started attempt; old generations cannot submit, and timer/stream/worker ownership is cleaned on stop, image selection, decode and unmount. A three-second no-QR hint is independent of stall detection. Technical decoder errors also retain manual restart.

Bounded diagnostics add only numeric elapsed milliseconds and fixed milestone codes (GPS_READY, VIDEO_READY, QR_CALLBACK, SUBMITTING, SERVER_CONFIRMED and recovery codes), without QR, image, GPS or exception contents. Differences between milestones help isolate startup, decode/positioning, GPS wait and request time; they cannot determine when a physical QR first became readable. Server processing is not separately measured by these client timings. Tokens remain in component memory for location/unconfirmed-response retry only; there is no durable queue, new transport, schema or backend policy change.

### iPhone attendance location acquisition and diagnosis (2026-11-17)

The browser retains the existing <=40 m accuracy ceiling and strict server radius. It chooses the most accurate fresh original sample during a three-second settling period, with an early exit at <=10 m and a 20-second acquisition window. Equal accuracy prefers the newest callback. Hidden documents discard candidates/timers/watchers; one foreground restart receives a new acquisition window, while repeated interruptions require explicit retry. Old generations cannot resolve the new watcher. A pre-background completed position is discarded before another scan. No averaging, nearest-event selection, platform-specific radius or durable queue is introduced.

Only after existing account/invitation/session/current-QR verification, an accuracy/radius rejection attaches a dedicated AttendanceLocationError. The tRPC formatter exposes an explicit numeric projection only on attendance.checkIn/FORBIDDEN; no arbitrary error cause, stack, raw coordinates, QR or account identifiers are included. Distance and accuracy are rounded up to meters for diagnosis only; acceptance still uses the existing full-precision checks. Failed attempts create no attendance or location-history rows. The additive error metadata is also compatible with older clients, which can ignore it.

The scanner keeps only the latest diagnosis in component memory: fixed outcome code, reported accuracy, sample age at submission, total acquisition elapsed time (including any background pause), and server distance/radius when provided. A collapsed copyable panel is available inside the result/error dialog, including manual text-copy fallback when Clipboard access is unavailable. Closing/resetting the scanner clears it. Users add device/iOS/browser details themselves; the app does not infer Precise Location state. Shared dialogs scroll within the dynamic viewport so expanded diagnosis remains accessible on small screens. No telemetry endpoint, localStorage/IndexedDB persistence, schema or remote mutation is added.

### Pelanggaran — implementation baseline (2026-11-25)

PM delegates non-business technical choices to Nafi/Codex; pending business rules
remain in [the module PRD](modules/pelanggaran/prd.md#71-arahan-pm-terbaru--25-november-2026).
P1-04 is one frontend Dashboard RESORA; backend Pelanggaran provides source
statistics and has no dashboard UI or aggregation backend.

- Schema owner `packages/db/src/schema/violations.ts` defines `violations_reports`,
  `violations_audits`, and `violations_upload_intents`. Each table and related
  index/constraint uses the `violations_` prefix in shared PostgreSQL `public`.
  All three tables enable RLS. Audit updates/deletes/truncates are blocked by a
  database trigger. Report mutations and audit rows share one transaction.
- `packages/api/src/modules/violations` exposes upload intent, create, list,
  detail, history, update, remove and statistics through `AppRouter`. Every request uses the live
  Identity public contract. SR creation resolves one active assigned building;
  an empty/ambiguous assignment is rejected. SYSTEM_ADMIN/SUPERADMIN without an
  SR assignment can select an active building and confirm it. Identity exposes
  narrow active-SR-candidate and active-building readers; Pelanggaran does not
  read Identity tables directly or duplicate the reference data. Reports keep a
  building snapshot for historical attribution.
- R2 upload uses a 300-second presigned PUT and random temporary key bound to a
  server-side upload intent and reporter. The browser compresses locally and sends
  bytes directly to private R2. The URL signs `If-None-Match: *` and Content-Type;
  R2 rejects a replay/overwrite with 412 while the object exists. Create checks
  actual size <=10 MiB, stored content type, JPEG/PNG/WebP signature and full
  decode, then copies the verified object internally in R2 to a final private key.
  Decode is capped at 40 million pixels and each dimension at 12,000 pixels;
  animated/multipage inputs are rejected. Backend still spends CPU on security
  validation/decode, but does no image compression and does not transfer/re-upload
  the image bytes. It commits report + create audit + consumed intent atomically.
  Upload schemas reject unknown
  fields, bound all text and paging values, reject control characters, and keep
  user text plain; SQL uses parameterized Drizzle queries and clients must render
  returned text as text (never raw HTML). Unused temp objects are not purged
  automatically. Soft-deleted report data stays available for
  audit; active SR users see only the deletion tombstone, while SUPERADMIN can
  inspect deleted details and full audit. The KTM object remains in R2 through
  the start of the next SR term; post-transition purge/other PII retention and
  orphan cleanup policy remain open. KTM download is signed for 60 seconds only
  after live access check. Backend decoding is security validation, not image
  re-encoding or compression.
- Three additive migrations are applied to the Development database; a read-only
  postflight found zero pending migrations and confirmed all three tables, RLS,
  audit triggers and constraints with zero rows. No Production environment was
  accessed. The direct-upload conditional header and full synthetic DB+R2 flow
  were tested against Development; fixtures rolled back and uploaded test objects
  were cleaned. The Development bucket CORS configuration could not be inspected
  with storage-scoped credentials (`AccessDenied`); the bucket owner must confirm
  that the web origin may send `If-None-Match` before browser UAT.
- Statistics count active reports by inclusive incident-date range and daily
  bucket, grouped by recorded building snapshot. `violations.list` pages at 20 by
  default and caps at 50. Edit is owner/SUPERADMIN-only, requires a reason and
  expected version, allows only the PM-approved fields and optional KTM replacement,
  and appends before/after audit in the same transaction. List/detail expose the
  persisted `version` for the next edit request. History rejects full audit access
  to deleted reports for every SR, including the reporter; only privileged
  SUPERADMIN retains that access. Old KTM objects are retained.
  Deleted records cannot be edited/restored. Retention after the next SR term and
  physical purge authority remain to be defined.

Local migrations are generated in `packages/db/src/migrations` and have not
been applied. Development DB `SELECT 1` succeeded through `apps/server/.env`.
The read-only target-aware migration preflight stopped safely during TLS
verification with `SELF_SIGNED_CERT_IN_CHAIN`; a verified CA certificate for
the Development Supabase project is needed before preflight can pass. The user
has authorized Development DB writes, so continue the documented migration
workflow after verifying that CA and target. Production is untouched. A
synthetic roundtrip against the configured Development R2 buckets
`resora-private-dev`/`resora-public-dev` passed signed PUT, metadata, read and
signed GET; the test object was deleted. No credentials or signed URLs were
exposed.

Checks completed: targeted Biome, TypeScript checks for API/storage/DB packages,
`bun test packages/api/src/modules/violations packages/db/src/schema/violations.test.ts`
(15 passing across six files). DB schema integration, R2 compensation when a DB
commit fails, frontend integration, UAT and release remain unverified.

### Penilaian & Analitik — planning and domain boundary baseline (2026-11-27)

Requirements and decision gates are documented in [PRD modul Penilaian](modules/penilaian/prd.md)
from the 2026-11-27 PM update
to `P1-01 Penilaian & Analitik` (36 Approved, 1 Pending `FR-EVAL-036`) and the
2026-11-27 *Pedoman Pembuatan Website Penilaian Senior Resident (SR)*.

- **Module & schema ownership:** `packages/api/src/modules/penilaian` and
  `packages/db/src/schema/penilaian.ts` own `evaluation_*` tables (evaluation periods
  bound to `sr_periods`, category-weighted event evaluations, quarterly department
  evaluations, imported 20-question SR/Maba GForm responses, separate 10-question
  ASUS/Ditmawa external evaluation imports, fallback attendance entries, point
  addition/deduction transactions, versioned finalization snapshots, and append-only
  `evaluation_audits`). Register every `evaluation_*` table under owner `"penilaian"`
  in `packages/config/src/architecture.ts` when F1 schema is introduced.
- **Cross-module boundaries:** `penilaian` consumes Identity (`getLiveOperationalIdentity`,
  `readOperationalIdentity`, `readSrPeriod`, `readSrPeriodRoster`, `readScoringPeriods`),
  Events (`readEvent`, `invitationSnapshots`), and Attendance (`pointsRecap` or narrow
  public attendance-points readers) strictly via `*.public.ts` in the caller's
  transaction. It never imports foreign Drizzle schema tables or alters existing
  NEED-001 Attendance F1–F3 scoring rules silently.
- **Calculation, privacy, and finalization invariants:** Each evaluated event is
  weighted individually (Annual `25%`, Monthly `10%`, Weekly `10%`) and summed with
  Department (`25%`) and GForm (`50%`) using full internal precision and no maximum
  cap of `100`. Missing mandatory evaluations yield `BELUM_LENGKAP` (never `0`) and
  block finalization. Pre-final results are visible only to HCO and Inti (plus an
  evaluator's own submitted records); raw evaluator/respondent identities and
  comments are restricted to HCO only. Post-final score edits require opening an
  audited revision (`version + 1`).
- **Dashboard RESORA contract (`FR-DASH-003`):** P1-04 remains a single frontend
  overview module that consumes authorized summary DTOs from `penilaian` without
  recomputing scores or completion percentages in the browser.
