import 'server-only';
import { env } from '@/config/env';
import { logger } from '@/lib/logger';

/** Thin, dependency-free Razorpay REST client (https://razorpay.com/docs/api/). Server-only. */

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: 'created' | 'attempted' | 'paid';
}
export interface RazorpayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  method?: string;
  captured: boolean;
  error_code?: string | null;
  error_description?: string | null;
  created_at: number;
}
export interface RazorpayRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: 'pending' | 'processed' | 'failed';
}

export class RazorpayError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
  }
}

function credentials() {
  const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = env();
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET)
    throw new RazorpayError('Razorpay is not configured', 503, 'NOT_CONFIGURED');
  return { id: RAZORPAY_KEY_ID, secret: RAZORPAY_KEY_SECRET };
}

export function razorpayMode(): 'test' | 'live' | 'unconfigured' {
  const id = env().RAZORPAY_KEY_ID;
  if (!id) return 'unconfigured';
  return id.startsWith('rzp_live_') ? 'live' : 'test';
}

async function call<T>(
  method: 'GET' | 'POST',
  path: string,
  body?: unknown,
  idempotencyKey?: string,
): Promise<T> {
  const { id, secret } = credentials();
  const attempts = method === 'GET' ? 3 : 1; // never blindly retry a POST
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(env().RAZORPAY_API_BASE + path, {
        method,
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
          'Content-Type': 'application/json',
          ...(idempotencyKey ? { 'X-Razorpay-Idempotency-Key': idempotencyKey } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(10_000),
        cache: 'no-store',
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: { code?: string; description?: string };
      };
      if (!res.ok) {
        const err = new RazorpayError(
          json.error?.description ?? `Razorpay HTTP ${res.status}`,
          res.status,
          json.error?.code,
        );
        if (res.status >= 500 && i < attempts - 1) {
          lastErr = err;
          await new Promise((r) => setTimeout(r, 300 * (i + 1)));
          continue;
        }
        throw err;
      }
      return json as T;
    } catch (err) {
      lastErr = err;
      if (err instanceof RazorpayError && err.status < 500) throw err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 300 * (i + 1)));
    }
  }
  logger.error('razorpay request failed', { path, error: lastErr });
  throw lastErr instanceof RazorpayError
    ? lastErr
    : new RazorpayError('Razorpay unreachable', 503, 'UNREACHABLE');
}

export const razorpay = {
  publicKeyId: () => credentials().id,
  createOrder: (p: { amountPaise: number; receipt: string; notes: Record<string, string> }) =>
    call<RazorpayOrder>('POST', '/v1/orders', {
      amount: p.amountPaise,
      currency: 'INR',
      receipt: p.receipt,
      notes: p.notes,
      payment_capture: 1,
    }),
  fetchOrder: (orderId: string) => call<RazorpayOrder>('GET', `/v1/orders/${encodeURIComponent(orderId)}`),
  fetchPayment: (paymentId: string) =>
    call<RazorpayPayment>('GET', `/v1/payments/${encodeURIComponent(paymentId)}`),
  fetchOrderPayments: (orderId: string) =>
    call<{ items: RazorpayPayment[] }>('GET', `/v1/orders/${encodeURIComponent(orderId)}/payments`),
  capturePayment: (paymentId: string, amountPaise: number) =>
    call<RazorpayPayment>('POST', `/v1/payments/${encodeURIComponent(paymentId)}/capture`, {
      amount: amountPaise,
      currency: 'INR',
    }),
  createRefund: (
    paymentId: string,
    amountPaise: number,
    notes: Record<string, string>,
    idempotencyKey: string,
  ) =>
    call<RazorpayRefund>(
      'POST',
      `/v1/payments/${encodeURIComponent(paymentId)}/refund`,
      { amount: amountPaise, speed: 'normal', notes },
      idempotencyKey,
    ),
};

/** Format guard for ids coming from the browser. */
export const RZP_ID = {
  order: /^order_[A-Za-z0-9]{6,40}$/,
  payment: /^pay_[A-Za-z0-9]{6,40}$/,
};
