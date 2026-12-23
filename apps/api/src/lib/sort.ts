import type { Request } from 'express';

type Direction = 'asc' | 'desc';

/**
 * Reads `?sort=field` (or `-field` for descending). Only the listed fields can be used, and
 * anything else falls back to the list's normal order. The id keeps pages stable on ties.
 */
export function readSort<T>(req: Request, fields: Record<string, (dir: Direction) => T>, fallback: T[]): T[] {
  const raw = typeof req.query.sort === 'string' ? req.query.sort : '';
  const name = raw.replace(/^-/, '');
  if (!Object.hasOwn(fields, name)) return fallback;
  return [fields[name]!(raw.startsWith('-') ? 'desc' : 'asc'), { id: 'asc' } as T];
}
