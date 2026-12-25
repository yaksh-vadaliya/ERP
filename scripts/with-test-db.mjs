// Runs a command against the test database, never the real one:
//   node scripts/with-test-db.mjs npm test
// It takes the address in apps/api/.env and changes only the database name. TEST_DB_NAME
// picks another name, which must contain "test". If anything is unclear, it stops.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const file = new URL('../apps/api/.env', import.meta.url);
const address = readFileSync(file, 'utf8').match(/^DATABASE_URL="?([^"\n]+)"?\s*$/m)?.[1];
const name = process.env.TEST_DB_NAME || 'erp_test';
const [command, ...args] = process.argv.slice(2);

if (!address || !/^\w*test\w*$/.test(name) || !command) {
  console.error('Not run: it needs a command, DATABASE_URL in apps/api/.env, and a database name that contains "test".');
  process.exit(1);
}
const url = new URL(address);
url.pathname = `/${name}`;
const { status } = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url.href, TEST_DATABASE_URL: url.href } });
process.exit(status ?? 1);
