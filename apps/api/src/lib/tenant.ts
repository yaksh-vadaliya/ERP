import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Whose data the current request may touch. Every signed-in request runs inside one
 * business, and lib/prisma.ts limits every query to it. A query outside a business fails,
 * so forgetting the context shows up as an error and never as someone else's data.
 */
type Context = { businessId: string } | 'system';

const storage = new AsyncLocalStorage<Context>();

export const currentContext = (): Context | undefined => storage.getStore();

export function currentBusinessId(): string {
  const context = storage.getStore();
  if (!context || context === 'system') throw new Error('This needs a business, but none is selected');
  return context.businessId;
}

/** Runs the callback, and everything it starts, for one business. */
export function inBusiness<T>(businessId: string, run: () => T): T {
  return storage.run({ businessId }, run);
}

/**
 * Runs without the limit. Only for work that comes before a business is known, such as
 * signing in, and for maintenance scripts. New records then need an explicit businessId.
 */
export function asSystem<T>(run: () => Promise<T>): Promise<T> {
  // Prisma queries start when awaited, so they must be awaited inside the context.
  return storage.run('system', async () => await run());
}
