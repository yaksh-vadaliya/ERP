#!/usr/bin/env bash
# Turns on the daily backup in .github/workflows/backup.yml. Run it once, on your own computer.
# It gives GitHub the database address from apps/api/.env and a password that locks the backups.
set -euo pipefail
cd "$(dirname "$0")/.."
ENV_FILE=apps/api/.env
read_env() { sed -nE "s/^$1=\"?([^\"]*)\"?[[:space:]]*$/\1/p" "$ENV_FILE" | tail -1; }

command -v gh >/dev/null || { echo "Install the GitHub command line first: https://cli.github.com"; exit 1; }
URL="$(read_env DATABASE_URL)"
[ -n "$URL" ] || { echo "DATABASE_URL is missing from $ENV_FILE"; exit 1; }

PASSWORD="$(read_env BACKUP_PASSWORD)"
if [ -z "$PASSWORD" ]; then
  PASSWORD="$(openssl rand -hex 24)"
  printf '\n# Opens the daily backups. Keep a copy in your password manager.\nBACKUP_PASSWORD=%s\n' "$PASSWORD" >> "$ENV_FILE"
fi

printf '%s' "$URL" | gh secret set BACKUP_DATABASE_URL
printf '%s' "$PASSWORD" | gh secret set BACKUP_PASSWORD
gh workflow run backup.yml --ref main
echo
echo "Daily backups are on, and the first one is starting now."
echo "IMPORTANT: copy BACKUP_PASSWORD from $ENV_FILE into your password manager. Without it no backup can be opened."
