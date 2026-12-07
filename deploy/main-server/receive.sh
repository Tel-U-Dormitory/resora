#!/bin/sh
# Installed as /usr/local/libexec/resora/receive by the host administrator.
set -eu
[ "${SSH_ORIGINAL_COMMAND:-}" = resora-release-v1 ] || {
  printf '%s\n' 'Only the RESORA release-manifest command is permitted' >&2
  exit 1
}
exec /usr/bin/sudo -n -u root -- /usr/local/libexec/resora/deploy
