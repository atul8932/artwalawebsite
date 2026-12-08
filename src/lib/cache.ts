import 'server-only';
import { kv } from '@/lib/redis';
import { logger } from '@/lib/logger';

/**
 * Cache-aside for PUBLIC, non-sensitive data only (course, settings, testimonials, availability summaries).
 * Never used for payment/order/seat decisions — those always read the database.
 *
 * Stampede protection:
 *  - within one instance, concurrent misses share a single in-flight promise;
 *  - across instances, a short Redis NX lock lets one caller rebuild while others briefly wait for it,
 *    then fall back to loading themselves (correctness over latency).
 * If Redis is unavailable the loader is called directly (fail-open: this is only a cache).
 */
const inflight = new Map<string, Promise<unknown>>();
export const CACHE_PREFIX = 'aw:v1:';

export const CacheKeys = {
  siteContent: CACHE_PREFIX + 'site-content',
  course: CACHE_PREFIX + 'course',
  currentBatch: CACHE_PREFIX + 'batch:current',
  availability: (batchId: string) => CACHE_PREFIX + 'availability:' + batchId,
  testimonials: CACHE_PREFIX + 'testimonials',
  artworks: CACHE_PREFIX + 'artworks',
  mentors: CACHE_PREFIX + 'mentors',
} as const;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function cached<T>(key: string, ttlSeconds: number, loader: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const p = (async () => {
    let store;
    try {
      store = await kv();
      const hit = await store.get(key);
      if (hit !== null) return JSON.parse(hit) as T;
    } catch (err) {
      logger.warn('cache read failed', { key, error: err });
      return loader();
    }
    const lockKey = key + ':lock';
    let haveLock = false;
    try {
      haveLock = await store.set(lockKey, '1', { ttlSeconds: 5, nx: true });
      if (!haveLock) {
        for (let i = 0; i < 6; i++) {
          await sleep(50);
          const hit = await store.get(key);
          if (hit !== null) return JSON.parse(hit) as T;
        }
      }
    } catch {
      /* lock is best-effort */
    }
    const value = await loader();
    try {
      await store.set(key, JSON.stringify(value), { ttlSeconds });
      if (haveLock) await store.del(lockKey);
    } catch (err) {
      logger.warn('cache write failed', { key, error: err });
    }
    return value;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function invalidate(...keys: string[]): Promise<void> {
  try {
    const store = await kv();
    await store.del(...keys);
  } catch (err) {
    logger.warn('cache invalidation failed', { keys, error: err });
  }
}
