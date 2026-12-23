import { createHash } from 'node:crypto';
import type { ClientRateLimitInfo, Options, Store } from 'express-rate-limit';
import { inBackground } from './background.js';
import { prisma } from './prisma.js';

/**
 * Counts attempts in the database, so the limits hold when several copies of the API run.
 * Keys contain email and network addresses, so only their hash is stored. MongoDB deletes
 * old counters by itself (see prisma/setup.ts).
 */
export class DatabaseStore implements Store {
  private windowMs = 0;

  constructor(readonly prefix: string) {}

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  private id(key: string): string {
    return `${this.prefix}:${createHash('sha256').update(key).digest('hex')}`;
  }

  async increment(key: string): Promise<ClientRateLimitInfo> {
    const active = { $gt: ['$resetAt', '$$NOW'] };
    const count = () =>
      prisma.$runCommandRaw({
        findAndModify: 'RateLimit',
        query: { _id: this.id(key) },
        update: [
          {
            $set: {
              hits: { $cond: [active, { $add: ['$hits', 1] }, 1] },
              resetAt: { $cond: [active, '$resetAt', { $add: ['$$NOW', this.windowMs] }] },
            },
          },
        ],
        upsert: true,
        new: true,
      });
    // Two first attempts at the same moment can both try to create the counter.
    const { value } = (await count().catch(count)) as unknown as { value: { hits: number; resetAt: { $date: string } } };
    return { totalHits: value.hits, resetTime: new Date(value.resetAt.$date) };
  }

  /** Called after a successful sign-in, which should not count against anyone. */
  async decrement(key: string): Promise<void> {
    inBackground(
      prisma.$runCommandRaw({ update: 'RateLimit', updates: [{ q: { _id: this.id(key), hits: { $gt: 0 } }, u: { $inc: { hits: -1 } } }] }),
      'Rate limit'
    );
  }

  async resetKey(key: string): Promise<void> {
    await prisma.$runCommandRaw({ delete: 'RateLimit', deletes: [{ q: { _id: this.id(key) }, limit: 1 }] });
  }
}
