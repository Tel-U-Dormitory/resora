# ADR-0005: Docker/VPS deployment; institutional integrations deferred

**Date:** 2026-10-10 | **Status:** Production configuration implemented; deployment pending; integrations deferred

## Decision

**Main Server F2A ingress:** The production Compose route uses Coolify's Traefik
and `coolify` network. Custom Cloudflare origin authentication, the DNS-01
resolver and private header handling are specified in the
[Main Server ingress runbook](../../deploy/traefik/README.md). GitHub Actions
continues to control RESORA releases. The older NPM notes describe the prior host.

**Main Server F2B releases (superseded 2026-12-10):** The forced-SSH release
engine was replaced by Coolify. GitHub Actions publishes SHA-tagged images and
deploys them through the Coolify API; see the amendment below.

Retain Docker images/Compose for **web and server**, with pnpm installation, Bun 1.3.13 Express runtime and Next.js standalone Node runtime. Supabase managed PostgreSQL is the external default; Docker local PostgreSQL remains optional behind the `local-db` profile. Preserve Varlock; `DATABASE_URL` is Session Pooler, `DIRECT_DB_URL` preferred for reviewed migrations without silently switching after failure. The historical Phase 2 production configuration targeted Rumahweb Ubuntu 24.04 with existing Nginx Proxy Manager on external network `resora-proxy`, domain `telkomdormitory.com`. This does not authorize deployment. University SSO and university/asrama data API integrations are **deferred**; do not make NEED-001 depend on an assumed external API. PM will privately supply the authorized SR CSV before pilot UAT; synthetic accounts until then. Gmail SMTP is planned in Phase 2, display name `RnD SR XIV`, sender address/credentials environment-only.

## Consequences / gates

**Historical deployment scope (2026-10-18, Phase 2):** Supabase remains the external production database for now; PostgreSQL Docker is development-only behind `local-db`. This supersedes the 2026-10-16 planned Docker-primary direction. Manual SUPERADMIN local dump functionality remains, disabled for production Supabase. No scheduled synchronization or automatic restore/failover. No existing database/data is changed. Standalone production Compose publishes no application ports and connects only web to NPM; see [VPS runbook](../setup.md#9-rumahweb-vps-compose-production-historical-phase-2). Phase 3 adds authenticated NPM client-IP metadata with a separate runtime-only shared secret, preserving Express trust proxy=false and Better Auth counters. Operator application/verification of effective-location headers and real-IP settings remains a go-live gate; see the setup client-IP runbook.

Need authorized manual/import source of truth, secure credentials, domain/TLS, reverse proxy, secret rotation, Supabase backup/restore verification (separate local-volume backup if local PostgreSQL is used), production observability and rollback. No production credentials/data committed to Git.

**Synchronization (2026-10-10):** external Supabase and pnpm/Docker configuration are implemented, while VPS deployment remains planned. No migrations/deployment are authorized by this document.

## Amendment: PM-approved production CD (2026-11-09)

RESORA uses `resora.telkomdormitory.com`; the apex is reserved for the dormitory landing page. Production was reported running by the operator; this amendment implements CD locally and does not claim remote activation. Main merge is the approved ongoing deployment trigger after exact-SHA Code Quality and both image publications. Main rebuilds its own image pair, superseding manual promotion of identical staging artifacts. Staging UAT/review remain required; staging deployment is manual. Production environment `CD_ENABLED` remains false until baseline adoption and go-live checks.

Use GHCR and host-owned Compose behind Coolify-managed Traefik with digest references, verified SSH, branch-scoped queued concurrency, host flock, private release/env snapshots, atomic state and checked rollback. No Watchtower, deployment service, runtime build, automatic migration or global image prune. Retain current/previous image pairs; cleanup is operator-reviewed. The exposed ingress credential must be rotated under separate supervision before activation. See [current CD runbook](../setup.md#11-main-server-cicd); older manual-only/deployment-pending statements above are historical.

The November deployment procedure above is historical. For the current manual path, the workflow validates the SHA shape and the migration-diff acknowledgement. CI/publication provenance and rollback state require separate verification for a manually selected SHA.

## Amendment: Coolify deployment (2026-12-10)

RESORA runs on the Main Server as two Coolify Docker Image applications (`resora-server`, `resora-web`). `CD — Deploy to Coolify` follows a successful main publication, sets both image tags to the commit SHA and deploys server then web; a failure restores the previous tag. Releases that change migrations stop for a manual, migration-first deployment. Rollback redeploys a previous SHA from GHCR. The SSH receiver, host engine, `CD_ENABLED` and `VPS_*` settings are retired. Traefik ingress templates under `deploy/traefik` remain in use. See [Main Server CI/CD](../setup.md#11-main-server-cicd).
