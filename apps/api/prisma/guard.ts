import 'dotenv/config';

/**
 * Stops scripts that change a database unless it is clearly a test or local one, or its name
 * was given on purpose. apps/api/.env usually points at the real database, so running a
 * script without thinking must not be enough.
 */
export function requireChosenDatabase(): void {
  const url = new URL(process.env.DATABASE_URL || 'missing://');
  const name = url.pathname.slice(1);
  const safe = /test/.test(name) || ['localhost', '127.0.0.1', 'mongo'].includes(url.hostname);
  if (safe || (name !== '' && process.env.CONFIRM_DATABASE === name)) return;
  console.error(
    `Not run: this would change the database "${name}".\n` +
      '  For the test database: node scripts/with-test-db.mjs <command>\n' +
      `  If you really mean this one, back it up and add: CONFIRM_DATABASE=${name}`
  );
  process.exit(1);
}

requireChosenDatabase();
