#!/usr/bin/env bash
# Proves the production stack works end to end, from a clean start: build, start, sign in, import
# the fixture file, back up, wipe everything, restore, and check nothing was lost.
# Uses its own compose project and ports (8080/8443), so it does not disturb a development stack.
#
#   scripts/self_hosting_smoke.sh
set -euo pipefail

root_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root_directory" || exit 1

work_directory="$(mktemp -d)"
random_value() { head -c 36 /dev/urandom | base64 | tr -d '=+/\n'; }
admin_password="Smoke-$(random_value)-1"
export SMOKE_PASSWORD="$admin_password"

cat >"$work_directory/env" <<SETTINGS
QSCOPE_VERSION=smoke
QSCOPE_IMAGE_REGISTRY=local
POSTGRES_PASSWORD=$(random_value)
QSCOPE_JWT_SIGNING_KEY=$(random_value)$(random_value)
QSCOPE_DOMAIN=
QSCOPE_PUBLIC_URL=http://localhost:8080
QSCOPE_HTTP_PORT=8080
QSCOPE_HTTPS_PORT=8443
SETTINGS

export QSCOPE_ENV_FILE="$work_directory/env"
export QSCOPE_PROJECT_NAME="q-scope-smoke"
export QSCOPE_COMPOSE_FILES="infrastructure/compose.production.yaml infrastructure/compose.production.build.yaml"
# shellcheck source=scripts/selfhost_common.sh
source scripts/selfhost_common.sh

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "--- smoke test failed; service logs follow ---" >&2
    compose logs --tail 60 >&2 || true
  fi
  compose down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$work_directory"
  exit "$status"
}
trap cleanup EXIT

base_url="http://localhost:8080/api/v1"
step() { echo; echo "== $*"; }
fail() { echo "FAILED: $*" >&2; exit 1; }
json_field() { sed -n "s/.*\"$1\":\"\\([^\"]*\\)\".*/\\1/p" | head -n1; }
count_rows() {
  compose exec -T database psql -U "$database_user" -d "$database_name" -tA -c \
    "select (select count(*) from users) || ',' || (select count(*) from datasets) || ',' || (select count(*) from transactions) || ',' || (select count(*) from import_validation_errors) || ',' || (select count(*) from audit_logs)"
}
stored_files() { compose exec -T backend sh -c 'find /srv/storage -type f | wc -l' | tr -d '[:space:]'; }
sign_in() {
  curl -sf -X POST "$base_url/auth/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"smoke@example.test\",\"password\":\"$admin_password\"}" | json_field access_token
}

step "Build and start the production stack"
compose up -d --build --wait

step "The page and the API answer through the web service"
curl -sf http://localhost:8080/ | grep -q '<div id="root">' || fail "the web page did not load"
curl -sf "$base_url/health" >/dev/null || fail "the API did not answer through the web service"
curl -sf -o /dev/null -w '%{http_code}' http://localhost:8080/datasets/anything | grep -q 200 || fail "a deep link did not fall back to the app"
headers="$(curl -sI http://localhost:8080/)"
echo "$headers" | grep -qi '^content-security-policy:' || fail "the Content-Security-Policy header is missing"
echo "$headers" | grep -qi '^x-content-type-options: nosniff' || fail "X-Content-Type-Options is missing"

step "Only the web service is published"
for service in database backend worker; do
  container="$(compose ps -q "$service")"
  published="$(docker inspect -f '{{range $port, $bindings := .NetworkSettings.Ports}}{{range $bindings}}{{.HostPort}} {{end}}{{end}}' "$container")"
  if [ -n "${published// /}" ]; then
    fail "$service publishes a port: $published"
  fi
done

step "Create an admin, sign in and import the fixture file"
compose exec -T -e SMOKE_PASSWORD backend python -m app.cli.create_user \
  --email smoke@example.test --role admin --password-from-env SMOKE_PASSWORD
token="$(sign_in)"
[ -n "$token" ] || fail "sign-in returned no token"
auth="Authorization: Bearer $token"
dataset_id="$(curl -sf -X POST "$base_url/datasets" -H "$auth" -H 'Content-Type: application/json' \
  -d '{"name":"smoke"}' | json_field dataset_id)"
[ -n "$dataset_id" ] || fail "no dataset was created"
curl -sf -X POST "$base_url/datasets/$dataset_id/upload" -H "$auth" \
  -F "file=@backend/tests/fixtures/transactions_with_errors.csv;type=text/csv" >/dev/null
curl -sf -X POST "$base_url/datasets/$dataset_id/process" -H "$auth" >/dev/null

status=""
for _ in $(seq 1 60); do
  jobs="$(curl -sf "$base_url/datasets/$dataset_id/jobs" -H "$auth")"
  status="$(echo "$jobs" | json_field status)"
  [ "$status" = "succeeded" ] || [ "$status" = "failed" ] && break
  sleep 2
done
[ "$status" = "succeeded" ] || fail "the import ended as '$status'"
echo "$jobs" | grep -q '"accepted_transaction_count":3' || fail "expected 3 accepted rows"
echo "$jobs" | grep -q '"rejected_row_count":11' || fail "expected 11 rejected rows"

before_rows="$(count_rows)"
before_files="$(stored_files)"
echo "rows before: $before_rows, stored files: $before_files"
[ "$before_files" -ge 1 ] || fail "the uploaded file was not stored"

step "Back up, then wipe everything"
scripts/backup.sh "$work_directory/backups"
backup_directory="$(find "$work_directory/backups" -mindepth 1 -maxdepth 1 -type d | head -n1)"
[ -s "$backup_directory/database.dump" ] || fail "no database dump"
compose down -v --remove-orphans
compose up -d --wait database

step "Restore into the empty stack"
scripts/restore.sh "$backup_directory"
compose up -d --wait

after_rows="$(count_rows)"
after_files="$(stored_files)"
echo "rows after: $after_rows, stored files: $after_files"
[ "$before_rows" = "$after_rows" ] || fail "row counts differ after the restore"
[ "$before_files" = "$after_files" ] || fail "stored files differ after the restore"
[ -n "$(sign_in)" ] || fail "the restored admin cannot sign in"
after_rows="$(count_rows)"  # signing in writes an audit entry, so take the baseline after it

step "A restore refuses to overwrite existing data without --force"
if bash scripts/restore.sh "$backup_directory" >/dev/null 2>&1; then
  fail "restore overwrote a non-empty database without --force"
fi
[ "$(count_rows)" = "$after_rows" ] || fail "the refused restore changed the data"

echo
echo "Self-hosting smoke test passed."
