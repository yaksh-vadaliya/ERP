import { Prisma, PrismaClient } from '@prisma/client';
import { decodeResult, encodeArgs } from './fixedPoint.js';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Connection settings for a database that may be far away. Settings already in the URL win. */
function databaseUrl(): string | undefined {
  let url = process.env.DATABASE_URL;
  if (!url) return url;
  for (const [key, value] of [
    ['maxPoolSize', 8],
    ['minPoolSize', 4],
    ['serverSelectionTimeoutMS', 15_000],
    ['connectTimeoutMS', 15_000],
  ] as const) {
    if (!url.includes(`${key}=`)) url += `${url.includes('?') ? '&' : '?'}${key}=${value}`;
  }
  return url;
}

const MAX_ATTEMPTS = 15;

/** MongoDB rejects, rather than queues, a transaction that touches a record another one just changed. */
function isWriteConflict(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') return true;
  return err instanceof Error && /WriteConflict|TransientTransactionError/.test(err.message);
}

async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await run();
    } catch (err) {
      if (attempt >= MAX_ATTEMPTS || !isWriteConflict(err)) throw err;
      // Wait a random, growing time so the competing requests spread out.
      await new Promise((resolve) => setTimeout(resolve, Math.random() * Math.min(500, 20 * 2 ** attempt)));
    }
  }
}

function createClient(): PrismaClient {
  const base = new PrismaClient({
    datasourceUrl: databaseUrl(),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    // Posting runs many queries in one transaction. The 5s default is too short
    // when the database is far away.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  }).$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          return decodeResult(await query(encodeArgs(args) as typeof args)) as never;
        },
      },
    },
  });

  // Conflicting transactions run again from the start, so a transaction callback must not
  // change anything outside the database.
  const client = base.$extends({
    client: {
      $transaction: (...params: unknown[]) =>
        withRetry(() => (base.$transaction as (...p: unknown[]) => Promise<unknown>).apply(base, params)),
    },
  });
  return client as unknown as PrismaClient;
}

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
