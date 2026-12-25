import type { RequestHandler } from 'express';

/**
 * Short-lived, in-memory cache so repeat screens don't go back to a distant
 * database. Any write through this API empties it, so people see their own
 * changes at once. Changes made directly in the database show up after the TTL.
 * It assumes a single API process, so it is off on Vercel, which runs several copies.
 * Set CACHE_TTL_SECONDS=0 on other hosting that does the same.
 */
const TTL_MS = Number(process.env.CACHE_TTL_SECONDS ?? (process.env.NODE_ENV === 'test' || process.env.VERCEL ? 0 : 30)) * 1000;
const MAX_ENTRIES = 500;

/** 'data' is emptied by every change; 'access' only by changes to users, roles, sign-ins or settings. */
type Kind = 'data' | 'access';
const generation: Record<Kind, number> = { data: 0, access: 0 };
const stores: Array<{ kind: Kind; entries: Map<string, unknown> }> = [];
const CHANGES_ACCESS = /^\/api\/v1\/(users|roles|auth|settings)(\/|$)/;

export function clearCaches(kinds: Kind[] = ['data', 'access']): void {
  kinds.forEach((kind) => (generation[kind] += 1));
  stores.filter((s) => kinds.includes(s.kind)).forEach((s) => s.entries.clear());
}

export function createCache<T>(ttlMs = TTL_MS, kind: Kind = 'data') {
  const entries = new Map<string, { value: T; expires: number }>();
  stores.push({ kind, entries });
  return {
    get(key: string): T | undefined {
      const hit = entries.get(key);
      return hit && hit.expires > Date.now() ? hit.value : undefined;
    },
    /** Take this before reading the database, and pass it to set(). */
    mark: () => generation[kind],
    set(key: string, value: T, mark: number): void {
      // A write happened while we were reading, so this value may be out of date.
      if (ttlMs <= 0 || mark !== generation[kind]) return;
      if (entries.size >= MAX_ENTRIES) entries.clear();
      entries.set(key, { value, expires: Date.now() + ttlMs });
    },
  };
}

/** Empties the caches before and after every request that can change data. */
export const invalidateOnWrite: RequestHandler = (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS' && !req.path.startsWith('/api/v1/assistant')) {
    // Decided now: by the time the response closes, Express has cut the router's part off req.path.
    const kinds: Kind[] = CHANGES_ACCESS.test(req.path.toLowerCase()) ? ['data', 'access'] : ['data'];
    const clear = () => clearCaches(kinds);
    clear();
    res.on('close', clear);
  }
  next();
};
