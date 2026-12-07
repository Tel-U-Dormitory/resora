#!/usr/bin/env bash
# GitHub runner only. Never log key material or interpolate unvalidated SSH input.
set -euo pipefail
[[ ${VPS_HOST:-} =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]]
[[ ${VPS_PORT:-} =~ ^[0-9]{1,5}$ ]] && ((10#$VPS_PORT > 0 && 10#$VPS_PORT < 65536))
[[ ${GITHUB_SHA:-} =~ ^[0-9a-f]{40}$ && ${GITHUB_RUN_NUMBER:-} =~ ^[1-9][0-9]{0,9}$ ]]
[[ ${WEB_DIGEST:-} =~ ^sha256:[0-9a-f]{64}$ && ${SERVER_DIGEST:-} =~ ^sha256:[0-9a-f]{64}$ ]]
[[ -n ${VPS_SSH_KEY:-} && -n ${VPS_KNOWN_HOSTS:-} ]]
umask 077
key_dir=$(mktemp -d)
trap 'rm -rf -- "$key_dir"' EXIT
printf '%s\n' "$VPS_SSH_KEY" > "$key_dir/key"
printf '%s\n' "$VPS_KNOWN_HOSTS" > "$key_dir/known_hosts"
unset VPS_SSH_KEY VPS_KNOWN_HOSTS
ssh_options=(-F /dev/null -i "$key_dir/key" -p "$VPS_PORT" -o BatchMode=yes -o IdentitiesOnly=yes
  -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$key_dir/known_hosts" -o GlobalKnownHostsFile=/dev/null
  -o RequestTTY=no -o ClearAllForwardings=yes -o ForwardAgent=no
  -o ConnectTimeout=15 -o ServerAliveInterval=15 -o ServerAliveCountMax=3)
printf 'resora-release-v1 %s %s %s %s\n' "$GITHUB_SHA" "$GITHUB_RUN_NUMBER" "$WEB_DIGEST" "$SERVER_DIGEST" |
  ssh "${ssh_options[@]}" "resora-deploy@$VPS_HOST" resora-release-v1
