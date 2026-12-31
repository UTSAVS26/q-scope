#!/usr/bin/env bash
# Restores a backup made by scripts/backup.sh into the running production stack.
#
#   scripts/restore.sh <backup directory> [--force]
#
# Refuses to touch a database that already holds data unless --force is given; with --force the
# existing data is replaced. The API and worker are stopped during the restore and started again.
set -euo pipefail
# shellcheck source=scripts/selfhost_common.sh
source "$(dirname "${BASH_SOURCE[0]}")/selfhost_common.sh"

if [ "$#" -lt 1 ] || [ "$#" -gt 2 ]; then
  echo "Usage: scripts/restore.sh <backup directory> [--force]" >&2
  exit 2
fi
backup_directory="$1"
force="no"
if [ "${2:-}" = "--force" ]; then
  force="yes"
elif [ -n "${2:-}" ]; then
  echo "Unknown option: $2" >&2
  exit 2
fi
if [ ! -f "$backup_directory/database.dump" ] || [ ! -f "$backup_directory/uploads.tar.gz" ]; then
  echo "$backup_directory does not contain database.dump and uploads.tar.gz." >&2
  exit 1
fi
# Make the paths absolute: the commands below read them after changing nothing, but be explicit.
backup_directory="$(cd "$backup_directory" && pwd)"

compose up -d database
table_count="$(compose exec -T database psql -U "$database_user" -d "$database_name" -tA \
  -c "select count(*) from information_schema.tables where table_schema = 'public'")"
if [ "$table_count" -gt 0 ] && [ "$force" != "yes" ]; then
  echo "The database already holds data ($table_count tables). Nothing was changed." >&2
  echo "To replace it with this backup, run again with --force." >&2
  exit 1
fi

echo "Stopping the API and worker..."
compose stop web worker backend

echo "Restoring the database..."
compose exec -T database psql -U "$database_user" -d "$database_name" -v ON_ERROR_STOP=1 \
  -c "drop schema public cascade; create schema public;"
compose exec -T database pg_restore -U "$database_user" -d "$database_name" \
  --no-owner --exit-on-error <"$backup_directory/database.dump"

echo "Restoring the uploaded files..."
compose run --rm --no-deps -T backend sh -c "rm -rf /srv/storage/* /srv/storage/.[!.]* 2>/dev/null; tar -C /srv/storage -xzf -" \
  <"$backup_directory/uploads.tar.gz"

echo "Starting everything again..."
compose up -d
echo "Restore finished."
