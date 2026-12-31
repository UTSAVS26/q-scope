# shellcheck shell=bash
# Shared by backup.sh and restore.sh. Source it; do not run it.
#
# Finds the production compose file and settings file, in a repository checkout or in the
# self-hosting bundle (where compose.yaml and .env sit next to scripts/). Override with:
#   QSCOPE_ENV_FILE        the settings file (default .env.production, or .env in a bundle)
#   QSCOPE_COMPOSE_FILES   space-separated compose files (for example to add the build override)
#   QSCOPE_PROJECT_NAME    a different compose project name (used by the smoke test)

root_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root_directory" || exit 1

if [ -z "${QSCOPE_COMPOSE_FILES:-}" ]; then
  if [ -f infrastructure/compose.production.yaml ]; then
    QSCOPE_COMPOSE_FILES="infrastructure/compose.production.yaml"
  else
    QSCOPE_COMPOSE_FILES="compose.yaml"
  fi
fi
if [ -z "${QSCOPE_ENV_FILE:-}" ]; then
  if [ -f .env.production ]; then QSCOPE_ENV_FILE=".env.production"; else QSCOPE_ENV_FILE=".env"; fi
fi
if [ ! -f "$QSCOPE_ENV_FILE" ]; then
  echo "Settings file $QSCOPE_ENV_FILE not found. See docs/self_hosting.md." >&2
  exit 1
fi

compose_arguments=()
for compose_file in $QSCOPE_COMPOSE_FILES; do
  compose_arguments+=(-f "$compose_file")
done
if [ -n "${QSCOPE_PROJECT_NAME:-}" ]; then
  compose_arguments+=(-p "$QSCOPE_PROJECT_NAME")
fi
compose() {
  docker compose "${compose_arguments[@]}" --env-file "$QSCOPE_ENV_FILE" "$@"
}

# Database name and user come from the settings file (same defaults as the compose file).
database_user="$(grep -E '^QSCOPE_DATABASE_USER=' "$QSCOPE_ENV_FILE" | tail -n1 | cut -d= -f2- || true)"
database_name="$(grep -E '^QSCOPE_DATABASE_NAME=' "$QSCOPE_ENV_FILE" | tail -n1 | cut -d= -f2- || true)"
database_user="${database_user:-qscope}"
database_name="${database_name:-qscope}"

# Git Bash on Windows rewrites absolute paths such as /srv/storage in arguments; stop that for the container paths.
export MSYS2_ARG_CONV_EXCL="/srv"
