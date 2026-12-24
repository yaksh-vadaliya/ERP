import { defineConfig } from 'vitest/config';

// Integration tests write data. Point TEST_DATABASE_URL at a throwaway database to keep
// your development data clean.
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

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
