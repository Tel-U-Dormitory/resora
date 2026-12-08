#!/bin/sh
# Root-owned entrypoint. The SSH identity can run it only with zero arguments.
set -eu
[ "$(/usr/bin/id -u)" = 0 ] || exit 1
umask 077
root=/var/lib/resora
[ "$root" = "$(/usr/bin/realpath -e -- "$root")" ] &&
  [ "$(/usr/bin/stat -c '%u:%a' -- "$root")" = 0:700 ] || exit 1
if [ "$#" = 0 ]; then
  # SSH disconnects must neither kill rollout nor break its output pipe.
  trap '' HUP
  if /usr/bin/env -i PATH=/usr/sbin:/usr/bin:/sbin:/bin HOME=/root \
    DOCKER_CONFIG="$root/.docker" RESORA_DEPLOY_LOG=1 \
    /bin/bash /usr/local/libexec/resora/engine deploy "$root" >/dev/null 2>&1; then
    printf '%s\n' 'Healthy RESORA release committed'
  else
    printf '%s\n' 'RESORA deployment failed; operator can inspect the private host log' >&2
    exit 1
  fi
else
  mode=$1
  shift
  case $mode in bootstrap|status|recover|rollback|cleanup) ;; *) exit 1 ;; esac
  exec /usr/bin/env -i PATH=/usr/sbin:/usr/bin:/sbin:/bin HOME=/root \
    DOCKER_CONFIG="$root/.docker" /bin/bash /usr/local/libexec/resora/engine "$mode" "$root" "$@"
fi
