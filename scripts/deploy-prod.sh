#!/usr/bin/env bash
# Installed by the host administrator. The privileged launcher supplies a clean environment.
set -euo pipefail
umask 077
die() { echo "ERROR: $*" >&2; exit 1; }
mode=${1:-}; root=${2:-}
valid_id() { [[ $1 =~ ^[0-9]{1,10}-[0-9a-f]{40}-[a-zA-Z0-9]{6}$ ]]; }
valid_sha() { [[ $1 =~ ^[0-9a-f]{40}$ ]]; }
valid_digest() { [[ $1 =~ ^sha256:[0-9a-f]{64}$ ]]; }
default_public_host=resora.telkomdormitory.com
valid_host() {
  [[ ${#1} -le 253 && $1 =~ ^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])?$ ]]
}
valid_run() { [[ $1 =~ ^(0|[1-9][0-9]{0,9})$ ]]; }

# Validate each ancestor. Protected directories make subsequent opens race-safe against the SSH user.
protected() {
  local path=$1 owner perms
  [[ $path = /* && $path = "$(realpath -e -- "$path")" ]] || die 'Non-canonical or missing protected path'
  while :; do
    [[ ! -L $path && ( -f $path || -d $path ) ]] || die 'Invalid protected path type'
    read -r owner perms < <(stat -c '%u %a' -- "$path") || die 'Cannot inspect protected path'
    [[ $owner = 0 || $owner = "$EUID" ]] && (( (8#$perms & 0022) == 0 )) || die "Unsafe ownership or permissions: $path"
    [[ $path = / ]] && break
    path=${path%/*}; path=${path:-/}
  done
}
private_file() {
  protected "$1"
  [[ -f $1 && -s $1 && $(stat -c %a -- "$1") = 600 ]] || die 'Expected a nonempty private 0600 file'
}
[[ $root = /* && $root != / && -d $root ]] || die 'Existing absolute deployment root required'
protected "$root"
protected "$(realpath -s -- "$0")"
if [[ -e $root/.docker || -L $root/.docker ]]; then
  protected "$root/.docker"
  [[ -d $root/.docker && $(stat -c %a -- "$root/.docker") = 700 ]] || die 'Invalid private Docker configuration directory'
  if [[ -e $root/.docker/config.json || -L $root/.docker/config.json ]]; then private_file "$root/.docker/config.json"; fi
  [[ ! -e $root/.docker/cli-plugins && ! -L $root/.docker/cli-plugins ]] || die 'Only host-installed Docker CLI plugins are allowed'
fi
read_manifest() {
  # Bound both bytes and time, including NULs and trailing lines. Output only validated fields.
  local manifest
  manifest=$(timeout 15s python3 -I -c 'import re, sys
data = sys.stdin.buffer.read(257)
pattern = rb"resora-release-v1 ([a-f0-9]{40}) (0|[1-9][0-9]{0,9}) (sha256:[a-f0-9]{64}) (sha256:[a-f0-9]{64})\n"
match = re.fullmatch(pattern, data)
if not match:
    sys.exit("Invalid release manifest")
print(b" ".join(match.groups()).decode("ascii"))') || die 'Release manifest rejected'
  read -r sha run web server <<< "$manifest"
}
if [[ $mode = deploy || $mode = bootstrap ]]; then
  [[ $# = 2 ]] || die 'Unexpected deployment arguments'
  read_manifest
  candidate_sha=$sha; candidate_web=$web; candidate_server=$server
fi
lock=$root/.deploy.lock
if [[ -e $lock || -L $lock ]]; then protected "$lock"; [[ -f $lock ]] || die 'Invalid lock file'; fi
exec 9>"$lock"
flock -n 9 || die 'Another deployment/rollback is active'
if [[ $mode = deploy && ${RESORA_DEPLOY_LOG:-} = 1 ]]; then
  log=$root/deploy.log
  if [[ -e $log || -L $log ]]; then
    protected "$log"
    [[ -f $log && $(stat -c %a -- "$log") = 600 ]] || die 'Invalid private deploy log'
  fi
  exec >"$log" 2>&1
fi
mkdir -p -- "$root/releases"
protected "$root/releases"
[[ -d $root/releases ]] || die 'Invalid releases directory'

current= previous=- watermark=0 pending=
if [[ -e $root/state || -L $root/state ]]; then
  protected "$root/state"
  [[ -f $root/state ]] && read -r current previous watermark extra < "$root/state" || die 'Invalid state'
  valid_id "$current" && { [[ $previous = - ]] || valid_id "$previous"; } && valid_run "$watermark" && [[ -z $extra && $current != "$previous" ]] || die 'Invalid release state'
fi
if [[ -e $root/pending || -L $root/pending ]]; then
  protected "$root/pending"
  [[ -f $root/pending ]] && read -r pending < "$root/pending" && valid_id "$pending" || die 'Invalid pending release'
fi

atomic_write() {
  local temp
  temp=$(mktemp "$root/.state.XXXXXX")
  printf '%s\n' "$2" > "$temp"
  sync -f -- "$temp"
  mv -T -- "$temp" "$root/$1"
  sync -f -- "$root"
}
clear_pending() {
  rm -- "$root/pending" && sync -f -- "$root"
}
read_release() {
  local service file
  valid_id "$1" || die 'Invalid release ID'
  release=$root/releases/$1
  for file in sha web.digest server.digest compose.yml images.yml; do
    protected "$release/$file"
    [[ -f $release/$file ]] || die 'Invalid release snapshot'
  done
  for service in web server; do private_file "$release/.private/production/$service.env"; done
  private_file "$release/.private/production/smoke.key"
  public_host=$default_public_host
  if [[ -e $release/public-host || -L $release/public-host ]]; then
    protected "$release/public-host"
    public_host=$(<"$release/public-host")
    valid_host "$public_host" || die 'Invalid release hostname'
  fi
  sha=$(<"$release/sha"); web=$(<"$release/web.digest"); server=$(<"$release/server.digest")
  valid_sha "$sha" && valid_digest "$web" && valid_digest "$server" && [[ $1 = *-"$sha"-* ]] || die 'Invalid release metadata'
}
repository() { printf 'ghcr.io/tel-u-dormitory/resora-%s' "$1"; }
image() { printf '%s@%s' "$(repository "$1")" "${!1}"; }
retainer() { printf 'resora-retain-%s-%s' "$1" "$2"; }
compose() {
  RESORA_PUBLIC_HOST=$public_host RESORA_IMAGE_TAG=$sha docker compose --env-file /dev/null --project-name resora-prod \
    --project-directory "$release" -f "$release/compose.yml" -f "$release/images.yml" "$@"
}
healthy() {
  local service status
  for service in web server; do
    status=$(docker inspect "resora-prod-$service-1" --format '{{.State.Health.Status}}') || return 1
    [[ $status = healthy ]] || return 1
  done
}
image_id() { docker image inspect "$(image "$1")" --format '{{.Id}}'; }
verify_images() {
  local service expected actual revision
  for service in web server; do
    expected=$(image_id "$service") || return 1
    revision=$(docker image inspect "$(image "$service")" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}') || return 1
    actual=$(docker inspect "resora-prod-$service-1" --format '{{.Image}}') || return 1
    [[ -n $expected && $actual = "$expected" && $revision = "$sha" ]] || return 1
  done
}
retain_images() {
  local service expected revision exclusion
  for service in web server; do
    expected=$(image_id "$service") || return 1
    revision=$(docker image inspect "$(image "$service")" --format '{{index .Config.Labels "org.opencontainers.image.revision"}}') || return 1
    [[ -n $expected && $revision = "$sha" ]] || return 1
    exclusion=$(docker image inspect "$(image "$service")" --format '{{index .Config.Labels "coolify.managed"}}') || return 1
    [[ $exclusion = true ]] || return 1
    docker create --pull never --network none --name "$(retainer "$1" "$service")" \
      --label coolify.managed=false --label dev.resora.release-retention=true "$(image "$service")" >/dev/null || return 1
  done
}
retained() {
  local service expected actual
  for service in web server; do
    expected=$(image_id "$service") || return 1
    actual=$(docker inspect "$(retainer "$1" "$service")" --format '{{.Image}}') || return 1
    [[ -n $expected && $actual = "$expected" ]] || return 1
  done
}
smoke() {
  # TLS is verified through public DNS. The authenticated random challenge proves host and freshness.
  local nonce proof response expected
  local timestamp random
  timestamp=$(date +%s) || return 1
  random=$(openssl rand -hex 32) || return 1
  nonce=$timestamp.$random
  proof=$(sign_probe "check:$nonce") || return 1
  expected=$(sign_probe "ready:$nonce:$sha:$web:$server") || return 1
  response=$(printf 'X-Resora-Release-Proof: %s\n' "$proof" |
    curl -q --silent --show-error --fail --proto '=https' --connect-timeout 5 --max-time 10 --max-filesize 128 \
      --header @- --header 'Cache-Control: no-cache, no-store' --write-out ':%{http_code}' \
      "https://$public_host/api/deployment-ready?nonce=$nonce") || return 1
  [[ $response = "$expected:200" ]]
}
wait_for_origin() {
  local attempt
  # Docker health can be ready before Traefik discovery and DNS-01 issuance.
  for attempt in {1..8}; do
    smoke && return 0
    if [[ $attempt != 8 ]]; then sleep 5; fi
  done
  return 1
}
sign_probe() {
  python3 -I -c 'import hashlib, hmac, pathlib, sys
key = bytes.fromhex(pathlib.Path(sys.argv[1]).read_text().strip())
if len(key) != 32:
    sys.exit("Invalid readiness key")
print(hmac.new(key, sys.argv[2].encode("ascii"), hashlib.sha256).hexdigest())' \
    "$release/.private/production/smoke.key" "$1"
}
apply() {
  read_release "$1"
  retained "$1" || return 1
  compose up -d --no-build --pull never --wait --wait-timeout 180 || return 1
  healthy && verify_images && wait_for_origin
}
recover() {
  local fallback old_watermark old_previous
  # Re-read state: the pending marker may outlive a successful atomic commit.
  if [[ -f $root/state ]]; then
    read -r fallback old_previous old_watermark < "$root/state" && valid_id "$fallback" && apply "$fallback" || return 1
    echo 'Recorded healthy release restored'
  else
    read_release "$pending"
    compose down --remove-orphans || return 1
    no_stack || return 1
    echo 'Incomplete first installation removed'
  fi
  clear_pending
}
no_stack() {
  local containers
  containers=$(docker ps -aq --filter label=com.docker.compose.project=resora-prod) || return 1
  [[ -z $containers ]]
}
check_space() {
  local docker_root docker_free release_free docker_min=8388608 release_min=1048576
  docker_root=$(docker info --format '{{.DockerRootDir}}') || die 'Cannot inspect Docker data root'
  [[ $docker_root = /* && -d $docker_root ]] || die 'Invalid Docker data root'
  docker_free=$(df -Pk -- "$docker_root" | awk 'END {print $4}')
  release_free=$(df -Pk -- "$root" | awk 'END {print $4}')
  [[ $docker_free =~ ^[0-9]+$ && $release_free =~ ^[0-9]+$ ]] || die 'Cannot determine available disk space'
  if [[ $(stat -c %d -- "$docker_root") = "$(stat -c %d -- "$root")" ]]; then ((docker_min += release_min)); fi
  ((docker_free >= docker_min)) || die 'Insufficient Docker data-root space for pull and extraction'
  ((release_free >= release_min)) || die 'Insufficient deployment-root space for snapshots and logs'
}
prepare_release() {
  public_host=$default_public_host
  if [[ -e $root/public-host || -L $root/public-host ]]; then
    protected "$root/public-host"
    public_host=$(<"$root/public-host")
    valid_host "$public_host" || die 'Invalid host-owned public hostname'
  fi
  local service key template=$root/docker-compose.prod.yml runtime=$root/.private/production
  protected "$template"
  [[ -f $template ]] || die 'Missing host Compose template'
  for service in web server; do private_file "$runtime/$service.env"; done
  private_file "$runtime/smoke.key"
  key=$(<"$runtime/smoke.key")
  [[ $key =~ ^[a-f0-9]{64}$ ]] || die 'Expected a 32-byte hex readiness key'
  if grep -Eq '^[[:space:]]*(export[[:space:]]+)?RESORA_RELEASE_PROBE_KEY[[:space:]=]' "$runtime/web.env"; then die 'Use smoke.key for the readiness key'; fi
  local bridge
  bridge=$(docker network inspect coolify --format '{{.Name}} {{.Driver}} {{.Scope}}') || die 'Required coolify network unavailable'
  [[ $bridge = 'coolify bridge local' ]] || die 'Invalid coolify network'
  check_space
  release=$(mktemp -d "$root/releases/$run-$sha-XXXXXX")
  target=${release##*/}
  mkdir -p -- "$release/.private/production"
  cp -- "$template" "$release/compose.yml"
  for service in web server; do install -m 600 -- "$runtime/$service.env" "$release/.private/production/$service.env"; done
  install -m 600 -- "$runtime/smoke.key" "$release/.private/production/smoke.key"
  printf '\nRESORA_RELEASE_PROBE_KEY=%s\n' "$key" >> "$release/.private/production/web.env"
  printf '%s\n' "$public_host" > "$release/public-host"
  printf '%s\n' "$sha" > "$release/sha"
  printf '%s\n' "$web" > "$release/web.digest"
  printf '%s\n' "$server" > "$release/server.digest"
  cat > "$release/images.yml" <<EOF
services:
  web:
    image: $(image web)
    environment:
      RESORA_RELEASE_SHA: "$sha"
      RESORA_RELEASE_WEB_DIGEST: "$web"
      RESORA_RELEASE_SERVER_DIGEST: "$server"
  server:
    image: $(image server)
EOF
  compose config --quiet || die 'Invalid candidate configuration'
  # Both digest-pinned pulls and retention references precede container changes.
  for service in web server; do docker pull "$(image "$service")" || die 'Candidate image pull failed'; done
  retain_images "$target" || die 'Candidate pair has incorrect revision or could not be retained'
}

case $mode in
  status)
    [[ $# = 2 ]] || die 'Unexpected status arguments'
    printf 'current=%s previous=%s latest_run=%s pending=%s\n' "${current:-none}" "$previous" "$watermark" "${pending:-none}"
    exit 0 ;;
  cleanup)
    [[ $# = 3 ]] && valid_id "$3" || die 'Explicit obsolete release ID required'
    [[ $3 != "$current" && $3 != "$previous" && $3 != "$pending" ]] || die 'Release protected by current, previous or pending state'
    read_release "$3"
    for service in web server; do
      name=$(retainer "$3" "$service")
      container=$(docker ps -aq --filter "name=^/$name$") || die 'Cannot inspect retention reference'
      if [[ -n $container ]]; then docker rm "$name" >/dev/null || die 'Cannot remove obsolete retention reference'; fi
    done
    # Leave digest deletion to Docker's reference checks after protected IDs are excluded.
    refs=()
    for keep in "$current" "$previous" "$pending"; do
      [[ -n $keep && $keep != - ]] || continue
      read_release "$keep"
      for service in web server; do
        id=$(image_id "$service") && [[ -n $id ]] || die 'Cannot verify protected image'
        refs+=("$id")
      done
    done
    read_release "$3"
    for service in web server; do
      if id=$(image_id "$service" 2>/dev/null) && [[ -n $id ]]; then
        for ref in "${refs[@]}"; do [[ $id != "$ref" ]] || continue 2; done
        docker image rm "$(image "$service")" || echo "Image still referenced: $service" >&2
      fi
    done
    rm -rf -- "$release"
    sync -f -- "$root"
    exit 0 ;;
  bootstrap|deploy|rollback|recover) [[ $# = 2 ]] || die 'Unexpected deployment arguments' ;;
  *) die 'Expected bootstrap, deploy, recover, rollback, cleanup or status' ;;
esac

if [[ $mode = deploy || $mode = bootstrap ]]; then
  if [[ $mode = bootstrap ]]; then
    [[ -z $current && $run = 0 ]] || die 'Bootstrap requires no baseline and workflow run 0'
  else
    [[ -n $current ]] || die 'Bootstrap a verified baseline before enabling CD'
    ((10#$run > 10#$watermark)) || die 'Stale/already deployed workflow run'
  fi
fi
if [[ -n $pending ]]; then
  recover || die 'Recovery failed; pending marker retained'
  pending=
fi
[[ $mode != recover ]] || exit 0

case $mode in
  rollback)
    [[ -n $current && $previous != - ]] || die 'No previous release available'
    read_release "$current"
    retained "$current" || die 'Current recovery images not retained'
    target=$previous
    read_release "$target"
    retained "$target" || die 'Previous images not retained' ;;
  bootstrap|deploy)
    if [[ $mode = bootstrap ]]; then
      no_stack || die 'Existing or unmanaged production stack; separate review required'
    else
      read_release "$current"
      retained "$current" && verify_images && healthy || die 'Current release drift/unhealthy or rollback images missing'
    fi
    sha=$candidate_sha; web=$candidate_web; server=$candidate_server
    prepare_release ;;
esac

pending=$target
atomic_write pending "$pending"
recover_on_exit() {
  local result=$?
  trap - EXIT INT TERM
  if [[ -f $root/pending ]]; then
    recover || echo 'ROLLBACK FAILED: operator action required; pending marker retained' >&2
    exit 1
  fi
  exit "$result"
}
trap recover_on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
apply "$target" || die 'Rollout, readiness or origin identity check failed'
if [[ $mode = deploy ]]; then watermark=$run; fi
atomic_write state "$target ${current:--} $watermark"
clear_pending
echo "Healthy release committed: $target"
