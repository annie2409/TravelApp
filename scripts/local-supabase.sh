#!/usr/bin/env bash
set -euo pipefail

fail() { printf '%s\n' "$*" >&2; exit 1; }

[[ $# == 2 ]] || fail 'Usage: bash scripts/local-supabase.sh {start|status|test|stop} STACK_DIRECTORY'
action=$1
case $action in start|status|test|stop) ;; *) fail "Unknown action: $action" ;; esac
state=$2
repo=$(cd "$(dirname "$0")/.." && pwd -P)
cli=$(command -v supabase) || fail 'Install Supabase CLI 3.4.0 and put it on PATH.'
docker=$(command -v docker) || fail 'Install Docker and start its local daemon.'

if [[ $action == start ]]; then
  [[ $("$cli" --version) == 3.4.0 ]] || fail 'Use Supabase CLI 3.4.0, the version pinned in CI.'
  socket=${DOCKER_HOST:-$("$docker" context inspect --format '{{.Endpoints.docker.Host}}' "$("$docker" context show)")}
  [[ $socket == unix:///* && -S ${socket#unix://} ]] || fail 'Start Docker and select a local Unix socket, not a remote Docker host.'
  env -i PATH="$PATH" DOCKER_HOST="$socket" "$docker" version --format '{{.Server.Version}}' >/dev/null
  mkdir -m 700 -- "$state" || fail 'Pass a new stack directory under an existing temporary directory.'
  state=$(cd "$state" && pwd -P)
  id="wandersync-local-$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')"
  mkdir "$state/bin" "$state/home" "$state/supabase"
  printf '%s\n' "$socket" > "$state/docker-host"
  cp -R "$repo/supabase/migrations" "$state/supabase/"
  sed "s/^project_id = .*/project_id = \"$id\"/" "$repo/supabase/config.toml" > "$state/supabase/config.toml"
  cat >> "$state/supabase/config.toml" <<'EOF'

[auth]
site_url = "http://localhost:3000"
additional_redirect_urls = [
  "http://localhost:3000/login/verify",
  "wandersync://login/callback",
  "exp://127.0.0.1:8082/--/login/callback",
  "exp://localhost:8082/--/login/callback",
]
EOF
  # Docker Desktop can ignore a bridge's default bind address. Pin the CLI's
  # published ports explicitly so disposable keys and services stay on this host.
  cat > "$state/bin/docker" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
case ${1:-} in create|run) ;; *) exec "$LOCAL_DOCKER" "$@" ;; esac
args=()
while (($#)); do
  case $1 in
    -p|--publish)
      [[ ${2:-} =~ ^[0-9]+:[0-9]+(/(tcp|udp))?$ ]] || exit 1
      args+=("$1" "127.0.0.1:$2")
      shift 2
      ;;
    -P|--publish-all|--publish=*) exit 1 ;;
    *) args+=("$1"); shift ;;
  esac
done
exec "$LOCAL_DOCKER" "${args[@]}"
EOF
  chmod +x "$state/bin/docker"
  printf '%s\n' "$id" > "$state/project-id"
else
  [[ -f $state/project-id && -f $state/docker-host ]] || fail 'Pass a directory created by the start command.'
  state=$(cd "$state" && pwd -P)
  id=$(<"$state/project-id")
  socket=$(<"$state/docker-host")
  [[ $id =~ ^wandersync-local-[0-9a-f]{16}$ && $socket == unix:///* ]] || fail 'Invalid local stack metadata.'
fi

supabase_local() {
  env -i PATH="$state/bin:$PATH" HOME="$state/home" DOCKER_HOST="$socket" \
    LOCAL_DOCKER="$docker" SUPABASE_TELEMETRY_DISABLED=1 \
    "$cli" "$@" --workdir "$state"
}

client_settings() {
  supabase_local status -o env | grep -E '^(API_URL|MAILPIT_URL|PUBLISHABLE_KEY)='
}

case $action in
  start)
    printf 'Starting %s. To discard it, use stop with the same stack directory.\n' "$id"
    supabase_local start -x studio,postgres-meta,imgproxy,storage-api,edge-runtime,logflare,vector,supavisor >/dev/null
    client_settings
    ;;
  status)
    client_settings
    ;;
  test)
    psql=$(command -v psql) || fail 'Install the PostgreSQL psql client and put it on PATH.'
    supabase_local status >/dev/null
    for suite in "$repo"/supabase/tests/*.sql; do
      printf '\nRunning %s\n' "${suite##*/}"
      env -i PATH="$PATH" HOME="$state/home" PGCONNECT_TIMEOUT=5 PGPASSWORD=postgres \
        "$psql" -h 127.0.0.1 -p 54322 -U postgres -d postgres -X -w -v ON_ERROR_STOP=1 -f "$suite"
    done
    ;;
  stop)
    supabase_local stop --project-id "$id" --no-backup
    ;;
esac
