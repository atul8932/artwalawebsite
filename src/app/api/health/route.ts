import { db } from '@/lib/database/prisma';
import { kv } from '@/lib/redis';

export const dynamic = 'force-dynamic';

/** Liveness/readiness. Reports only up/down per dependency — no versions, hosts or error details. */
export async function GET() {
  const check = async (fn: () => Promise<unknown>) => {
    try {
      await Promise.race([fn(), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 2500))]);
      return 'up';
    } catch {
      return 'down';
    }
  };
  const [database, cache] = await Promise.all([
    check(() => db().$queryRaw`SELECT 1`),
    check(async () => (await kv()).ping()),
  ]);
  const healthy = database === 'up';
  return Response.json(
    { status: healthy ? 'ok' : 'degraded', checks: { database, cache }, time: new Date().toISOString() },
    { status: healthy ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
