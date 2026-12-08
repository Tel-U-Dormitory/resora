# F3 isolated rehearsal checklist

Start only in an approved disposable Linux environment with an isolated Cloudflare hostname or zone, a matching Coolify/Traefik instance, a dedicated SSH key and host key, and a synthetic database and accounts. Record the exact versions and hostnames. Use expiring scoped credentials distinct from production. Use the root-owned public-host file for the rehearsal FQDN. Keep production CD disabled and submit manifests only to this isolated receiver.

## Image availability after separate PM approval

1. Record three reviewed, full Git SHAs on rehearsal-only refs. Use the approved F2R code for bootstrap. For rollout, use a separately reviewed descendant with the same schema contract, such as a metadata-only commit that yields a distinct OCI revision. For failure, use a rehearsal-only descendant with one intentional change that returns 503 after the readiness proof is authenticated. Keep the normal web and backend liveness responses so the engine reaches the signed readiness check before rolling back. Hold all three refs outside staging and main.
2. Obtain explicit approval for a one-off GHCR upload to the two fixed repositories. Use a separately approved builder and short-lived package-write access scoped by the publishing account's package permissions. The rehearsal host gets pull-only access. Run the builds from clean checkouts of the reviewed SHAs with the production Dockerfiles and checked-in synthetic env templates. Use unique reserved rehearsal tags and keep the existing staging/main workflow and production environment outside this operation.
3. For each pair, set `slot` to `bootstrap`, `rollout`, or `unhealthy` and `metadata_dir` to a private output directory outside the build context. The following examples assume the publishing identity has already authenticated to GHCR.

```sh
rev=$(git rev-parse HEAD)
tag="rehearsal-f3-$slot-$rev"
source=https://github.com/Tel-U-Dormitory/resora
docker buildx build --platform linux/amd64 -f apps/server/Dockerfile \
  --secret id=web_env,src=apps/web/.env.example \
  --secret id=server_env,src=apps/server/.env.example \
  --label "org.opencontainers.image.source=$source" \
  --label "org.opencontainers.image.revision=$rev" \
  --label coolify.managed=true \
  --tag "ghcr.io/tel-u-dormitory/resora-server:$tag" \
  --metadata-file "$metadata_dir/server.json" --push .
docker buildx build --platform linux/amd64 -f apps/web/Dockerfile \
  --secret id=web_env,src=apps/web/.env.example \
  --secret id=server_env,src=apps/server/.env.example \
  --build-arg NEXT_PUBLIC_SERVER_URL=/ \
  --build-arg API_UPSTREAM_URL=http://server:3000 \
  --build-arg SERVER_URL=http://server:3000 \
  --label "org.opencontainers.image.source=$source" \
  --label "org.opencontainers.image.revision=$rev" \
  --label coolify.managed=true \
  --tag "ghcr.io/tel-u-dormitory/resora-web:$tag" \
  --metadata-file "$metadata_dir/web.json" --push .
```

4. From each metadata file record `containerimage.digest`. On the rehearsal host, pull both fixed repository references by digest with the pull-only identity. Inspect each image for linux/amd64, the exact OCI revision, and `coolify.managed=true`. Record the local image IDs and both digests. Keep all six exact references available through the cleanup and rollback rehearsal. A partial pair is ineligible.
5. Write the existing `resora-release-v1 <sha> <run> <web-digest> <server-digest>` manifest for each verified pair. Use run 0 for the authorized host bootstrap, run 1 for rollout and run 2 for the failed rollout on the fresh rehearsal host. Confirm the unhealthy pair fails signed readiness, leaves the successful-run watermark at 1 and restores the rollout pair. Keep the rehearsal manifests and digests out of production deployment inputs.

Publishing rehearsal tags on the fixed packages does not require a branch merge or a production CD run. The engine validates repository, digest and revision, so the operator must keep rehearsal manifests segregated from production approvals. Revoke temporary write access after upload and review tag retirement after F3. [Buildx build metadata](https://docs.docker.com/reference/cli/docker/buildx/build/#metadata-file) · [GHCR package permissions](https://docs.github.com/en/packages/learn-github-packages/about-permissions-for-github-packages)

## Execution and acceptance

| Step | Procedure and acceptance |
| --- | --- |
| 1. Linux CI | Run both PR checks against dev. Record the exact merge ref, Linux standalone image executions, manifest/recovery results, and Compose and Bash verification. Confirm the PR jobs have read-only permissions and do not publish. |
| 2. Host preflight | Record the Docker/Coolify/Traefik versions, clock sync, file ownership and available space on the actual Docker root and release filesystem. Confirm no application ports are published and establish a synthetic recovery point. |
| 3. Effective SSH policy | Verify sshd and sudo syntax, effective Match settings and the pinned key. Send a valid manifest to the fixed command. Confirm shell, alternate commands, unexpected arguments, SFTP, PTY, forwarding, password auth, wrong host key, wrong deployment key, malformed input and a stalled stream are rejected. Verify a stalled stream cannot block status and no unauthorized command alters state. |
| 4. Provision ingress | Install the dedicated per-hostname AOP certificate and CA plus scoped DNS-01 resolver. Confirm Cloudflare Full (strict), valid issuance and durable ACME storage while direct public HTTP remains redirect-only. |
| 5. Real trust boundary | Through Cloudflare, verify the rehearsal hostname serves the expected application. From a controlled test machine check that a direct-origin request, a client without the authorized AOP cert, and a Host/SNI mismatch never reach an application handler. Record TLS/router outcomes without capturing credentials. |
| 6. Visitor identity | Use controlled IPv4 and IPv6 clients. Verify the proxy sees the actual Cloudflare peer and Express uses the Cloudflare-provided visitor identity. Compare permitted edge requests with forged forwarding, visitor-IP and ingress-token metadata. Confirm rejection or trusted overwrite, and independent throttling where appropriate. Redact visitor addresses from shared evidence. |
| 7. Standalone boundaries | Start the actual reviewed Linux pair. Verify same-origin browser API traffic uses Next.js to backend port 3000 and SSR reaches port 3002. Confirm a proxy-only peer cannot reach port 3002 and its only allowed operations from the app network are GET identity.session and GET deployment-ready. A missing, stale, malformed or replayed public readiness proof must not initiate another DB check. Use a disposable DB outage to verify readiness fails while process liveness stays healthy. |
| 8. First installation | On an empty host verify normal deployment is rejected. Bootstrap a reviewed run-0 pair. Compare both running image IDs and digest references with the manifest, verify signed HTTPS readiness, and confirm current is written only after success. Exercise a failed first install on a reset disposable host and confirm recovery leaves no healthy baseline. |
| 9. Healthy rollout | Submit the second pair with a higher run. Confirm current and previous switch, old digests remain available, and the signed response matches the new pair. Confirm a stale run is rejected. |
| 10. Automatic rollback | Submit the deliberately unhealthy pair. Confirm a failing CI/receiver result, restoration of the prior healthy image IDs and proof, and an unchanged successful-run watermark. Repeat with restoration deliberately blocked and verify pending is retained. |
| 11. Interrupted transactions | In the disposable environment interrupt a first install and an upgrade around the state commit. Check status and run recover. Confirm incomplete bootstrap cleanup, preservation of the recorded current revision after a committed upgrade, and that failed recovery blocks later rollouts. |
| 12. Manual rollback | Use the administrator command. Verify the previous image pair and runtime snapshot, the signed HTTPS response, correct pointer swap, and unchanged watermark. |
| 13. Cleanup cycle | Inventory the current, previous and a controlled pending pair and their exact RepoDigests, stopped references and snapshots. Run the approved Coolify cleanup cycle with its release-specific options on the disposable host and inspect its execution log. Verify all protected references still resolve. Separately run targeted cleanup for an obsolete release and verify it is removed. Recover and roll back, then verify HTTPS proof and both image IDs. Record disk-space changes and repeat after changes to cleanup or the installed Docker/Coolify version. |
| 14. Proxy persistence and rotation | Recreate the rehearsal proxy through the approved Coolify procedure. Verify the mounted CA, private middleware and resolver, then repeat TLS and direct-origin checks. Demonstrate DNS-01 issuance and the renewal procedure with an isolated ACME configuration. Exercise AOP overlap with a dedicated new client certificate and confirm that the retired trust path is rejected after removal. |
| 15. Approval | Retain sanitized evidence of check results, exact revision/digests, state transitions, certificate dates and cleanup. Escalate ambiguous outcomes. PM separately decides production candidate, database compatibility and rollout authorization. |

Operator commands and external provider procedure. [Main Server runbook](README.md) · [Ingress runbook](../traefik/README.md)
