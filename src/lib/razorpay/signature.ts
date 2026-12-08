import { createHmac, timingSafeEqual } from 'node:crypto';

function eqHex(a: string, b: string) {
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Checkout callback signature: HMAC_SHA256(order_id + "|" + payment_id, key_secret).
 * `orderId` MUST be the Razorpay order id we stored server-side — never the one the browser sends.
 */
export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!params.signature || !/^[a-f0-9]{64}$/i.test(params.signature)) return false;
  const expected = createHmac('sha256', params.keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');
  return eqHex(expected, params.signature.toLowerCase());
}

/** Webhook signature: HMAC_SHA256(raw request body, webhook_secret) — must use the exact raw bytes. */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null,
  webhookSecret: string,
): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex');
  return eqHex(expected, signature.toLowerCase());
}
