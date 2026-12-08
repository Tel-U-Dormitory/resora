# Main Server deployment and bootstrap

GitHub Actions publishes the web and server images and sends a manifest through SSH. Coolify owns Traefik and its external network. A host administrator installs and updates the deployment engine and Compose template separately from the workflow. Keep CD disabled until the integration and release gates are approved.

## Repository and host preflight

1. Record the release revision, both registry digests, and the exact engine and Compose revision. Run the Code Quality and Docker Build checks on a PR targeting dev. The PR jobs install from the frozen lockfile, run verify:pr and the deployment fixtures, then build and load each production image once for an isolated Linux runtime check. The container check uses a disposable PostgreSQL instance with no application schema, synthetic keys, and private Docker networks. It checks Compose, Next.js standalone, ingress, private SSR and signed readiness. It does not exercise real Cloudflare, Traefik or SSH.
2. Verify the approved host has Docker Compose v2, Python 3, OpenSSL, curl, flock, a synchronized clock, adequate space on both filesystems, and an empty or recognized RESORA release root. Verify that only the web service will join the external bridge. Keep a known-good admin connection and provider console access while onboarding SSH.
3. On production, leave /var/lib/resora/public-host absent to use the production hostname. On an isolated rehearsal host, place the approved rehearsal FQDN in this root-owned file, with no scheme, port or path. The engine snapshots it per release and uses it for both Compose and HTTPS readiness. Confirm both the DNS record and the AOP certificate correspond to that hostname.

## Host-owned installation

On the approved Ubuntu host, install from a reviewed checkout using an administrator account. Run these commands only after approval. Use an existing root-managed, non-writable home for the deployment identity. Its login shell is /bin/sh so OpenSSH can launch the forced command. The account has a locked password, a dedicated key, and no Docker or administrative group membership.

```sh
sudo install -d -o root -g root -m 0755 /usr/local/libexec/resora /etc/ssh/authorized_keys
sudo install -d -o root -g root -m 0700 /var/lib/resora /var/lib/resora/.private \
  /var/lib/resora/.private/production /var/lib/resora/.docker
sudo useradd --system --no-create-home --home-dir /var/empty --shell /bin/sh resora-deploy
sudo install -d -o root -g root -m 0755 /var/empty
sudo passwd -l resora-deploy
sudo install -o root -g root -m 0755 scripts/deploy-prod.sh /usr/local/libexec/resora/engine
sudo install -o root -g root -m 0755 deploy/main-server/deploy.sh /usr/local/libexec/resora/deploy
sudo install -o root -g root -m 0755 deploy/main-server/receive.sh /usr/local/libexec/resora/receive
sudo install -o root -g root -m 0644 docker-compose.prod.yml /var/lib/resora/docker-compose.prod.yml
sudo install -o root -g root -m 0440 deploy/main-server/sudoers.example /etc/sudoers.d/resora-deploy
sudo visudo -c
```

Use a root-owned authorized_keys file at /etc/ssh/authorized_keys/resora-deploy, readable by sshd, containing the single approved deployment public key prefixed with restrict. Review the [Match block](sshd.example.conf), append it after global directives, and run sshd -t and sshd -T -C with the deployment user and an expected source. Verify the effective forced command, public-key-only access, no forwarding or PTY, and global PermitUserEnvironment=no. Check effective AcceptEnv and PAM environment restrictions so SSH cannot set shell startup or loader variables. Verify the account has zero additional sudo rules. Keep an existing admin session open during the approved SSH reload. [OpenSSH sshd_config reference](https://man.openbsd.org/sshd_config)

The sudo rule grants the fixed root launcher with zero arguments. It starts the engine with an empty inherited environment and fixed PATH, HOME, and Docker configuration. Only an administrator can invoke bootstrap, status, recover, rollback, or cleanup. The receiver can submit only a manifest. Docker access is effectively root access. Protect each ancestor of the executables, template, config and release directory from changes by the deployment identity. The engine checks ownership and mode and rejects symlinks in these paths. Keep the release snapshots on the deployment-root filesystem. Check sudo -l for the identity and inspect the paths with namei -l. The SSH acceptance and rejection cases are in the rehearsal checklist.

Stage approved web.env, server.env and a host-specific smoke.key under /var/lib/resora/.private/production. Set root:root and mode 0600. Generate smoke.key as 32 random bytes written as lowercase hex, without printing it. Keep it distinct from AUTH_PROXY_SECRET, which still matches the private [Traefik ingress setup](../traefik/README.md). Use the approved runtime secrets and review their compatibility with both releases before rotating them. Private GHCR images need a dedicated read:packages credential in the root-only /var/lib/resora/.docker/config.json with mode 0600. Use password-stdin and a trusted host-installed Docker CLI. Restrict GitHub publication access because the manifest authorizes execution of images published to the fixed repositories.

Configure GitHub production with VPS_HOST, VPS_PORT, VPS_SSH_KEY and VPS_KNOWN_HOSTS. Obtain the pinned host-key line through the provider console or an independent trusted channel. The runner uses the exact resora-deploy identity, its private known-hosts file, and strict checking. It does not use VPS_USER or VPS_DEPLOY_PATH.

## External providers and database

Complete the Traefik/Cloudflare setup, including the DNS-01 resolver, custom per-hostname AOP and cache bypass, before bootstrap. Agree on the CA and key rotation sequence and verify persistence after proxy recreation. [Ingress runbook](../traefik/README.md)

Compare the database migration history and feature-required tables, constraints and permissions against the selected revision, the rollback revision, and any active Vercel revision. Use the read-only migration check only against an explicitly approved target. Confirm that writes from the new revision remain readable by the old revisions and review the recovery point with the database owner. A successful SELECT 1 establishes connectivity only. [Database setup and guarded migration checks](../../docs/setup.md#4-version-controlled-migrations) · [Parallel Vercel operation](parallel-vercel.md)

Publication uses reviewed staging and main commits, fixed GHCR repositories, full-SHA tags and OCI revision labels. The main deployment job depends on both successful publishing steps and the runner validates both returned digests. Registry digests identify the bytes pulled, and the label check catches a mismatched revision. These checks rely on protected source and workflow review, trusted runner/build inputs and upstream base images, correct GHCR push permissions, and a deployment key restricted to the production environment. An authorized registry writer can supply a revision label. Scope registry credentials to their role and retain both exact rollback digests independently of mutable tags.

## Manifest and first release

Send one ASCII record over stdin, terminated by one LF. The command is resora-release-v1. The manifest has no paths, repository names, shell text, or optional fields.

```text
resora-release-v1 <40 lowercase hex revision> <run> sha256:<64 lowercase hex web digest> sha256:<64 lowercase hex server digest>
```

Normal CI requires a positive run newer than the recorded watermark. The separately authorized initial release uses run 0. The parser reads at most 257 bytes with a 15-second deadline before taking the deployment lock. The engine checks the coolify local bridge, Compose and runtime inputs, and disk space on the actual Docker data-root and release filesystems. It pulls both digest-pinned images from ghcr.io/tel-u-dormitory/resora-web and ghcr.io/tel-u-dormitory/resora-server, checks both OCI revision and cleanup exclusion labels, and creates retention references before touching the stack.

Use a private file with the independently reviewed baseline manifest. With ingress installed, a schema-compatible image pair published, and no existing RESORA Compose project on the host, the operator runs:

```sh
sudo /usr/local/libexec/resora/deploy bootstrap < approved-baseline.manifest
sudo /usr/local/libexec/resora/deploy status
```

The engine runs Compose with no build or additional pulls, waits for both container health checks, and compares the actual image IDs with the manifest digests. It then allows a bounded interval for Traefik discovery, certificate issuance and signed HTTPS readiness. Only then does it record the baseline. A failed first install removes that attempted project without deleting volumes or committing a healthy state. If interrupted or cleanup fails, the pending marker survives. The operator can run recover, review the result, and retry bootstrap. An unmanaged stack requires separate review.

## Readiness, rollback, and retention

The smoke check calls /api/deployment-ready on the recorded public hostname using ordinary DNS and HTTPS certificate validation. It sends a timestamped 256-bit nonce and a host-keyed request proof. Next.js checks the exact shape, expiry and proof before contacting Express, then consumes the challenge in its bounded per-process replay cache. Express answers on port 3002 after a read-only SELECT 1. The response signs the challenge, revision and pair that the engine checked against the local image IDs. Each retry uses a new challenge. Bypass caching for this path and exclude the proof header from Cloudflare, Traefik, and application logs. A process restart clears the cache. A captured proof still expires 30 seconds after its signed issue time, with up to five seconds of accepted clock skew for a future timestamp.

The public rewrite still targets server:3000 and the browser API base stays /. At runtime SERVER_URL overrides the build-time SSR placeholder and addresses server:3002. The private port only serves the exact read-only session and deployment-readiness paths. Both application ports are unpublished. The readiness key is absent by default on Vercel.

Under one host lock, the engine snapshots the Compose template, image references, runtime files and probe key. It flushes and atomically renames the pending marker before replacing containers. It then commits current, previous and watermark together only after successful verification. Recovery re-reads the recorded state to handle an interruption on either side of the rename. If no baseline exists it cleans the incomplete first install. With a baseline it reapplies the recorded current release and verifies it. Failed recovery retains the marker. Manual rollback uses the same checks and leaves the successful-run watermark intact. A disconnected runner can leave the host transaction running, so check state before retrying. The latest admitted CI transaction writes /var/lib/resora/deploy.log, readable by root only.

```sh
sudo /usr/local/libexec/resora/deploy status
sudo /usr/local/libexec/resora/deploy recover
sudo /usr/local/libexec/resora/deploy rollback
sudo /usr/local/libexec/resora/deploy cleanup '<reviewed-obsolete-release-id>'
```

The engine reserves 8 GiB for image pull/extraction and 1 GiB for snapshots and logs, adding them on a shared filesystem. Alert before those floors, for example at 12 GiB on Docker storage and 2 GiB on separate release storage, or 14 GiB on a shared filesystem. Adjust after measuring pulled sizes and write rates.

Coolify 4.7.10 removes selected stopped containers carrying coolify.managed=true. Its generic image cleanup also attempts non-forced deletion of unused repository references, including digests outside its application inventory. RESORA sets coolify.managed=true on the final images for that explicit exclusion and overrides the container label to false in Compose and on the stopped retainers. The stopped retainers provide references against dangling-image cleanup. Coolify's schedule/threshold controls do not give a durable exclusion by themselves. Avoid parallel cleanup tools that remove stopped containers or force-remove images, and verify the installed version's effective cleanup before CD. [Coolify 4.7.10 cleanup source](https://github.com/coollabsio/coolify/blob/v4.7.10/app/Actions/Server/CleanupDocker.php#L222-L295) · [Coolify scheduler behavior](https://github.com/coollabsio/coolify/blob/v4.7.10/app/Jobs/DockerCleanupJob.php#L108-L155)

Use the targeted cleanup command only for an explicitly reviewed obsolete release. It holds the deployment lock and excludes current, previous and pending snapshots and their image IDs. Keep those exact digest pairs available in GHCR even if SHA tags are reused. If a required image or retainer is missing, stop rollouts and retain state and pending markers. In an approved maintenance window under the same lock, consult the protected release snapshot, re-pull only its recorded digests, check the OCI revision, image IDs and exclusion labels, and restore missing stopped references using the same names, false container label, and no network. Then release the lock and run recover or rollback. If GHCR cannot supply an exact pair, escalate to the release owner before selecting a new baseline.

## Activation and emergency stop

Keep CD_ENABLED=false until PM approves the candidate and confirms both PR checks, the production Docker artifacts, the F3 rehearsal, database compatibility and the initial verified production baseline. Check the production environment limits deployment to main and scopes the deployment key. After approval, enabling the variable allows a future successful main publication to deploy. To stop new attempts, set CD_ENABLED=false and cancel queued jobs as appropriate. An accepted host transaction can continue after the runner disconnects. Check status and the root-private log, then use the documented recovery or rollback path. [F3 rehearsal and acceptance checklist](f3-rehearsal.md)
