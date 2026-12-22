import type { RequestHandler } from 'express';

/**
 * Short-lived, in-memory cache so repeat screens don't go back to a distant
 * database. Any write through this API empties it, so people see their own
 * changes at once. Changes made directly in the database show up after the TTL.
 * It assumes a single API process; set CACHE_TTL_SECONDS=0 if you run several.
 */
const TTL_MS = Number(process.env.CACHE_TTL_SECONDS ?? (process.env.NODE_ENV === 'test' ? 0 : 30)) * 1000;
const MAX_ENTRIES = 500;

let generation = 0;
const stores: Array<Map<string, unknown>> = [];

export function clearCaches(): void {
  generation += 1;
  stores.forEach((s) => s.clear());
}

export function createCache<T>(ttlMs = TTL_MS) {
  const entries = new Map<string, { value: T; expires: number }>();
  stores.push(entries);
  return {
    get(key: string): T | undefined {
      const hit = entries.get(key);
      return hit && hit.expires > Date.now() ? hit.value : undefined;
    },
    /** Take this before reading the database, and pass it to set(). */
    mark: () => generation,
    set(key: string, value: T, mark: number): void {
      // A write happened while we were reading, so this value may be out of date.
      if (ttlMs <= 0 || mark !== generation) return;
      if (entries.size >= MAX_ENTRIES) entries.clear();
      entries.set(key, { value, expires: Date.now() + ttlMs });
    },
  };
}

/** Empties the caches before and after every request that can change data. */
export const invalidateOnWrite: RequestHandler = (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS' && !req.path.startsWith('/api/v1/assistant')) {
    clearCaches();
    res.on('close', clearCaches);
  }
  next();
};
