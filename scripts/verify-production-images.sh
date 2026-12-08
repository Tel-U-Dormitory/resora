#!/usr/bin/env bash
# Run on a disposable Linux runner with both PR images already loaded.
set -euo pipefail
umask 077
root=$(mktemp -d)
project=resora-ci-${root##*.}
project=${project,,}
edge=$project-edge
export RESORA_IMAGE_TAG=verification RESORA_PUBLIC_HOST=resora-ci.invalid
export RESORA_CI_EDGE=$edge
compose() {
  docker compose --env-file /dev/null -p "$project" --project-directory "$root" \
    -f "$root/compose.yml" -f "$root/verification.yml" "$@"
}
cleanup() {
  local result=$?
  trap - EXIT
  compose down --volumes --remove-orphans || result=1
  docker network rm "$edge" || result=1
  rm -rf -- "$root"
  exit "$result"
}
cp docker-compose.prod.yml "$root/compose.yml"
mkdir -p "$root/.private/production"
cat > "$root/.private/production/server.env" <<'EOF'
DATABASE_URL=postgresql://resora_ci:synthetic@db:5432/resora_ci
BETTER_AUTH_SECRET=ci-only-synthetic-auth-secret-000000000000
AUTH_PROXY_SECRET=ci-only-synthetic-proxy-token-000000000000
AUTH_PERF_DIAGNOSTICS_ENABLED=true
DB_POOL_MAX=1
EOF
cat > "$root/.private/production/web.env" <<'EOF'
RESORA_RELEASE_PROBE_KEY=1010101010101010101010101010101010101010101010101010101010101010
RESORA_RELEASE_SHA=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
RESORA_RELEASE_WEB_DIGEST=sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
RESORA_RELEASE_SERVER_DIGEST=sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc
EOF
cat > "$root/verification.yml" <<'EOF'
services:
  web:
    image: resora-pr-web:verification
    pull_policy: never
  server:
    image: resora-pr-server:verification
    pull_policy: never
    depends_on:
      db:
        condition: service_healthy
  db:
    image: postgres:17-alpine
    pull_policy: never
    environment:
      POSTGRES_USER: resora_ci
      POSTGRES_PASSWORD: synthetic
    healthcheck:
      test: ["CMD", "pg_isready", "-U", "resora_ci", "-d", "resora_ci"]
      interval: 2s
      timeout: 3s
      retries: 20
networks:
  default:
    internal: true
  proxy:
    name: ${RESORA_CI_EDGE}
EOF
compose config --quiet
for image in resora-pr-web:verification resora-pr-server:verification; do
  [[ $(docker image inspect "$image" --format '{{index .Config.Labels "coolify.managed"}}') = true ]]
done
docker pull postgres:17-alpine
docker network create --internal "$edge" >/dev/null
trap cleanup EXIT
compose up -d --no-build --pull never --wait --wait-timeout 120

# The disposable schema supports production Auth rate limiting and public
# aspiration reads. Signed readiness separately tests SELECT 1 connectivity.
compose exec -T db psql -X -v ON_ERROR_STOP=1 -U resora_ci -d resora_ci <<'SQL'
CREATE TABLE rate_limit (
  id text PRIMARY KEY,
  key text NOT NULL UNIQUE,
  count integer NOT NULL,
  last_request bigint NOT NULL
);
CREATE TABLE aspirations (
  id uuid PRIMARY KEY,
  category text NOT NULL,
  body text NOT NULL,
  publication_status text NOT NULL,
  public_title text,
  public_body text,
  published_at timestamptz
);
INSERT INTO aspirations VALUES
  ('00000000-0000-4000-8000-000000000001', 'SARAN', 'Private original text', 'PUBLISHED',
   'Public fixture title', 'Moderated fixture text', '2026-01-01T00:00:00Z'),
  ('00000000-0000-4000-8000-000000000002', 'SARAN', 'Private candidate', 'CANDIDATE',
   'Draft title', 'Draft text', NULL),
  ('00000000-0000-4000-8000-000000000003', 'SARAN', 'Private withdrawal', 'WITHDRAWN',
   'Withdrawn title', 'Withdrawn text', '2026-01-01T00:00:00Z');
SQL

# The client only joins the edge network and has no direct route to Express.
docker run --rm -i --pull never --network "$edge" --entrypoint node \
  resora-pr-web:verification --input-type=module - <<'JS'
import assert from "node:assert/strict";
import {createHmac, randomBytes} from "node:crypto";
const key = Buffer.from("10".repeat(32), "hex");
const sign = (value) => createHmac("sha256", key).update(value).digest("hex");
const base = "http://web:3001";
const get = (path, options = {}) =>
  fetch(base + path, {...options, redirect: "manual", signal: AbortSignal.timeout(8000)});
await assert.rejects(fetch("http://server:3002/deployment-ready", {signal: AbortSignal.timeout(3000)}));
assert.equal((await get("/dashboard")).status, 307);
assert.equal((await get("/deployment-ready")).status, 404);
const denied = await get("/trpc/healthCheck");
assert.equal(denied.status, 403);
assert.equal((await denied.json()).code, "UNTRUSTED_AUTH_PROXY");
const ingress = {"x-resora-proxy-token": "ci-only-synthetic-proxy-token-000000000000"};
for (const ip of ["192.0.2.1", "2001:db8::1"]) {
  const headers = {...ingress, "CF-Connecting-IP": ip, "X-Forwarded-For": "192.0.2.99"};
  assert.equal((await get("/trpc/healthCheck", {headers})).status, 200);
  assert.equal((await get("/api/auth/get-session", {headers})).status, 200, "trusted auth session request");
}
assert.equal((await get("/trpc/healthCheck", {
  headers: {...ingress, "CF-Connecting-IP": "192.0.2.1,192.0.2.2"},
})).status, 403);

const aspirationPath = "/api/public/aspirasi";
const aspirationHeaders = {
  ...ingress,
  "CF-Connecting-IP": "192.0.2.1",
  origin: "https://landing.example.test",
};
assert.equal((await get(aspirationPath + "/taxonomy")).status, 403);
assert.equal((await get(aspirationPath + "/items")).status, 403);
assert.equal((await get(aspirationPath, {headers: aspirationHeaders})).status, 404);
for (const path of ["/api/public/aspirasi-preview/taxonomy", "/api/internal/example"]) {
  assert.equal((await get(path)).status, 404);
}
const taxonomy = await get(aspirationPath + "/taxonomy", {headers: aspirationHeaders});
assert.equal(taxonomy.status, 200);
assert.equal(taxonomy.headers.get("access-control-allow-origin"), "*");
assert.equal(taxonomy.headers.get("cache-control"), "public, max-age=60, stale-while-revalidate=60");
assert.deepEqual((await taxonomy.json()).categories.map(({code}) => code),
  ["SARAN", "KRITIK", "APRESIASI", "KELUHAN"]);
const items = await get(aspirationPath + "/items?category=SARAN", {headers: aspirationHeaders});
assert.equal(items.status, 200);
assert.equal(items.headers.get("access-control-allow-origin"), "*");
assert.equal(items.headers.get("access-control-allow-credentials"), null);
assert.equal(items.headers.get("cache-control"), "public, max-age=60, stale-while-revalidate=60");
assert.deepEqual(await items.json(), {
  items: [{
    id: "00000000-0000-4000-8000-000000000001",
    category: "SARAN",
    categoryLabel: "Saran",
    title: "Public fixture title",
    body: "Moderated fixture text",
    publishedAt: "2026-01-01T00:00:00.000Z",
  }],
  total: 1,
});
assert.equal((await get(aspirationPath + "/items", {method: "POST", headers: aspirationHeaders})).status, 405);

const nonce = Math.floor(Date.now() / 1000) + "." + randomBytes(32).toString("hex");
const path = "/api/deployment-ready?nonce=" + nonce;
assert.equal((await get(path)).status, 404);
const options = {headers: {"X-Resora-Release-Proof": sign("check:" + nonce)}};
const reply = await get(path, options);
assert.equal(reply.status, 200);
assert.equal(reply.headers.get("cache-control"), "private, no-store");
const pair = ["a".repeat(40), "sha256:" + "b".repeat(64), "sha256:" + "c".repeat(64)];
assert.equal(await reply.text(), sign(["ready", nonce, ...pair].join(":")));
assert.equal((await get(path, options)).status, 404);
JS

session_buckets=$(compose exec -T db psql -X -At -v ON_ERROR_STOP=1 -U resora_ci -d resora_ci \
  -c "SELECT count(*) FROM rate_limit WHERE key LIKE '%|/get-session'")
[[ $session_buckets = 2 ]] || { echo 'Expected distinct IPv4 and IPv6 auth rate-limit buckets'; exit 1; }

# Dashboard SSR succeeds only if the private identity query reached Express.
logs=$(compose logs --no-color server)
[[ $logs = *IDENTITY_SESSION* ]] || { echo 'Dashboard did not reach private SSR'; exit 1; }
compose exec -T web node --input-type=module - <<'JS'
import assert from "node:assert/strict";
const base = "http://server:3002";
const session = await fetch(base + "/trpc/identity.session?batch=1");
assert.equal(session.status, 200);
assert.deepEqual(await session.json(), [{result: {data: null}}]);
assert.equal((await fetch(base + "/trpc/healthCheck")).status, 404);
assert.equal((await fetch(base + "/api/auth/get-session")).status, 404);
JS
echo 'Linux standalone public rewrite, public aspiration fixture, private SSR and signed readiness passed'
