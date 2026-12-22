#!/usr/bin/env bash
set -euo pipefail

# Usage: ./scripts/restore-db.sh <path/to/backup.dump>
if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup_file.dump>" >&2
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "$BACKUP_FILE" ]; then
  echo "Backup file not found: $BACKUP_FILE" >&2
  exit 1
fi

PG_BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@16/bin}"
PG_RESTORE="$PG_BIN/pg_restore"
if ! command -v "$PG_RESTORE" >/dev/null 2>&1; then
  PG_RESTORE="pg_restore"
fi

if [ -n "${DATABASE_URL:-}" ]; then
  "$PG_RESTORE" --clean --if-exists --no-owner --no-acl --dbname="${DATABASE_URL%%\?*}" "$BACKUP_FILE"
else
  PGHOST="${PGHOST:-localhost}"
  PGPORT="${PGPORT:-5433}"
  PGUSER="${PGUSER:-erp}"
  PGDATABASE="${PGDATABASE:-erp_mvp}"
  export PGPASSWORD="${PGPASSWORD:-erp_dev_password}"
  "$PG_RESTORE" -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" --clean --if-exists --no-owner --no-acl "$BACKUP_FILE"
fi

echo "Restore completed from: $BACKUP_FILE"
