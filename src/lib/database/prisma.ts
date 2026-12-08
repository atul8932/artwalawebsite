import 'server-only';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';
import { env } from '@/config/env';

/**
 * One PrismaClient per server instance (reused across hot reloads in dev). DATABASE_URL should be
 * the *pooled* connection string (Neon/Supabase pooler or PgBouncer) in serverless deployments;
 * DATABASE_POOL_MAX keeps each instance's own pool small.
 */
const globalForPrisma = globalThis as unknown as { __prisma?: PrismaClient };

export function db(): PrismaClient {
  if (globalForPrisma.__prisma) return globalForPrisma.__prisma;
  const url = env().DATABASE_URL;
  if (!url) throw new DatabaseUnavailableError('DATABASE_URL is not configured');
  const adapter = new PrismaPg({
    connectionString: url,
    max: env().DATABASE_POOL_MAX,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 10_000,
    statement_timeout: 10_000,
  });
  const client = new PrismaClient({
    adapter,
    log: env().NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
  globalForPrisma.__prisma = client;
  return client;
}

export class DatabaseUnavailableError extends Error {
  override name = 'DatabaseUnavailableError';
}

export type Tx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

/** Row-level lock on a batch: serialises seat allocation for that batch across all instances. */
export async function lockBatch(tx: Tx, batchId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Batch" WHERE id = ${batchId}::uuid FOR UPDATE`;
}
export async function lockOrder(tx: Tx, orderId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId}::uuid FOR UPDATE`;
}
export async function lockCheckoutSession(tx: Tx, id: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "CheckoutSession" WHERE id = ${id}::uuid FOR UPDATE`;
}
