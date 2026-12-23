import type { Request } from 'express';
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';

const MINUTE = 60_000;

const limiter = (options: Partial<Options>) =>
  rateLimit({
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
export const limitFailures = limiter({ windowMs: 15 * MINUTE, limit: 100, skipSuccessfulRequests: true, keyGenerator: address });

/**
 * Slows down password guessing. Only failures count, per address and account, so one person
 * guessing cannot lock out somebody else who signs in from another address.
 */
export const limitSignIn = [
  limitFailures,
  limiter({ windowMs: 15 * MINUTE, limit: 10, skipSuccessfulRequests: true, keyGenerator: account }),
];

/** Stops the reset form from flooding somebody's inbox. */
export const limitPasswordReset = [
  limiter({ windowMs: 15 * MINUTE, limit: 50, keyGenerator: address }),
  limiter({ windowMs: 15 * MINUTE, limit: 5, keyGenerator: account }),
];
