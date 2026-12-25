import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { clearCaches, createCache, invalidateOnWrite } from '../../src/lib/cache.js';

describe('Response cache', () => {
  it('keeps a value until something is written', () => {
    const cache = createCache<string>(60_000);
    cache.set('a', 'first', cache.mark());
    expect(cache.get('a')).toBe('first');
    clearCaches();
    expect(cache.get('a')).toBeUndefined();
  });

  it('ignores a value read before a write that happened meanwhile', () => {
    const cache = createCache<string>(60_000);
    const mark = cache.mark();
    clearCaches();
    cache.set('a', 'stale', mark);
    expect(cache.get('a')).toBeUndefined();
  });

  it('still forgets who someone is after a change made inside a router', async () => {
    const cache = createCache<string>(60_000, 'access');
    const app = express();
    app.use(invalidateOnWrite);
    const router = express.Router();
    // Like signing in: the old answer is remembered while the change is being made.
    router.post('/setup-business', (_req, res) => {
      cache.set('me', 'no business', cache.mark());
      res.json({});
    });
    app.use('/api/v1/auth', router);
    await request(app).post('/api/v1/auth/setup-business').expect(200);
    await expect.poll(() => cache.get('me')).toBeUndefined();
  });
});
