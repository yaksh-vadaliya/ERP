#!/usr/bin/env bash
set -euo pipefail

# Switches apps/api/.env to a new database. The old line is kept, commented out.
# Usage: ./scripts/set-database-url.sh [env_file]
ENV_FILE="${1:-$(dirname "$0")/../apps/api/.env}"

read -rsp "Paste the database connection string, then press Enter (it stays hidden): " URL
echo

case "$URL" in
  postgres://?*@?* | postgresql://?*@?*) ;;
  *)
    echo "Not changed: the string must start with postgres:// or postgresql://" >&2
    exit 1
    ;;
esac
case "$URL" in
  *\"* | *' '*)
    echo "Not changed: remove quotes and spaces from the string" >&2
    exit 1
    ;;
esac

TMP="$(mktemp)"
sed 's/^DATABASE_URL=/# DATABASE_URL=/' "$ENV_FILE" > "$TMP"
printf '\nDATABASE_URL="%s"\n' "$URL" >> "$TMP"
cat "$TMP" > "$ENV_FILE"
rm -f "$TMP"
echo "Saved to $ENV_FILE"
