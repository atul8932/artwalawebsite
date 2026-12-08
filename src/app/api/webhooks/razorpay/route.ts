import { env } from '@/config/env';
import { logger } from '@/lib/logger';
import { verifyWebhookSignature } from '@/lib/razorpay/signature';
import { processRazorpayWebhook } from '@/features/payments/webhook-service';
import { rateLimit } from '@/lib/security/rate-limit';
import { clientIp } from '@/lib/http';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Razorpay webhook. Signature = HMAC-SHA256(raw body, RAZORPAY_WEBHOOK_SECRET) — verified on the exact
 * raw text before JSON parsing. 2xx = handled (or duplicate); 5xx = Razorpay retries.
 */
export async function POST(req: Request) {
  const secret = env().RAZORPAY_WEBHOOK_SECRET;
  if (!secret) return new Response('not configured', { status: 503 });
  const raw = await req.text();
  if (raw.length > 512_000) return new Response('too large', { status: 413 });
  const sig = req.headers.get('x-razorpay-signature');
  if (!verifyWebhookSignature(raw, sig, secret)) {
    const rl = await rateLimit({ name: 'webhook-bad-sig', limit: 1000, windowSeconds: 3600 }, 'global');
    logger.error('razorpay webhook signature verification failed', {
      ip: clientIp(req),
      failuresThisHour: rl.ok ? undefined : '>1000',
    });
    return new Response('invalid signature', { status: 400 });
  }
  try {
    const outcome = await processRazorpayWebhook(raw, req.headers.get('x-razorpay-event-id'));
    return Response.json({ received: true, outcome });
  } catch (err) {
    logger.error('razorpay webhook processing failed', { error: err });
    return new Response('processing error', { status: 500 });
  }
}
