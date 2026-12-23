#!/usr/bin/env bash
set -euo pipefail

# Usage: DATABASE_URL="mongodb+srv://..." ./scripts/backup-db.sh [output_dir]
# Needs the MongoDB Database Tools (mongodump).
: "${DATABASE_URL:?Set DATABASE_URL to the database to back up}"
OUT_DIR="${1:-./backups}"
mkdir -p "$OUT_DIR"
BACKUP_FILE="$OUT_DIR/erp_mvp_$(date +%Y%m%d_%H%M%S).archive.gz"

# A config file keeps the password out of the process list.
CONFIG="$(mktemp)"
trap 'rm -f "$CONFIG"' EXIT
printf 'uri: "%s"\n' "$DATABASE_URL" > "$CONFIG"

mongodump --config="$CONFIG" --gzip --archive="$BACKUP_FILE"
echo "Backup written to: $BACKUP_FILE"
