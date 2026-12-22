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
    testTimeout: 15000,
  },
});
