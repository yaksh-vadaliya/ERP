#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/backup-db.sh [output_dir]
OUT_DIR="${1:-./backups}"
mkdir -p "$OUT_DIR"

PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@16/bin}"
PG_DUMP="$PG_BIN/pg_dump"
if ! command -v "$PG_DUMP" >/dev/null 2>&1; then
  PG_DUMP="pg_dump"
fi

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
BACKUP_FILE="$OUT_DIR/erp_mvp_${TIMESTAMP}.dump"

if [ -n "${DATABASE_URL:-}" ]; then
  "$PG_DUMP" --format=custom --no-owner --no-acl --dbname="${DATABASE_URL%%\?*}" --file="$BACKUP_FILE"
else
  PGHOST="${PGHOST:-localhost}"
  PGPORT="${PGPORT:-5433}"
  PGUSER="${PGUSER:-erp}"
  PGDATABASE="${PGDATABASE:-erp_mvp}"
  export PGPASSWORD="${PGPASSWORD:-erp_dev_password}"
  "$PG_DUMP" -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" --format=custom --no-owner --no-acl --file="$BACKUP_FILE"
fi

echo "Backup written to: $BACKUP_FILE"
