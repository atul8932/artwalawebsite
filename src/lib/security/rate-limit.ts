import 'server-only';
import { kv, memoryKV } from '@/lib/redis';
import { logger } from '@/lib/logger';

export interface RateLimitRule {
  name: string;
  limit: number;
  windowSeconds: number;
}

export const RATE_LIMITS = {
  lead: { name: 'lead', limit: 10, windowSeconds: 60 },
  checkout: { name: 'checkout', limit: 15, windowSeconds: 60 },
  createOrder: { name: 'create-order', limit: 10, windowSeconds: 60 },
  verify: { name: 'verify', limit: 30, windowSeconds: 60 },
  status: { name: 'status', limit: 60, windowSeconds: 60 },
  adminLogin: { name: 'admin-login', limit: 8, windowSeconds: 900 },
  adminApi: { name: 'admin-api', limit: 300, windowSeconds: 60 },
} satisfies Record<string, RateLimitRule>;

/**
 * Fixed-window limiter in Redis (shared across instances). If Redis is down we fall back to a
 * per-instance memory counter rather than turning protection off; admin login additionally has a
 * database-backed lockout that does not depend on Redis at all.
 */
export async function rateLimit(
  rule: RateLimitRule,
  identifier: string,
): Promise<{ ok: boolean; retryAfter: number }> {
  const bucket = Math.floor(Date.now() / 1000 / rule.windowSeconds);
  const key = `aw:rl:${rule.name}:${identifier}:${bucket}`;
  const retryAfter = rule.windowSeconds - (Math.floor(Date.now() / 1000) % rule.windowSeconds);
  let count: number;
  try {
    count = await (await kv()).incrWithTtl(key, rule.windowSeconds);
  } catch (err) {
    logger.warn('rate limiter falling back to memory', { error: err });
    count = await memoryKV().incrWithTtl(key, rule.windowSeconds);
  }
  return { ok: count <= rule.limit, retryAfter };
}
