import { isAuthorizedCron } from '@/lib/security/cron';
import { runReconciliation } from '@/features/payments/payment-service';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Every 5 min: recover payments, expire reservations, clean stuck orders. */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return new Response('unauthorized', { status: 401 });
  const summary = await runReconciliation();
  logger.info('reconciliation', summary);
  return Response.json({ ok: true, summary }, { headers: { 'Cache-Control': 'no-store' } });
}
