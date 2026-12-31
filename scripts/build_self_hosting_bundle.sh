#!/usr/bin/env bash
# Builds the self-hosting bundle attached to a release: everything needed to run Q-Scope from the
# published images, with no source checkout.
#
#   scripts/build_self_hosting_bundle.sh <tag> <output directory>
#
# Writes <output directory>/q-scope-self-hosting-<tag>.tar.gz containing compose.yaml,
# .env.example (pointing at <tag>), the backup and restore scripts and the self-hosting guide.
set -euo pipefail

if [ "$#" -ne 2 ]; then
  echo "Usage: scripts/build_self_hosting_bundle.sh <tag> <output directory>" >&2
  exit 2
fi
tag="$1"
output_directory="$2"
root_directory="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT
bundle_name="q-scope-self-hosting-$tag"
bundle="$staging/$bundle_name"
mkdir -p "$bundle/scripts"

cp "$root_directory/infrastructure/compose.production.yaml" "$bundle/compose.yaml"
sed "s|^QSCOPE_VERSION=.*|QSCOPE_VERSION=$tag|" "$root_directory/.env.production.example" >"$bundle/.env.example"
cp "$root_directory/scripts/selfhost_common.sh" "$root_directory/scripts/backup.sh" \
  "$root_directory/scripts/restore.sh" "$bundle/scripts/"
cp "$root_directory/docs/self_hosting.md" "$bundle/README.md"
cp "$root_directory/LICENSE" "$root_directory/NOTICE" "$bundle/"
chmod +x "$bundle/scripts/backup.sh" "$bundle/scripts/restore.sh"

mkdir -p "$output_directory"
tar -C "$staging" -czf "$output_directory/$bundle_name.tar.gz" "$bundle_name"
echo "Wrote $output_directory/$bundle_name.tar.gz"
