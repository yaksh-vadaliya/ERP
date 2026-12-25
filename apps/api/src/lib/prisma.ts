import { Prisma, PrismaClient } from '@prisma/client';
import { decodeResult, encodeArgs } from './fixedPoint.js';
import { SCOPED_MODELS, scopeArgs } from './scope.js';
import { currentContext } from './tenant.js';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/** Connection settings for a database that may be far away. Settings already in the URL win. */
function databaseUrl(): string | undefined {
  let url = process.env.DATABASE_URL;
  if (!url) return url;
  for (const [key, value] of [
    // On Vercel many copies share the database's connection limit, and idle ones are paused.
    ['maxPoolSize', process.env.VERCEL ? 5 : 8],
    ['minPoolSize', process.env.VERCEL ? 0 : 4],
    ['serverSelectionTimeoutMS', 15_000],
    ['connectTimeoutMS', 15_000],
  ] as const) {
    if (!url.includes(`${key}=`)) url += `${url.includes('?') ? '&' : '?'}${key}=${value}`;
  }
  return url;
}

const MAX_ATTEMPTS = 40;
const FREE_ATTEMPTS = 2;

/** MongoDB rejects, rather than queues, a transaction that touches a record another one just changed. */
function isWriteConflict(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') return true;
  return err instanceof Error && /WriteConflict|TransientTransactionError/.test(err.message);
}

/** Transactions that keep colliding finish one at a time instead of racing each other. */
let line: Promise<unknown> = Promise.resolve();

function inLine<T>(run: () => Promise<T>): Promise<T> {
  const turn = line.then(run, run);
  line = turn.catch(() => undefined);
  return turn;
}

async function withRetry<T>(run: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await (attempt <= FREE_ATTEMPTS ? run() : inLine(run));
    } catch (err) {
      if (attempt >= MAX_ATTEMPTS || !isWriteConflict(err)) throw err;
      // Wait a random, growing time so the competing requests spread out.
      await new Promise((resolve) => setTimeout(resolve, Math.random() * Math.min(500, 20 * 2 ** attempt)));
    }
  }
}

function createConnection(): PrismaClient {
  return new PrismaClient({
    datasourceUrl: databaseUrl(),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    // Posting runs many queries in one transaction. The 5s default is too short
    // when the database is far away.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });
}

/** `fixed` ties a client to one business. Without it, the business comes from the current request. */
function createClient(connection: PrismaClient, fixed?: string): PrismaClient {
  const limit = (model: string, operation: string, args: unknown): unknown => {
    if (!SCOPED_MODELS.has(model)) return args;
    const context = fixed ? { businessId: fixed } : currentContext();
    if (!context) throw new Error(`${model}.${operation} was used outside a business`);
    return context === 'system' ? args : scopeArgs(model, operation, args, context.businessId);
  };

  const base = connection.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          return decodeResult(await query(encodeArgs(limit(model, operation, args)) as typeof args)) as never;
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

const connection = globalForPrisma.prisma ?? createConnection();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = connection;
}

export const prisma = createClient(connection);

/** A client for one business, for scripts and tests that run outside a request. */
export const prismaFor = (businessId: string): PrismaClient => createClient(connection, businessId);
