#!/usr/bin/env bash
# Backs up the database and the uploaded files of a running production stack.
#
#   scripts/backup.sh [directory]        default directory: ./backups
#
# Writes <directory>/<UTC time>/database.dump (pg_dump custom format) and uploads.tar.gz.
# If QSCOPE_BACKUP_S3_URI is set (in the environment or the settings file), the backup is also
# copied there with the AWS command-line tool.
set -euo pipefail
# shellcheck source=scripts/selfhost_common.sh
source "$(dirname "${BASH_SOURCE[0]}")/selfhost_common.sh"

target_root="${1:-backups}"
backup_directory="$target_root/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup_directory"

echo "Backing up the database..."
compose exec -T database pg_dump -U "$database_user" -d "$database_name" --format=custom \
  >"$backup_directory/database.dump"

echo "Backing up the uploaded files..."
compose exec -T backend tar -C /srv/storage -czf - . >"$backup_directory/uploads.tar.gz"

if [ ! -s "$backup_directory/database.dump" ] || [ ! -s "$backup_directory/uploads.tar.gz" ]; then
  echo "The backup came out empty; something is wrong. Is the stack running?" >&2
  exit 1
fi

s3_uri="${QSCOPE_BACKUP_S3_URI:-$(grep -E '^QSCOPE_BACKUP_S3_URI=' "$QSCOPE_ENV_FILE" | tail -n1 | cut -d= -f2- || true)}"
if [ -n "$s3_uri" ]; then
  echo "Copying the backup to $s3_uri ..."
  aws s3 cp --recursive "$backup_directory" "$s3_uri/$(basename "$backup_directory")"
fi

echo "Backup written to $backup_directory"
