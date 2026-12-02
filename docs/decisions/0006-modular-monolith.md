# ADR 0006 — enforced modular monolith

Status: Accepted direction by user request, 2026-11-06. Implementation and verification
are recorded separately in `docs/modular-refactor.md` and `docs/modular-maintainability.md`. This supersedes earlier
technical folder examples, not business decisions in the PRDs.

## Decision

Keep the deployment, database, stack and existing business behavior. Backend domains
are Identity, Events, Committee, Attendance and Broadcast. Accounts and Provisioning
are internal Identity capabilities; Check-in is internal Attendance. No empty future
domain is scaffolded. Frontend remains a single Next.js application with feature-local
implementation, public browser/server entry points and routing composition.

Domain dependencies form a DAG: Broadcast/Committee/Events use Identity; Events may
read Committee; Attendance reads Events and Identity. Committee has no dependency on
Events: existing reusable committees are preserved. Application workflows compose
Events and Attendance without Events importing Attendance. Existing `attendance.*`
tRPC routes are compatibility transport, not ownership declarations.

Cross-domain imports use only `<domain>.public.ts` or `<domain>.contracts.ts`.
Public operations return data, not query builders, table objects, arbitrary SQL,
repositories or a generic CRUD facade. Input is operation-specific. Public server
operations are trusted internal contracts: application callers must enforce the
documented authorization gates, live rechecks and resource locks. Browser clients
cannot invoke them directly; tRPC retains input/session/password/permission gates.

An internal database/transaction handle may be passed to a public operation so the
owner can execute within the caller's transaction. It is not part of browser contracts
or a grant to query foreign tables. Only the owner imports its business tables.
Auth infrastructure owns provider tables; Identity supplies minimal display data to
other domains. The DB package composes schema/FKs centrally for Drizzle; SQL constraints
may reference another owner's table without granting application access to it.

Keep exactly-one-session triggers, foreign keys, migration hashes and physical table
names. No physical schema migration is needed for logical code ownership. Splitting
Events/Attendance does not make sessions optional or introduce new workflows.

Query composition must preserve order, pagination, missing-row semantics, and read
consistency. Reports that formerly used one SQL statement use one repeatable-read
transaction when composed, and bounded/batch reads rather than per-row lookups.
Global lock order remains Committee -> Event -> Session -> Identity. Never introduce
nested independent transactions in atomic workflows.

## Enforcement and tests

CI checks resolved relative/alias imports, public paths, module cycles, table ownership
and browser transitive imports. The implementation has no production import exceptions
and one sanctioned read-only table access (see the 2026-12-02 follow-up). Tests and central schema composition have explicit
roles; production application code has no blanket exception. Checker tests include
negative fixtures. Unit tests protect behavior; guarded local PostgreSQL suites are
needed to validate locks/triggers. Manual UAT and release remain separate gates.

## Consequences

Local calls stay simple. A later service extraction can replace an integration
contract, but distributed identity, transactions, consistency and delivery still
require design. This refactor does not claim network independence. External
participants, dynamic roster expansion, new event/session cardinalities and new
committee ownership rules are out of scope.

## Boundary alignment follow-up — 2026-12-02

An audit compared this decision with the code after later modules landed. The
decision stands; these refinements bring the code and the rules back in line.

**Current dependency DAG** (production imports, all through `.public.ts` or
`.contracts.ts`; enforced acyclic, contract imports included):

| Module | Uses |
| --- | --- |
| Identity | — (also hosts auth infrastructure in `packages/auth`) |
| DT | Identity |
| Committee | Identity, DT |
| Events | Identity, Committee, DT |
| Attendance | Events, Identity, DT, Committee (contracts) |
| Activity | Events |
| Penilaian | Identity, Events, Attendance |
| Daily-log | Identity, Events |
| Broadcast, CMS, Aspiration, Clean-Dorm, Violations | Identity |
| Dashboard (Ditmawa oversight) | Identity, Events, Attendance, Penilaian, Violations, Clean-Dorm, Daily-log (read-only `.public` operations; owns no tables) |

Committee and Events reading active DT membership is an approved DT capability
(DT PRD); it does not let them query `dt_*` tables.

**Public interface vs transport.** `<module>.public.ts` carries only server
operations for other modules (and approved server entry points such as the public
CMS/aspiration readers). A module's tRPC router lives in `<module>.router.ts` and is
imported only by the composition root `packages/api/src/routers/index.ts`; another
module can never reach it. Workflows that compose several owners keep their routers
in `packages/api/src/transport/` (activity, attendance, dt) on top of
`packages/api/src/application/`.

**Owned inputs.** Each module owns its validated inputs (`events/event.inputs.ts`,
`attendance/attendance.inputs.ts`) and exports them through its public entry.
`contracts/attendance.ts` remains the compatibility contract of the `attendance.*`
routes, now only composing owner inputs (an event draft plus exactly one Attendance
session configuration). Domain modules no longer import transport contracts.

**Schema files mirror owners.** Each `packages/db/src/schema/<owner>.ts` defines only
that owner's tables; Events tables moved from `attendance.ts` to `events.ts` with no
SQL, table, constraint or migration change (verified by comparing the composed
Drizzle table configuration before and after). `auth.ts` and `password-reset.ts`
are Identity infrastructure.

**Shared technical kernel.** Cross-cutting technical helpers with several callers
live in `packages/api/src/utils/` (database clock, LIKE escaping, Jakarta date, the
uploaded-image pipeline) and `apps/web/src/utils/` (image compression and presigned
upload). They hold no business rules, permissions or tables. Business data stays
isolated: every module keeps its own upload-intent, media and audit tables.

**One sanctioned cross-owner read.** Authentication (`packages/auth/src/sr-access.ts`)
reads `dt_memberships` read-only to resolve an active DT actor before any module code
runs; `auth` sits below `api`, so it cannot call `dt.public.ts`. The checker allows
exactly this file/table pair. Follow-up (proposed, not scheduled): invert it by
injecting a DT resolver into authentication, then remove the exception.

**Enforcement additions.** Ownerless production code (routers, transport,
contracts, utils, `apps/server` outside `scripts/`, `apps/web`) cannot import schema
tables or reference owned tables in SQL; `packages/auth` is limited to Identity
tables plus the sanctioned read; operator scripts under `apps/server/src/scripts/`
and the DB package are composition roles. Router imports outside the composition
root, contract-import cycles and `rate_limit` access are rejected, with negative
fixtures in `packages/config/architecture.test.ts`.

## Maintainability follow-up — 2026-11-06

The approved follow-up retains this decision. It makes facts explicit, owner queries
project columns, and destructive/lifecycle commands validate owner invariants. Backend
workflows and frontend screens are grouped by capability. Small unit tests remain
colocated; integration suites and large fixtures use dedicated test folders, which
production code cannot import. No mandatory technical layers, schema change, network
hop or new runtime dependency is introduced. See the Architecture for the current tree.
