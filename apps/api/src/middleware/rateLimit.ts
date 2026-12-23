import type { Request } from 'express';
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';
import { DatabaseStore } from '../lib/rateLimitStore.js';

const MINUTE = 60_000;

const limiter = (name: string, options: Partial<Options>) =>
  rateLimit({
    // Each test run counts for itself.
    store: new DatabaseStore(process.env.NODE_ENV === 'test' ? `${name}-${process.pid}` : name),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Please wait 15 minutes and try again.' } });
    },
    ...options,
  });

const address = (req: Request) => ipKeyGenerator(req.ip ?? '');
const account = (req: Request) => `${address(req)} ${String((req.body as { email?: unknown } | undefined)?.email ?? '').trim().toLowerCase()}`;

/** For requests that name no account. People in one office share an address, so it is generous. */
export const limitFailures = limiter('failures', { windowMs: 15 * MINUTE, limit: 100, skipSuccessfulRequests: true, keyGenerator: address });

/**
 * Slows down password guessing. Only failures count, per address and account, so one person
 * guessing cannot lock out somebody else who signs in from another address.
 */
export const limitSignIn = [
  limitFailures,
  limiter('sign-in', { windowMs: 15 * MINUTE, limit: 10, skipSuccessfulRequests: true, keyGenerator: account }),
];

/** Stops the reset form from flooding somebody's inbox. */
export const limitPasswordReset = [
  limiter('reset-address', { windowMs: 15 * MINUTE, limit: 50, keyGenerator: address }),
  limiter('reset-account', { windowMs: 15 * MINUTE, limit: 5, keyGenerator: account }),
];
