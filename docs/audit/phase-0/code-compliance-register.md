# Phase 0 code compliance register

Static revalidation at `0cf4cddc86686cc80e3bafdaac54d93790777d4d`. Confirmed means a source observation. Runtime impact and tests are open unless explicitly recorded. Remediation and acceptance checks are Phase 1 work. Approved behavior comes from the [master decisions](../../prd.md#15-open-decisions-do-not-infer-answers) and module PRDs.

## Documentation findings

| ID | Scope and classification | Previous observation and requirement | Disposition and acceptance |
| --- | --- | --- | --- |
| DOC-01 | Architecture and API · DOC-OBSOLETE · High | Earlier CMS and deploy records use the legacy CMS prefix and historical hosting. Current contracts follow Express mounts and the Coolify amendment to ADR 0005. | Reconciled current mount and release descriptions, retained milestones. Verify inventory against source and distinguish live deployment state. |
| DOC-02 | Frontend routes · DOC-MISSING · Medium | The 49-page snapshot omitted seven CMS routes and one identity QR route from the 57-page tree. | Updated current index and retained snapshot dates. Exact path-set comparison is the acceptance check. |
| DOC-03 | Design authority · DOC-CONFLICT · High | The active index referenced v1.3.1 while v2 still called itself a draft. PM-01–03 approve v2. | Canonical v2, archived authority for prior values and separate CF-01/02 tracking. Acceptance is one active specification and a 24px target. |
| DOC-04 | Historical references · DOC-OBSOLETE · Low | Three linked files had moved out of the checkout, two paths reached sibling workspaces and one heading had changed. | Pinned three historical targets to Git objects, redirected local handoff and heading references, and identified external material as unavailable in this checkout. |

## Preserved feature gaps and decisions

| Reference | Scope and status | Basis and acceptance for follow-up |
| --- | --- | --- |
| FG-DIT-01 | Granular oversight assignment, detailed data scopes and institutional PDF/Excel are pending. | Role matrix, audited export and minimal aggregate/detail scope need approval and isolated positive/negative tests. [Ditmawa PRD](../../modules/dashboard/ditmawa-prd.md) |
| FG-DASH-01 | Management attendance detail, Clean-Dorm integration and live PDF/Excel remain gaps. | Verify current source projections and export scope independently of fixtures. [Dashboard PRD](../../modules/dashboard/prd.md) |
| FG-EVAL-01 | Completeness thresholds, required cycles and dashboard denominator need HCO/PM confirmation. External evaluator workflow remains pending. | Preserve existing rules and test missing-cycle blockers only after criteria are approved. [Penilaian PRD](../../modules/penilaian/prd.md) · [Forms PRD](../../modules/penilaian/forms-prd.md) |
| FG-CMS-01 | Cross-module publication and landing integration remain partial. The public Aspirasi read API is implemented. | Validate consumer deployment, takedown and authorization separately. Keep sensitive/author-only data out of publication. [CMS PRD](../../modules/cms/prd.md) · [Aspirasi PRD](../../modules/aspirasi/prd.md) |
| FG07 | DT Daily Log authoring remains pending. | Retain PM-05 navigation, review publisher/author eligibility and validate administrative oversight separately. [Berita Acara PRD](../../modules/berita-acara/prd.md) |
| CF-05 | Full attendance matrix discoverability remains open. | Preserve the eligible audience and event filter, summary and CSV behaviors. [NEED-001](../../modules/need-001/prd.md) |
| Roadmap | Google Calendar, social issue reporting and other unreleased participant or institutional workflows remain separate. | Keep current disabled placeholders and approved requirements. Obtain explicit scope decisions before activation. [Master PRD](../../prd.md) |
| PM-04 / PM-07 / D03–D04 / D09 | Clean-Dorm issuer/recipient eligibility, attendance lateness stakeholder sign-off, official evaluator replacement, responder/cycle thresholds and dashboard completion denominator require confirmation. | Preserve existing approved limits and track documented proposals as decision-required. [Master decisions](../../prd.md#15-open-decisions-do-not-infer-answers) · [Penilaian decision gates](../../modules/penilaian/prd.md#7-keputusan-yang-harus-dikunci-decision-gates-d01d10) |

## CF-01 · Design

**CODE-CONFLICT · Confirmed · Medium**

Native sheet hardcodes 1.75rem while the DS sheet token is 1.5rem. [apps/web/src/styles/native.css:778](../../../apps/web/src/styles/native.css#L778) · [apps/web/src/styles/ds-tokens.css:115](../../../apps/web/src/styles/ds-tokens.css#L115)

**Basis** — PM-03. **Remediation** — Use the approved 24px top radius across native sheets. **Acceptance** — Browser checks confirm the target and preserved focus/safe area.

## CF-02 · Design

**CLEANUP · Confirmed overlap · Low**

Foundation aliases coexist with v2 overrides and scoped public defaults. [apps/web/src/index.css:1](../../../apps/web/src/index.css#L1) · [apps/web/src/styles/workspace-foundation.css:47](../../../apps/web/src/styles/workspace-foundation.css#L47) · [apps/web/src/styles/ds-tokens.css:122](../../../apps/web/src/styles/ds-tokens.css#L122)

**Basis** — PM-01–03. **Remediation** — Trace consumers and remove only redundant values. Preserve intentional scope. **Acceptance** — Computed themes and typography match representative routes at 1199px and 1200px.

## CF-03 · Identity / Clean-Dorm

**FEATURE-GAP · Confirmed · High**

Policy reads the grant, while the Identity catalog does not expose its management. [packages/api/src/modules/identity/identity.public.ts:184](../../../packages/api/src/modules/identity/identity.public.ts#L184) · [packages/api/src/modules/identity/permission-catalog.ts:8](../../../packages/api/src/modules/identity/permission-catalog.ts#L8)

**Basis** — PM-04. **Remediation** — Integrate audited grant/revoke after issuer and recipient rules are approved. **Acceptance** — Positive and negative permission tests cover active, revoked and ineligible identities.

## CF-04 · Activity

**BUSINESS-RULE-CONFLICT · Confirmed · High**

The UI operator gate requires SR KADEP. The protected activity router uses the department-owned activity workflows. [apps/web/src/features/event-registration/configuration-model.ts:114](../../../apps/web/src/features/event-registration/configuration-model.ts#L114) · [packages/api/src/application/activity-registration.ts:34](../../../packages/api/src/application/activity-registration.ts#L34)

**Basis** — PM-06 / NEED-007. **Remediation** — Add legitimate cross-department SYSTEM_ADMIN administration and keep SR ownership rules. **Acceptance** — Admin operates across departments without SR records. Participant and lifecycle gates remain effective.

## CF-05 · Attendance / Penilaian

**FEATURE-GAP · Confirmed for redirect path · High**

Redirect selects the active points summary. PointsRecap exists in the admin panel and is separate from the active summary render. [apps/web/src/app/(authenticated)/events/points/page.tsx:7](../../../apps/web/src/app/(authenticated)/events/points/page.tsx#L7) · [apps/web/src/features/penilaian/workspace.tsx:371](../../../apps/web/src/features/penilaian/workspace.tsx#L371) · [apps/web/src/features/penilaian/penilaian-admin-panel.tsx:1049](../../../apps/web/src/features/penilaian/penilaian-admin-panel.tsx#L1049)

**Basis** — NEED-001 F3. **Remediation** — Restore a discoverable matrix entry for authorized readers. **Acceptance** — Authorized UI reaches filter and full selected CSV. Unauthorized access is rejected.

## CF-06 · Broadcast

**CODE-CONFLICT · Confirmed · Medium**

List redirects DT to portal. History route applies session/password checks without that branch. [apps/web/src/app/(authenticated)/broadcasts/page.tsx:9](../../../apps/web/src/app/(authenticated)/broadcasts/page.tsx#L9) · [apps/web/src/app/(authenticated)/broadcasts/history/page.tsx:6](../../../apps/web/src/app/(authenticated)/broadcasts/history/page.tsx#L6)

**Basis** — NEED-001 / DT firm scope. **Remediation** — Verify intended route parity and backend history scope. **Acceptance** — Direct routes and navigation agree for SR, DT and administrators.

## CF-07 · Identity

**BUSINESS-RULE-CONFLICT · Confirmed wording mismatch · High**

Create-account copy says first-login rotation, while the live ordinary SR initial gate differs. [apps/web/src/features/identity/accounts/account-create-form.tsx:110](../../../apps/web/src/features/identity/accounts/account-create-form.tsx#L110) · [packages/auth/src/sr-access.ts:160](../../../packages/auth/src/sr-access.ts#L160)

**Basis** — Identity PRD / SA-03. **Remediation** — Align copy with approved ordinary SR behavior and separate mandatory administrator reset. **Acceptance** — Create, dedicated admin and reset screens accurately describe enforced login behavior.

## CF-08 · Penilaian

**BUSINESS-RULE-CONFLICT · Confirmed · High**

Ordinary submission accepts manager role without the documented official replacement proof. [packages/api/src/modules/penilaian/penilaian-policy.ts:116](../../../packages/api/src/modules/penilaian/penilaian-policy.ts#L116) · [packages/api/src/modules/penilaian/penilaian-scoring.service.ts:865](../../../packages/api/src/modules/penilaian/penilaian-scoring.service.ts#L865)

**Basis** — FR-EVAL-006 / FR-EVAL-032 / D03. **Remediation** — Require approved replacement evidence and preserve evaluator attribution. **Acceptance** — Primary, official substitute, unauthorized substitute and self-review cases agree.

## CF-09 · Penilaian

**CODE-CONFLICT · Confirmed · High**

Capability combines intrinsic governance with a manual grant while activation/finalization/revision use intrinsic authorization. [packages/api/src/modules/penilaian/penilaian-periods.service.ts:481](../../../packages/api/src/modules/penilaian/penilaian-periods.service.ts#L481) · [packages/api/src/modules/penilaian/penilaian-periods.service.ts:543](../../../packages/api/src/modules/penilaian/penilaian-periods.service.ts#L543) · [packages/api/src/modules/penilaian/penilaian-recap.service.ts:323](../../../packages/api/src/modules/penilaian/penilaian-recap.service.ts#L323)

**Basis** — D01 / evaluation PRD. **Remediation** — Expose action-specific capabilities and preserve narrowly delegated permissions. **Acceptance** — Controls and API gates agree for each capability and actor.

## CF-10 · Penilaian Forms

**CODE-CONFLICT · Confirmed · High**

Routine score submission rejects REVISING. Form submission code tests FINAL separately. [packages/api/src/modules/penilaian/penilaian-scoring.service.ts:871](../../../packages/api/src/modules/penilaian/penilaian-scoring.service.ts#L871) · [packages/api/src/modules/penilaian/forms/forms.service.ts:1081](../../../packages/api/src/modules/penilaian/forms/forms.service.ts#L1081)

**Basis** — Penilaian §11 / Forms §12. **Remediation** — Confirm revision submission policy with PM/HCO before aligning paths. **Acceptance** — OPEN, FINAL and REVISING tests cover routine and audited corrections.

## CF-11 · CMS

**FEATURE-GAP · Confirmed validation limit · High**

Header inspection reports faststart and may yield unknown duration. The duration limit applies to parsed duration. Codec assurance remains open. [packages/api/src/modules/cms/cms-video.ts:153](../../../packages/api/src/modules/cms/cms-video.ts#L153) · [packages/api/src/modules/cms/cms-video.ts:192](../../../packages/api/src/modules/cms/cms-video.ts#L192) · [packages/api/src/modules/cms/cms-video.ts:212](../../../packages/api/src/modules/cms/cms-video.ts#L212)

**Basis** — CMS P07. **Remediation** — Define verifiable acceptance for codec, duration and streamable layout. **Acceptance** — Fixtures cover unknown metadata, over-limit duration, codecs and non-faststart playback.

## CF-12 · CMS

**CODE-CONFLICT · Confirmed · High**

Picker limits IMAGE; existence validation for editorial attachments and posters is less restrictive. [packages/api/src/modules/cms/cms.service.ts:705](../../../packages/api/src/modules/cms/cms.service.ts#L705) · [packages/api/src/modules/cms/cms-activities.ts:185](../../../packages/api/src/modules/cms/cms-activities.ts#L185) · [packages/api/src/modules/cms/cms-activities.ts:241](../../../packages/api/src/modules/cms/cms-activities.ts#L241)

**Basis** — CMS media contracts. **Remediation** — Enforce IMAGE on image/poster writes and check existing references. **Acceptance** — API rejects VIDEO as image or poster and valid IMAGE still works.

## CF-13 · Ditmawa

**BUSINESS-RULE-CONFLICT · Confirmed · High**

Routes and procedure use Ditmawa actor capability. [apps/web/src/app/(authenticated)/ditmawa/layout.tsx:10](../../../apps/web/src/app/(authenticated)/ditmawa/layout.tsx#L10) · [packages/api/src/modules/dashboard/dashboard.router.ts:11](../../../packages/api/src/modules/dashboard/dashboard.router.ts#L11) · [packages/api/src/modules/identity/identity-policy.ts:36](../../../packages/api/src/modules/identity/identity-policy.ts#L36)

**Basis** — Global SYSTEM_ADMIN / Ditmawa FRs. **Remediation** — Provide administrative oversight without minting a Ditmawa actor. **Acceptance** — Eligible SYSTEM_ADMIN gets intended read access. Granular privacy restrictions remain.

## CF-14 · Dashboard

**UNVERIFIED · Potential scope mismatch · Medium**

Some enabled queries branch on view mode and fixture state. Role-specific personal access needs a combined test. [apps/web/src/features/dashboard/live-dashboard-metrics.tsx:98](../../../apps/web/src/features/dashboard/live-dashboard-metrics.tsx#L98) · [apps/web/src/features/dashboard/live-dashboard-metrics.tsx:137](../../../apps/web/src/features/dashboard/live-dashboard-metrics.tsx#L137)

**Basis** — Dashboard PRD. **Remediation** — Trace each query against actor capabilities and add role/view verification. **Acceptance** — No ineligible personal query from management-only roles.

## CF-15 · Ditmawa

**CODE-CONFLICT · Confirmed static risk · High**

Placeholder retains previous query data across keys. Some loading predicates include data readiness without a separate failure branch in that predicate. [apps/web/src/features/dashboard/ditmawa-pages.tsx:161](../../../apps/web/src/features/dashboard/ditmawa-pages.tsx#L161) · [apps/web/src/features/dashboard/ditmawa-pages.tsx:731](../../../apps/web/src/features/dashboard/ditmawa-pages.tsx#L731)

**Basis** — Ditmawa PRD filters/states. **Remediation** — Key displayed data by selected period and provide an error state. **Acceptance** — Rapid filter changes and failures show correctly scoped data or an explicit retry.

## CF-16 · Ditmawa

**CLEANUP · Confirmed aggregate reuse opportunity · Medium**

Overview invokes constituent APIs. Attendance and activity paths each resolve a period and load attendance aggregates. [packages/api/src/modules/dashboard/dashboard.service.ts:125](../../../packages/api/src/modules/dashboard/dashboard.service.ts#L125) · [packages/api/src/modules/dashboard/dashboard.service.ts:147](../../../packages/api/src/modules/dashboard/dashboard.service.ts#L147) · [packages/api/src/modules/dashboard/dashboard.service.ts:252](../../../packages/api/src/modules/dashboard/dashboard.service.ts#L252)

**Basis** — Ditmawa read model. **Remediation** — Measure duplicate reads before consolidating request-scoped facts. **Acceptance** — Query count reduces with identical aggregate projections and failure isolation.

## CF-17 · Dashboard / Penilaian

**SECURITY · Potential scope mismatch · High**

Personal CSV action invokes shared recap export. Check authorization and result scope by role before concluding data exposure. [apps/web/src/features/dashboard/live-dashboard-metrics.tsx:160](../../../apps/web/src/features/dashboard/live-dashboard-metrics.tsx#L160) · [packages/api/src/modules/penilaian/penilaian-analytics.service.ts:916](../../../packages/api/src/modules/penilaian/penilaian-analytics.service.ts#L916)

**Basis** — Dashboard personal export / least privilege. **Remediation** — Define and enforce explicit personal export scope end to end. **Acceptance** — CSV contains only caller data when requested from Personal, including privileged users.

## CF-18 · Clean-Dorm

**CODE-CONFLICT · Confirmed static discrepancy · Medium**

Busy includes save/finalize/upload. Attachment controls are rendered separately from adjacent disabled fields. [apps/web/src/features/clean-dorm/inspection-form.tsx:429](../../../apps/web/src/features/clean-dorm/inspection-form.tsx#L429) · [apps/web/src/features/clean-dorm/inspection-form.tsx:701](../../../apps/web/src/features/clean-dorm/inspection-form.tsx#L701)

**Basis** — Clean-Dorm draft/finalization. **Remediation** — Prevent attachment changes during save/finalize. **Acceptance** — Concurrent UI events cannot mutate frozen upload state; retry restores controls.

## CF-19 · Clean-Dorm

**FEATURE-GAP · Confirmed split · High**

Period management permits SUPERADMIN, while inventory actions shown use the inspector gate. [packages/api/src/modules/clean-dorm/clean-dorm.service.ts:46](../../../packages/api/src/modules/clean-dorm/clean-dorm.service.ts#L46) · [packages/api/src/modules/clean-dorm/clean-dorm.service.ts:374](../../../packages/api/src/modules/clean-dorm/clean-dorm.service.ts#L374)

**Basis** — PM-04 / global SYSTEM_ADMIN. **Remediation** — Add administrative read/inventory actions while retaining author eligibility. **Acceptance** — Admin can perform approved operations without inspection authorship.

## CF-20 · DT

**CODE-CONFLICT · Confirmed by input trace · Medium**

Reset mutation payload omits the displayed reason. [apps/web/src/features/dt/dt-manager-workspace.tsx:1178](../../../apps/web/src/features/dt/dt-manager-workspace.tsx#L1178) · [apps/web/src/features/dt/dt-manager-workspace.tsx:1187](../../../apps/web/src/features/dt/dt-manager-workspace.tsx#L1187)

**Basis** — DT PRD credential audit. **Remediation** — Carry approved reset reason through contract and stored audit. **Acceptance** — Reason validation and audit retain text; credentials are absent from logs.

## CF-21 · Pelanggaran

**FEATURE-GAP · Confirmed · Medium**

Dashboard drill-down uses a bare list URL. [apps/web/src/features/violations/violations-dashboard.tsx:492](../../../apps/web/src/features/violations/violations-dashboard.tsx#L492)

**Basis** — Pelanggaran PRD dashboard flow. **Remediation** — Propagate supported filter state. **Acceptance** — Destination matches the filtered dashboard population.

## CF-22 · Aspirasi

**BUSINESS-RULE-CONFLICT · Confirmed · Medium**

Quota uses a WIB date key and expires prior-day buckets, so a cross-midnight interval can be lost. [packages/api/src/modules/aspiration/aspiration.service.ts:165](../../../packages/api/src/modules/aspiration/aspiration.service.ts#L165) · [packages/api/src/modules/aspiration/aspiration.service.ts:189](../../../packages/api/src/modules/aspiration/aspiration.service.ts#L189)

**Basis** — Aspirasi minimum interval. **Remediation** — Preserve interval across WIB day rollover with minimal retention. **Acceptance** — Clock-controlled boundary tests keep independent day quotas and interval enforcement.

## CF-23 · Aspirasi

**SECURITY · Confirmed cache policy; live effect unverified · High**

Public items inherit a short shared cache with stale-while-revalidate. [apps/server/src/public-aspiration.ts:11](../../../apps/server/src/public-aspiration.ts#L11) · [apps/server/src/public-aspiration.ts:41](../../../apps/server/src/public-aspiration.ts#L41)

**Basis** — Aspirasi publication and withdrawal. **Remediation** — Agree on takedown latency and validate origin plus consumer caches. **Acceptance** — Withdrawn content becomes unavailable within the approved bound.

## CF-24 · Berita Acara

**FEATURE-GAP · Confirmed navigation gap · High**

Regular menu placeholder is disabled. An active administrative oversight entry for dedicated SYSTEM_ADMIN is absent from the relevant navigation branch. [apps/web/src/config/navigation.ts:255](../../../apps/web/src/config/navigation.ts#L255) · [apps/web/src/config/navigation.ts:388](../../../apps/web/src/config/navigation.ts#L388)

**Basis** — PM-05 / global SYSTEM_ADMIN. **Remediation** — Expose the intended oversight entry using live capabilities. **Acceptance** — Authorized admin can navigate to review without SR authoring or impersonation.

## SEC-01 · Release

**SECURITY · Confirmed workflow gap · High**

Manual dispatch selects a 40-character SHA. The step checks migration diff against running tags without explicit target ancestry or target CI verification. [.github/workflows/deploy-coolify.yml:34](../../../.github/workflows/deploy-coolify.yml#L34) · [.github/workflows/deploy-coolify.yml:59](../../../.github/workflows/deploy-coolify.yml#L59) · [.github/workflows/deploy-coolify.yml:103](../../../.github/workflows/deploy-coolify.yml#L103)

**Basis** — ADR 0005 / release gates. **Remediation** — Bind manual deploy and rollback to approved published provenance and required checks. **Acceptance** — Fixtures reject unapproved revisions and accept authorized rollback.

## SEC-02 · Release

**SECURITY · Confirmed workflow design; runtime unverified · High**

Release sets SHA tags and polls deployment status. The shown rollback uses the prior tag and lacks explicit image/content verification. [.github/workflows/deploy-coolify.yml:72](../../../.github/workflows/deploy-coolify.yml#L72) · [.github/workflows/deploy-coolify.yml:119](../../../.github/workflows/deploy-coolify.yml#L119)

**Basis** — ADR 0005 recovery. **Remediation** — Verify approved image identities and post-rollback readiness. **Acceptance** — Partial rollout restores the expected pair with health evidence.

## SEC-03 · Public Forms

**SECURITY · Potential availability risk · High**

Transaction advisory lock is shared by request operation kind. Contention under production load remains unknown. [packages/api/src/modules/penilaian/forms/public-rate-limit.ts:22](../../../packages/api/src/modules/penilaian/forms/public-rate-limit.ts#L22)

**Basis** — Forms availability / Phase 0 register. **Remediation** — Measure lock waits and saturation on isolated infrastructure. **Acceptance** — Controlled concurrency meets agreed latency and preserves quotas during failure.

## SEC-04 · Ingress

**UNVERIFIED · Operator evidence missing · High**

Historical ADR records required ingress credential rotation. Source cannot prove completion. [ADR 0005, riwayat rotasi](../../decisions/0005-deployment-and-integrations.md#amendment-pm-approved-production-cd-2026-11-09)

**Basis** — ADR 0005. **Remediation** — Obtain rotation and revocation attestation without values. **Acceptance** — Operator confirms replaced credential is invalid and current traffic remains healthy.

## SEC-05 · Identity QR

**SECURITY · Confirmed design limitation · High**

Persistent signed identity token has no per-card revocation path evidenced in the issuer/verifier. [packages/api/src/modules/identity/identity-card.ts:39](../../../packages/api/src/modules/identity/identity-card.ts#L39) · [packages/api/src/modules/identity/identity-card.ts:144](../../../packages/api/src/modules/identity/identity-card.ts#L144)

**Basis** — Identity ID-19 privacy and recovery. **Remediation** — Confirm revocation requirements and compatibility for printed cards. **Acceptance** — Approved revocation semantics are explicit and validated.

## SEC-06 · Signing

**SECURITY · Confirmed shared key · High**

Auth secret feeds QR and anonymous-key functions. Identity cards derive their own context using the same root secret. [apps/server/src/context.ts:53](../../../apps/server/src/context.ts#L53) · [packages/api/src/modules/identity/identity-card.ts:25](../../../packages/api/src/modules/identity/identity-card.ts#L25)

**Basis** — Identity and privacy boundaries. **Remediation** — Review key separation, compatibility and rotation impacts. **Acceptance** — Rotation verifies the intended blast radius without secret output.

## SEC-07 · Public HTTP

**UNVERIFIED · Coverage incomplete in source · Medium**

Forms have a quota. Public CMS/Aspirasi handlers and identity-card route need an edge plus application coverage inventory. [packages/api/src/modules/penilaian/forms/forms.router.ts:95](../../../packages/api/src/modules/penilaian/forms/forms.router.ts#L95) · [apps/server/src/app.ts:274](../../../apps/server/src/app.ts#L274) · [apps/web/src/app/i/[token]/page.tsx:1](../../../apps/web/src/app/i/[token]/page.tsx#L1)

**Basis** — Public availability policy. **Remediation** — Verify effective layers and set appropriate limits for exposed operations. **Acceptance** — Inventory shows policy owner and isolated abuse-budget tests for each surface.

## SEC-08 · Auth

**SECURITY · Confirmed configuration path · High**

Explicit false disables Better Auth limiting. Effective production configuration is unverified. [packages/auth/src/index.ts:150](../../../packages/auth/src/index.ts#L150)

**Basis** — PRD security / production controls. **Remediation** — Verify production configuration guard and approved exception procedure. **Acceptance** — Production startup or policy verification detects disabled limiting.

## SEC-09 · CI

**SECURITY · Confirmed workflow coverage gap · Medium**

Tracked quality workflow runs verify:pr. A dedicated static security scan is absent from inspected workflows. [.github/workflows/ci.yml:48](../../../.github/workflows/ci.yml#L48) · [package.json:1](../../../package.json#L1)

**Basis** — PRD security / release policy. **Remediation** — Define minimum required static checks and ownership. **Acceptance** — Approved checks run in CI with actionable results and exception review.

## SEC-10 · Backend diagnostics

**SECURITY · Confirmed raw logging call; data exposure unverified · High**

Ditmawa section logs the caught error object. Other code paths have sanitized handling. [packages/api/src/modules/dashboard/dashboard.service.ts:30](../../../packages/api/src/modules/dashboard/dashboard.service.ts#L30) · [apps/server/src/services.ts:33](../../../apps/server/src/services.ts#L33)

**Basis** — PRD observability and privacy. **Remediation** — Project safe error fields before logs leave the process. **Acceptance** — Synthetic secrets and row details never appear in representative error logs.
