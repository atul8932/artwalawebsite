import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/config/env';
import { db } from '@/lib/database/prisma';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/** Meta webhook verification handshake. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const token = env().WHATSAPP_VERIFY_TOKEN;
  if (
    token &&
    u.searchParams.get('hub.mode') === 'subscribe' &&
    u.searchParams.get('hub.verify_token') === token
  ) {
    return new Response(u.searchParams.get('hub.challenge') ?? '', { status: 200 });
  }
  return new Response('forbidden', { status: 403 });
}

/** Delivery status updates → NotificationJob.status (SENT → DELIVERED / FAILED). Signed with the app secret. */
export async function POST(req: Request) {
  const secret = env().WHATSAPP_APP_SECRET;
  if (!secret) return new Response('not configured', { status: 503 });
  const raw = await req.text();
  const sig = req.headers.get('x-hub-signature-256') ?? '';
  const expected = 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
  if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    logger.warn('whatsapp webhook signature invalid');
    return new Response('invalid signature', { status: 400 });
  }
  type Status = {
    id: string;
    status: 'sent' | 'delivered' | 'read' | 'failed';
    errors?: { title?: string }[];
  };
  const body = JSON.parse(raw) as { entry?: { changes?: { value?: { statuses?: Status[] } }[] }[] };
  const statuses = body.entry?.flatMap((e) => e.changes?.flatMap((c) => c.value?.statuses ?? []) ?? []) ?? [];
  for (const s of statuses) {
    if (s.status === 'delivered' || s.status === 'read') {
      await db().notificationJob.updateMany({
        where: { providerMessageId: s.id, status: { in: ['SENT', 'PROCESSING'] } },
        data: { status: 'DELIVERED', deliveredAt: new Date() },
      });
    } else if (s.status === 'failed') {
      await db().notificationJob.updateMany({
        where: { providerMessageId: s.id },
        data: { status: 'DEAD', lastError: s.errors?.[0]?.title?.slice(0, 300) ?? 'failed' },
      });
    }
  }
  return Response.json({ received: true });
}
