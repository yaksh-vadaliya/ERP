import { defineConfig } from 'vitest/config';

// Integration tests write data, so they only ever run on a test database:
//   node scripts/with-test-db.mjs npm test
// Without one they are skipped. The empty value also stops them from reading apps/api/.env.
const testDatabase = process.env.TEST_DATABASE_URL ?? '';
if (testDatabase && !/test/.test(new URL(testDatabase).pathname)) throw new Error('TEST_DATABASE_URL must be a database with "test" in its name');
process.env.DATABASE_URL = testDatabase;

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    // The database is across the network, so long workflows need time. Speed itself is
    // checked in m8-security-performance.test.ts.
    testTimeout: 120_000,
    hookTimeout: 60_000,
  },
});
