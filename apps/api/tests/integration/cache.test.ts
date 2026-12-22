import { describe, expect, it } from 'vitest';
import { clearCaches, createCache } from '../../src/lib/cache.js';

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
});
