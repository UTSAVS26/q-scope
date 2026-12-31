#!/usr/bin/env bash
# Runs the browser test against the running stack (make up). Creates a throwaway researcher in the
# stack's database for the run; the password is random and never printed or stored.
set -euo pipefail
cd "$(dirname "$0")/.."

compose=(docker compose -f infrastructure/compose.yaml --env-file .env)
E2E_EMAIL="e2e-$(date +%s)@example.test"
export E2E_EMAIL
E2E_PASSWORD="$(head -c 24 /dev/urandom | base64 | tr -d '=+/')A1!"
export E2E_PASSWORD

"${compose[@]}" exec -T -e E2E_PASSWORD backend \
  python -m app.cli.create_user --email "$E2E_EMAIL" --role researcher --password-from-env E2E_PASSWORD

cd frontend
npx playwright install chromium
npx playwright test "$@"
