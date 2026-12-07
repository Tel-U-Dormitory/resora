# Main Server deployment and bootstrap

GitHub Actions publishes the web and server images and sends a manifest through SSH. Coolify owns Traefik and its external network. A host administrator installs and updates the deployment engine and Compose template separately from the workflow. Keep CD disabled until the integration and release gates are approved.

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

The sudo rule grants the fixed root launcher with zero arguments. It starts the engine with an empty inherited environment and fixed PATH, HOME, and Docker configuration. Only an administrator can invoke bootstrap, status, recover, rollback, or cleanup. The receiver can submit only a manifest. Docker access is effectively root access. Protect each ancestor of the executables, template, config and release directory from changes by the deployment identity. The engine checks ownership and mode and rejects symlinks in these paths. Keep the release snapshots on the deployment-root filesystem.

Stage approved web.env, server.env and a host-specific smoke.key under /var/lib/resora/.private/production. Set root:root and mode 0600. Generate smoke.key as 32 random bytes written as lowercase hex, without printing it. Keep it distinct from AUTH_PROXY_SECRET, which still matches the private [Traefik ingress setup](../traefik/README.md). Use the approved runtime secrets and review their compatibility with both releases before rotating them. Private GHCR images need a dedicated read:packages credential in the root-only /var/lib/resora/.docker/config.json with mode 0600. Use password-stdin and a trusted host-installed Docker CLI. Restrict GitHub publication access because the manifest authorizes execution of images published to the fixed repositories.

Configure GitHub production with VPS_HOST, VPS_PORT, VPS_SSH_KEY and VPS_KNOWN_HOSTS. Obtain the pinned host-key line through the provider console or an independent trusted channel. The runner uses the exact resora-deploy identity, its private known-hosts file, and strict checking. It does not use VPS_USER or VPS_DEPLOY_PATH.

## Manifest and first release

Send one ASCII record over stdin, terminated by one LF. The command is resora-release-v1. The manifest has no paths, repository names, shell text, or optional fields.

```text
resora-release-v1 <40 lowercase hex revision> <run> sha256:<64 lowercase hex web digest> sha256:<64 lowercase hex server digest>
```

Normal CI requires a positive run newer than the recorded watermark. The separately authorized initial release uses run 0. The engine checks the coolify local bridge, Compose and runtime inputs, and disk space on the actual Docker data-root and release filesystems. It pulls both digest-pinned images from ghcr.io/tel-u-dormitory/resora-web and ghcr.io/tel-u-dormitory/resora-server, checks both OCI revision labels, and creates retention references before touching the stack.

Use a private file with the independently reviewed baseline manifest. With ingress installed, a schema-compatible image pair published, and no existing RESORA Compose project on the host, the operator runs:

```sh
sudo /usr/local/libexec/resora/deploy bootstrap < approved-baseline.manifest
sudo /usr/local/libexec/resora/deploy status
```

The engine runs Compose with no build or additional pulls, waits for both container health checks, and compares the actual image IDs with the manifest digests. It then allows a bounded interval for Traefik discovery, certificate issuance and signed HTTPS readiness. Only then does it record the baseline. A failed first install removes that attempted project without deleting volumes or committing a healthy state. If interrupted or cleanup fails, the pending marker survives. The operator can run recover, review the result, and retry bootstrap. An unmanaged stack requires separate review.

## Readiness, rollback, and retention

The smoke check calls /api/deployment-ready on the production hostname using ordinary DNS and HTTPS certificate validation. It sends a fresh 256-bit nonce and a host-keyed request proof. The route signs the nonce and active revision/digest pair only after receiving a 204 from Express on the private port 3002. Express performs a read-only SELECT 1 against its configured pool. The reply is a non-cacheable HMAC. A cache replay or a different origin cannot answer a fresh challenge without the host-specific key. Bypass caching for this path and exclude the proof header from Cloudflare, Traefik, and application logs. The Compose health checks are still process liveness checks. Readiness does not validate schema compatibility or business functionality.

The public rewrite still targets server:3000 and the browser API base stays /. At runtime SERVER_URL overrides the build-time SSR placeholder and addresses server:3002. The private port only serves the exact read-only session and deployment-readiness paths. Both application ports are unpublished. The readiness key is absent by default on Vercel.

Under one host lock, the engine snapshots the Compose template, image references, runtime files and probe key. It flushes and atomically renames the pending marker before replacing containers. It then commits current, previous and watermark together only after successful verification. Recovery re-reads the recorded state to handle an interruption on either side of the rename. If no baseline exists it cleans the incomplete first install. With a baseline it reapplies the recorded current release and verifies it. Failed recovery retains the marker. Manual rollback uses the same checks and leaves the successful-run watermark intact. A disconnected runner can leave the host transaction running, so check state before retrying. SSH-run logs remain root-private in the deployment root.

```sh
sudo /usr/local/libexec/resora/deploy status
sudo /usr/local/libexec/resora/deploy recover
sudo /usr/local/libexec/resora/deploy rollback
sudo /usr/local/libexec/resora/deploy cleanup '<reviewed-obsolete-release-id>'
```

The engine reserves 8 GiB for image pull/extraction and 1 GiB for snapshots and logs, adding them when both roots share a filesystem. Recalibrate against the approved images and the host's write rate. Stopped, labelled retention containers reference both exact images per release. Targeted cleanup under the same lock excludes current, previous and pending release states, avoids deleting their image IDs even when shared, and removes only explicitly selected obsolete artifacts. Disable host cleanup jobs that can delete these containers or images, or demonstrate their exclusion before CD activation. A 99% Coolify threshold does not establish retention. Keep both current and rollback digests available in GHCR and rehearse rollback after the approved cleanup cycle. Avoid global prune.

F2C still needs an approved isolated origin for SSH and ingestion rehearsal, standalone Linux images and split-upstream verification, real Coolify/Cloudflare ingress and cache checks, and a tested retention policy. Keep CD disabled while the production release pair and migration compatibility are reviewed. This procedure does not apply migrations.
