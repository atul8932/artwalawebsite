/** Runs against a real Redis when TEST_REDIS_URL is set (CI service container / docker compose). */
import { describe, expect, it } from 'vitest';
import { __setKV, kv } from '@/lib/redis';
import { __resetEnvCache } from '@/config/env';
import { cached, invalidate } from '@/lib/cache';
import { rateLimit } from '@/lib/security/rate-limit';

const url = process.env.TEST_REDIS_URL;
describe.skipIf(!url)('real Redis', () => {
  it('caches, invalidates and rate-limits across clients', async () => {
    process.env.REDIS_URL = url;
    __resetEnvCache();
    __setKV(undefined);
    const store = await kv();
    expect(store.kind).toBe('redis');
    const key = 'aw:test:' + Date.now();
    let calls = 0;
    expect(await cached(key, 30, async () => ++calls)).toBe(1);
    expect(await cached(key, 30, async () => ++calls)).toBe(1);
    await invalidate(key);
    expect(await cached(key, 30, async () => ++calls)).toBe(2);
    const rule = { name: 'redis-test-' + Date.now(), limit: 2, windowSeconds: 30 };
    const results = await Promise.all([1, 2, 3, 4].map(() => rateLimit(rule, 'ip')));
    expect(results.filter((r) => r.ok)).toHaveLength(2);
    delete process.env.REDIS_URL;
    __resetEnvCache();
    __setKV(undefined);
  });
});
