import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cached, invalidate, CacheKeys } from '@/lib/cache';
import { __setKV, memoryKV, type KV } from '@/lib/redis';
import { rateLimit } from '@/lib/security/rate-limit';

describe('cache-aside', () => {
  beforeEach(() => {
    memoryKV().clear();
    __setKV(memoryKV());
  });
  it('loads once, then serves from cache until invalidated', async () => {
    const loader = vi.fn(async () => ({ n: 1 }));
    expect(await cached(CacheKeys.siteContent, 60, loader)).toEqual({ n: 1 });
    expect(await cached(CacheKeys.siteContent, 60, loader)).toEqual({ n: 1 });
    expect(loader).toHaveBeenCalledTimes(1);
    await invalidate(CacheKeys.siteContent);
    await cached(CacheKeys.siteContent, 60, loader);
    expect(loader).toHaveBeenCalledTimes(2);
  });
  it('deduplicates concurrent misses (stampede protection)', async () => {
    const loader = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 30));
      return 42;
    });
    const results = await Promise.all(
      Array.from({ length: 20 }, () => cached('aw:test:stampede', 60, loader)),
    );
    expect(results.every((r) => r === 42)).toBe(true);
    expect(loader).toHaveBeenCalledTimes(1);
  });
  it('falls back to the loader when Redis is down (fail-open for public data only)', async () => {
    const broken: KV = {
      kind: 'redis',
      get: () => Promise.reject(new Error('down')),
      set: () => Promise.reject(new Error('down')),
      del: () => Promise.reject(new Error('down')),
      incrWithTtl: () => Promise.reject(new Error('down')),
      ping: () => Promise.resolve(false),
    };
    __setKV(broken);
    expect(await cached('aw:test:down', 60, async () => 'fresh')).toBe('fresh');
    await expect(invalidate('x')).resolves.toBeUndefined();
  });
  it('rate limiter still limits when Redis is down (memory fallback)', async () => {
    __setKV({
      kind: 'redis',
      get: async () => null,
      set: async () => true,
      del: async () => {},
      incrWithTtl: () => Promise.reject(new Error('down')),
      ping: async () => false,
    });
    const rule = { name: 't', limit: 3, windowSeconds: 60 };
    const res = [];
    for (let i = 0; i < 5; i++) res.push((await rateLimit(rule, 'ip-1')).ok);
    expect(res).toEqual([true, true, true, false, false]);
  });
});
