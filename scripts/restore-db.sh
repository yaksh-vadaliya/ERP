#!/usr/bin/env bash
set -euo pipefail

# Usage: DATABASE_URL="mongodb+srv://..." ./scripts/restore-db.sh <backup.archive.gz>
# Replaces the collections in that database with the ones in the backup.
# Needs the MongoDB Database Tools (mongorestore).
: "${DATABASE_URL:?Set DATABASE_URL to the database to restore into}"
if [ $# -lt 1 ] || [ ! -f "$1" ]; then
  echo "Usage: $0 <backup.archive.gz>" >&2
  exit 1
fi

CONFIG="$(mktemp)"
trap 'rm -f "$CONFIG"' EXIT
printf 'uri: "%s"\n' "$DATABASE_URL" > "$CONFIG"

mongorestore --config="$CONFIG" --drop --gzip --archive="$1"
echo "Restore completed from: $1"
