#!/usr/bin/env bash
# Unlocks a backup downloaded from GitHub (Actions > Daily backup > a run > Artifacts):
#   scripts/open-backup.sh ~/Downloads/khatavo_....jsonl.gz.enc
# The result goes in backups/, ready for db:restore. The password comes from apps/api/.env, or
# you are asked for it.
set -euo pipefail
[ -f "${1:-}" ] || { echo "Give the path of a .enc file"; exit 1; }
FILE="$1"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_PASSWORD="${BACKUP_PASSWORD:-$(sed -n 's/^BACKUP_PASSWORD=//p' "$ROOT/apps/api/.env" 2>/dev/null | tail -1)}"
[ -n "$BACKUP_PASSWORD" ] || { read -rsp "Backup password: " BACKUP_PASSWORD; echo; }
export BACKUP_PASSWORD
umask 077
mkdir -p "$ROOT/backups"
OUT="$ROOT/backups/$(basename "$FILE" .enc)"
if openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSWORD -in "$FILE" -out "$OUT.partial" 2>/dev/null && gzip -t "$OUT.partial" 2>/dev/null; then
  mv "$OUT.partial" "$OUT"
  echo "Unlocked: $OUT"
else
  rm -f "$OUT.partial"
  echo "That password does not open this file, or the file is damaged."
  exit 1
fi
