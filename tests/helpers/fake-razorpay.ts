import { vi } from 'vitest';

/**
 * In-memory stand-in for the Razorpay REST API (MOCKED — not the real gateway). It lets integration
 * tests exercise our real routes, database and signature code end to end. Real gateway behaviour is
 * covered separately by tests/integration/razorpay.live.test.ts with Razorpay Test Mode keys.
 */
export type FakePayment = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  method: string;
  captured: boolean;
  created_at: number;
  error_code?: string | null;
};

export function installFakeRazorpay() {
  const orders = new Map<
    string,
    { id: string; amount: number; currency: string; receipt: string; status: string }
  >();
  const payments = new Map<string, FakePayment>();
  const refunds = new Map<string, { id: string; payment_id: string; amount: number; status: string }>();
  let n = 0;
  const id = (p: string) => `${p}_${(++n).toString(36).padStart(8, 'T')}FAKE`;
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const realFetch = globalThis.fetch;
  const calls: { method: string; path: string; body?: unknown }[] = [];

  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      if (url.hostname !== 'api.razorpay.com') return realFetch(input, init);
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: url.pathname, body });
      let m: RegExpMatchArray | null;
      if (method === 'POST' && url.pathname === '/v1/orders') {
        const o = {
          id: id('order'),
          amount: body.amount,
          currency: body.currency,
          receipt: body.receipt,
          status: 'created',
        };
        orders.set(o.id, o);
        return json(o);
      }
      if ((m = url.pathname.match(/^\/v1\/orders\/([^/]+)\/payments$/)))
        return json({ items: [...payments.values()].filter((p) => p.order_id === m![1]) });
      if ((m = url.pathname.match(/^\/v1\/payments\/([^/]+)\/capture$/))) {
        const p = payments.get(m[1]!);
        if (!p) return json({ error: { description: 'not found' } }, 404);
        if (p.status === 'captured')
          return json({ error: { code: 'BAD_REQUEST_ERROR', description: 'already captured' } }, 400);
        p.status = 'captured';
        p.captured = true;
        return json(p);
      }
      if ((m = url.pathname.match(/^\/v1\/payments\/([^/]+)\/refund$/))) {
        const r = { id: id('rfnd'), payment_id: m[1]!, amount: body.amount, status: 'processed' };
        refunds.set(r.id, r);
        return json(r);
      }
      if ((m = url.pathname.match(/^\/v1\/payments\/([^/]+)$/))) {
        const p = payments.get(m[1]!);
        return p ? json(p) : json({ error: { description: 'not found' } }, 404);
      }
      return json({ error: { description: 'unhandled fake route ' + url.pathname } }, 500);
    });

  return {
    orders,
    payments,
    calls,
    /** Simulate the customer paying inside Razorpay Checkout. */
    pay(orderId: string, opts: { status?: string; amount?: number } = {}): FakePayment {
      const o = orders.get(orderId)!;
      const p: FakePayment = {
        id: id('pay'),
        order_id: orderId,
        amount: opts.amount ?? o.amount,
        currency: 'INR',
        status: opts.status ?? 'captured',
        method: 'upi',
        captured: (opts.status ?? 'captured') === 'captured',
        created_at: Math.floor(Date.now() / 1000),
      };
      payments.set(p.id, p);
      return p;
    },
    restore: () => spy.mockRestore(),
  };
}
