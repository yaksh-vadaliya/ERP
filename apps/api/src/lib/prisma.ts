import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * Opening a connection to a hosted database can take several seconds, so wait
 * longer than Prisma's defaults and keep the pool small. Settings already in the
 * URL win.
 */
function databaseUrl(): string | undefined {
  let url = process.env.DATABASE_URL;
  if (!url) return url;
  for (const [key, value] of [['connect_timeout', 15], ['pool_timeout', 30], ['connection_limit', 4], ['max_idle_connection_lifetime', 35]] as const) {
    if (!url.includes(`${key}=`)) url += `${url.includes('?') ? '&' : '?'}${key}=${value}`;
  }
  return url;
}

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: databaseUrl(),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    // Posting runs many queries in one transaction. The 5s default is too short
    // when the database is far away.
    transactionOptions: { maxWait: 10_000, timeout: 20_000 },
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
