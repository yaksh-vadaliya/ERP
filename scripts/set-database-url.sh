#!/usr/bin/env bash
set -euo pipefail

# Switches apps/api/.env to a new MongoDB database. The old line is kept, commented out.
# Usage: ./scripts/set-database-url.sh [--clipboard] [env_file]
#   --clipboard  read the copied string from the macOS clipboard, waiting for it if needed
#   --password   keep the saved MongoDB address and change only its password
CLIPBOARD=""
if [ "${1:-}" = "--clipboard" ]; then CLIPBOARD=1; shift; fi
ENV_FILE="${1:-$(dirname "$0")/../apps/api/.env}"
DB_NAME="${DB_NAME:-erp_mvp}"

if [ "${1:-}" = "--password" ]; then
  ENV_FILE="${2:-$(dirname "$0")/../apps/api/.env}"
  grep -qE '^DATABASE_URL="?mongodb' "$ENV_FILE" || { echo "Not changed: no MongoDB address is saved yet" >&2; exit 1; }
  read -rsp "Paste the new database password, then press Enter (it stays hidden): " PASSWORD
  echo
  PASSWORD="$PASSWORD" node - "$ENV_FILE" <<'NODE'
const fs = require('fs');
const file = process.argv[2];
const password = process.env.PASSWORD.trim();
if (!password || /\s|:\/\//.test(password)) {
  console.error('Not changed: paste only the password');
  process.exit(1);
}
const text = fs.readFileSync(file, 'utf8');
const next = text.replace(/^(DATABASE_URL="?mongodb(?:\+srv)?:\/\/[^:@/]+:)[^@]*@/m, (_, start) => `${start}${encodeURIComponent(password)}@`);
fs.writeFileSync(file, next);
console.log('Saved the new password');
NODE
  exit
fi

if [ -n "$CLIPBOARD" ]; then
  URL="$(pbpaste)"
  if [[ "$URL" != *mongodb*://* ]]; then
    echo "Waiting: now copy the mongodb+srv:// line. This continues by itself (up to 3 minutes)."
    for _ in $(seq "${WAIT_SECONDS:-180}"); do
      sleep 1
      URL="$(pbpaste)"
      if [[ "$URL" == *mongodb*://* ]]; then break; fi
    done
  fi
  # Take just the address if more text was copied with it.
  URL="$(printf '%s' "$URL" | grep -oE "mongodb(\+srv)?://[^[:space:]\"']+" | head -1 || true)"
else
  read -rsp "Paste the MongoDB connection string, then press Enter (it stays hidden): " URL
  echo
fi
# Forgive stray spaces, line breaks and quotes around the string.
URL="$(printf '%s' "$URL" | tr -d '\r\n"' | sed -E "s/^[[:space:]']+//; s/[[:space:]']+\$//")"

fail() { echo "Not changed: $1" >&2; exit 1; }
case "$URL" in
  mongodb://?* | mongodb+srv://?*) ;;
  *) fail "that isn't a connection string. In Atlas, use Connect > Drivers and copy the line starting with mongodb+srv://" ;;
esac
case "$URL" in *\"* | *' '*) fail "remove quotes and spaces from the string" ;; esac

# Atlas puts a placeholder where the password goes.
if [[ "$URL" == *"<db_password>"* || "$URL" == *"<password>"* ]]; then
  read -rsp "Type or paste the database password, then press Enter (it stays hidden): " PASSWORD
  echo
  [ -n "$PASSWORD" ] || fail "no password was entered"
  ENCODED="$(printf '%s' "$PASSWORD" | node -e 'process.stdout.write(encodeURIComponent(require("fs").readFileSync(0, "utf8").trim()))')"
  URL="${URL/<db_password>/$ENCODED}"
  URL="${URL/<password>/$ENCODED}"
fi
case "$URL" in *'<'* | *'>'*) fail "replace <db_password> with the real password first (no < or >)" ;; esac

# Atlas leaves the database name out, and Prisma needs one.
if [[ "$URL" =~ ^(mongodb(\+srv)?://[^/?]+)/?(\?.*)?$ ]]; then
  URL="${BASH_REMATCH[1]}/${DB_NAME}${BASH_REMATCH[3]:-}"
fi

TMP="$(mktemp)"
sed 's/^DATABASE_URL=/# DATABASE_URL=/' "$ENV_FILE" > "$TMP"
printf '\nDATABASE_URL="%s"\n' "$URL" >> "$TMP"
cat "$TMP" > "$ENV_FILE"
rm -f "$TMP"
echo "Saved to $ENV_FILE"
