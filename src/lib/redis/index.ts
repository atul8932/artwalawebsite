import 'server-only';
import { env } from '@/config/env';
import { logger } from '@/lib/logger';

/**
 * Tiny key-value interface over Upstash (production, HTTP/REST — works in serverless), a classic
 * Redis server via REDIS_URL (local/Docker), or an in-process memory store (dev fallback).
 * Every method may throw if the backend is down; callers decide whether to fail open or closed.
 */
export interface KV {
  readonly kind: 'upstash' | 'redis' | 'memory';
  get(key: string): Promise<string | null>;
  set(key: string, value: string, opts?: { ttlSeconds?: number; nx?: boolean }): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  /** INCR + set expiry on first increment; returns the new value. */
  incrWithTtl(key: string, ttlSeconds: number): Promise<number>;
  ping(): Promise<boolean>;
}

class MemoryKV implements KV {
  readonly kind = 'memory' as const;
  private store = new Map<string, { v: string; exp: number | null }>();
  private live(key: string) {
    const e = this.store.get(key);
    if (!e) return null;
    if (e.exp !== null && e.exp <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return e;
  }
  async get(key: string) {
    return this.live(key)?.v ?? null;
  }
  async set(key: string, value: string, opts: { ttlSeconds?: number; nx?: boolean } = {}) {
    if (opts.nx && this.live(key)) return false;
    this.store.set(key, { v: value, exp: opts.ttlSeconds ? Date.now() + opts.ttlSeconds * 1000 : null });
    return true;
  }
  async del(...keys: string[]) {
    keys.forEach((k) => this.store.delete(k));
  }
  async incrWithTtl(key: string, ttlSeconds: number) {
    const e = this.live(key);
    const n = (e ? Number(e.v) : 0) + 1;
    this.store.set(key, { v: String(n), exp: e?.exp ?? Date.now() + ttlSeconds * 1000 });
    return n;
  }
  async ping() {
    return true;
  }
  clear() {
    this.store.clear();
  }
}

async function createUpstash(url: string, token: string): Promise<KV> {
  const { Redis } = await import('@upstash/redis');
  const r = new Redis({
    url,
    token,
    automaticDeserialization: false,
    retry: { retries: 1, backoff: () => 100 },
  });
  return {
    kind: 'upstash',
    get: (k) => r.get<string>(k),
    async set(k, v, o = {}) {
      const res = o.ttlSeconds
        ? o.nx
          ? await r.set(k, v, { ex: o.ttlSeconds, nx: true })
          : await r.set(k, v, { ex: o.ttlSeconds })
        : o.nx
          ? await r.set(k, v, { nx: true })
          : await r.set(k, v);
      return res === 'OK';
    },
    async del(...keys) {
      if (keys.length) await r.del(...keys);
    },
    async incrWithTtl(k, ttl) {
      const p = r.pipeline();
      p.incr(k);
      p.expire(k, ttl, 'NX');
      const [n] = (await p.exec()) as [number, number];
      return Number(n);
    },
    async ping() {
      return (await r.ping()) === 'PONG';
    },
  };
}

async function createNodeRedis(url: string): Promise<KV> {
  const { createClient } = await import('redis');
  const c = createClient({
    url,
    socket: { connectTimeout: 2000, reconnectStrategy: (n) => (n > 3 ? false : 200) },
  });
  c.on('error', (e) => logger.warn('redis error', { error: e }));
  await c.connect();
  return {
    kind: 'redis',
    get: (k) => c.get(k),
    async set(k, v, o = {}) {
      const res = await c.set(k, v, {
        ...(o.ttlSeconds ? { expiration: { type: 'EX' as const, value: o.ttlSeconds } } : {}),
        ...(o.nx ? { condition: 'NX' as const } : {}),
      });
      return res === 'OK';
    },
    async del(...keys) {
      if (keys.length) await c.del(keys);
    },
    async incrWithTtl(k, ttl) {
      const n = await c.incr(k);
      if (n === 1) await c.expire(k, ttl);
      return n;
    },
    async ping() {
      return (await c.ping()) === 'PONG';
    },
  };
}

const g = globalThis as unknown as { __kv?: Promise<KV>; __memkv?: MemoryKV };

export function memoryKV(): MemoryKV {
  g.__memkv ??= new MemoryKV();
  return g.__memkv;
}

export function kv(): Promise<KV> {
  if (g.__kv) return g.__kv;
  const e = env();
  const p = (async (): Promise<KV> => {
    try {
      if (e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN)
        return await createUpstash(e.UPSTASH_REDIS_REST_URL, e.UPSTASH_REDIS_REST_TOKEN);
      if (e.REDIS_URL) return await createNodeRedis(e.REDIS_URL);
    } catch (err) {
      logger.error('redis unavailable, using in-memory fallback', { error: err });
      g.__kv = undefined; // retry on a later request
      return memoryKV();
    }
    if (e.NODE_ENV === 'production')
      logger.warn('No Redis configured: caching and rate limits are per-instance only');
    return memoryKV();
  })();
  g.__kv = p;
  return p;
}

/** For tests. */
export function __setKV(k: KV | undefined) {
  g.__kv = k ? Promise.resolve(k) : undefined;
}
