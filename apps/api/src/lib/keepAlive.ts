import type { RequestHandler } from 'express';
import { prisma } from './prisma.js';

/**
 * A hosted database drops idle connections, and reopening one takes seconds.
 * While people are using the app, keep a few in use. It stops after ten quiet
 * minutes, because each ping counts towards the database plan's operations.
 */
const CONNECTIONS = 4; // keep in step with connection_limit in prisma.ts
const EVERY_MS = 20_000;
const IDLE_STOP_MS = 10 * 60_000;

let lastRequest = Date.now();

export function pingDatabase(): Promise<unknown> {
  return Promise.all(Array.from({ length: CONNECTIONS }, () => prisma.$queryRaw`SELECT 1`));
}

export const noteActivity: RequestHandler = (_req, _res, next) => {
  lastRequest = Date.now();
  next();
};

export function startKeepAlive(): void {
  const ping = () =>
    pingDatabase().catch((err: Error) => console.error('Database ping failed:', err.message.trim().split('\n').pop()));
  void ping();
  setInterval(() => {
    if (Date.now() - lastRequest < IDLE_STOP_MS) void ping();
  }, EVERY_MS).unref();
}
