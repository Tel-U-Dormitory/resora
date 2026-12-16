# Phase 1 code compliance backlog

Use the [code compliance register](code-compliance-register.md) for the source evidence, approved criteria and individual remediation boundaries. Begin with isolated fixtures. Approval for a business rule, a runtime change and a deployment are separate.

## Confirmed discrepancies

| Priority | Finding references and objective | Components, risk and dependencies | Acceptance and required verification |
| --- | --- | --- | --- |
| High | CF-04, CF-13, CF-19, CF-24 · legitimate SYSTEM_ADMIN oversight | Activity, Ditmawa, Clean-Dorm, Daily Log and shared navigation. Administrative denial and potential role workarounds. PM-04–06 and global SYSTEM_ADMIN policy define the boundary. | Positive and negative role matrix through direct API and navigation. Verify scope, lifecycle, audit, author/participant exclusion and absence of impersonation. |
| High | CF-05, CF-06 · attendance matrix and Broadcast routes | Penilaian points tab, Attendance report/CSV, Broadcast layout and policy. Missing entry or inconsistent direct access. Matrix permissions follow NEED-001. | Browser navigation, direct-route authorization, selected-event filter, full CSV and DT versus SR Broadcast cases. |
| High | CF-07, CF-20 · correct account explanations and reset audit | Identity account creation, DT reset dialog/API, password gate. User lockout or reason loss. Use the approved account and credential policies. | Check ordinary SR/DT initial login, dedicated SYSTEM_ADMIN and administrator-triggered reset separately. Verify reason delivery and sanitized audit. |
| High | CF-08, CF-09, CF-10 · evaluation governance and revision behavior | Penilaian policies, forms and UI capabilities. Wrong evaluator or premature submission. Official replacement and revision scope depend on HCO/PM. | Test primary versus official substitute, self-decision, action-specific grant matrix, and OPEN/FINAL/REVISING across SR and public forms. |
| High | CF-11, CF-12 · CMS upload and attachment validation | Video parser, image/poster validation, R2 renditions. Unverified media can fail playback or corrupt display assumptions. Keep already published items compatible or handle them explicitly. | Synthetic media fixtures for wrong kinds, missing metadata, nominal video, size/duration boundary, faststart and supported playback. Verify copy, authorization and withdrawal on isolated R2. |
| Medium | CF-01, CF-02, CF-18 · design and mutation consistency | DS v2, native sheet and Clean-Dorm attachment controls. Wrong radius or stale mutation payload. PM-01–03 apply. | Computed styles, focus, reduced motion, mobile/desktop cases including 1199/1200px, plus concurrent save/finalize interaction checks. |
| Medium | CF-15, CF-16, CF-21 · reporting state and filters | Ditmawa cache/aggregator and violations drill-down. Incorrect period attribution or duplicate queries. Determine measured query count before refactoring. | Rapid period change with delayed/failing responses, stable totals, and filtered dashboard-to-list equivalence. |
| Medium | CF-22 · preserve aspiration interval across WIB midnight | Aspiration quota persistence. The interval and daily maximum serve different rules. | Exact clock-boundary tests, including day rollover, expiry and concurrent submissions. Preserve anonymous materialization. |

## Security and unverified scope investigations

| Priority | Finding references and area | Components, risk and dependencies | Acceptance and required verification |
| --- | --- | --- | --- |
| High | SEC-01, SEC-02, SEC-04 · release identity and ingress | Workflows, registry and Coolify recovery. Unapproved revisions or unverified recovery. Rotation evidence belongs to operators. | Run isolated ancestry/CI eligibility and partial rollback fixtures. Obtain sanitized evidence of retained image identities, restored health and completed credential rotation. |
| High | SEC-03, SEC-07, SEC-08 · throttling and public availability | PostgreSQL locks, Better Auth configuration, public REST/QR paths and edge rules. Database waits or uncovered request paths. | Measure isolated concurrency and lock wait, verify edge policy owner, and test production config validation using synthetic settings. |
| High | SEC-05, SEC-06, SEC-10, CF-17, CF-23 · privacy and revocation | Identity QR and signing, diagnostics, personal exports and withdrawal caches. Key rotation, export leakage and continued publication affect different trust boundaries. | Validate per-card revocation requirements, assess key/domain separation, capture sanitized exception fixtures, check privileged Personal CSV, and test withdrawal latency through an isolated consumer. |
| Medium | SEC-09, CF-14 · static checks and dashboard scope | Workflow coverage and general dashboard query gating. Determine supported security tooling and actual requests per role. | Approved scanner/report owner and positive/negative personal and management request traces. |

## Deferred capabilities and decision prerequisites

| Priority | Reference | Required evidence and dependency |
| --- | --- | --- |
| High | PM-04, FG-EVAL-01, CF-08, CF-10 | PM/HCO confirmation of Clean-Dorm grant issuer/recipient eligibility, official substitute attribution, revision intake, required cycles and completeness thresholds. Test approved rules with both eligible and ineligible actors. |
| High | PM-07 and Penilaian D09 | HCO sign-off on configured grace and exact 15-minute boundary, plus the approved dashboard completeness denominator. Test fixed timestamp fixtures and missing evaluation components. |
| Medium | FG-DIT-01, FG-DASH-01 | Confirm granular access, aggregation ownership and export formats. Validate aggregate projections, export scopes and no personal disclosure. |
| Medium | FG-CMS-01, FG07 | Confirm website consumer scope and DT Daily Log authoring policy. Preserve standalone routes while published-only/cache and author eligibility are checked. |
| Deferred | Calendar, social issue reporting and external evaluation | Activate only after the relevant PRD scope, data owner and permission rules have been approved. |
