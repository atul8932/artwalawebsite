/**
 * End-to-end server flow against a real PostgreSQL database.
 * Razorpay is MOCKED (tests/helpers/fake-razorpay.ts) — see razorpay.live.test.ts for the real Test Mode check.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { db } from '@/lib/database/prisma';
import { memoryKV, __setKV } from '@/lib/redis';
import {
  body,
  checkoutSignature,
  ctx,
  nextPhone,
  req,
  resetDb,
  seedBatch,
  webhookSignature,
} from '../helpers/db';
import { installFakeRazorpay } from '../helpers/fake-razorpay';
import { POST as leads } from '@/app/api/leads/route';
import { POST as session } from '@/app/api/checkout/session/route';
import { POST as createOrder } from '@/app/api/payments/create-order/route';
import { POST as verify } from '@/app/api/payments/verify/route';
import { GET as status } from '@/app/api/payments/status/route';
import { POST as webhook } from '@/app/api/webhooks/razorpay/route';
import { GET as reconcileCron } from '@/app/api/cron/reconcile/route';
import { GET as availability } from '@/app/api/availability/route';
import { runReconciliation } from '@/features/payments/payment-service';

let rzp: ReturnType<typeof installFakeRazorpay>;
beforeAll(() => {
  rzp = installFakeRazorpay();
});
afterAll(() => rzp.restore());
beforeEach(async () => {
  memoryKV().clear();
  __setKV(memoryKV());
  await resetDb();
});

async function startCheckout(plan: 'BASIC' | 'PRO' = 'BASIC', extra: Record<string, unknown> = {}) {
  const phone = nextPhone();
  const l = await body(
    await leads(
      req('/api/leads', {
        body: {
          plan,
          name: 'Pooja Sharma',
          phone,
          email: `p${phone}@example.com`,
          termsAccepted: true,
          utm: { source: 'instagram' },
          ...extra,
        },
      }),
      ctx(),
    ),
  );
  expect(l.status).toBe(201);
  const s = await body(
    await session(req('/api/checkout/session', { body: { leadToken: l.json.data.leadToken, plan } }), ctx()),
  );
  expect(s.status).toBe(201);
  return { phone, token: s.json.data.checkoutToken as string, summary: s.json.data.summary };
}
async function order(token: string, key = crypto.randomUUID()) {
  return body(
    await createOrder(
      req('/api/payments/create-order', { body: { checkoutToken: token, idempotencyKey: key } }),
      ctx(),
    ),
  );
}
function webhookEvent(event: string, payment: object, eventId: string) {
  const raw = JSON.stringify({ event, payload: { payment: { entity: payment } }, created_at: 1 });
  return req('/api/webhooks/razorpay', {
    raw,
    headers: { origin: '', 'x-razorpay-signature': webhookSignature(raw), 'x-razorpay-event-id': eventId },
  });
}

describe('lead capture', () => {
  it('stores the lead before payment, with consent records, and dedupes by phone per batch', async () => {
    await seedBatch();
    const phone = nextPhone();
    const payload = {
      plan: 'BASIC',
      name: 'Pooja',
      phone,
      email: 'a@example.com',
      termsAccepted: true,
      marketingConsent: false,
    };
    await leads(req('/api/leads', { body: payload }), ctx());
    await leads(
      req('/api/leads', { body: { ...payload, name: 'Pooja Sharma', marketingConsent: true } }),
      ctx(),
    );
    const rows = await db().lead.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ name: 'Pooja Sharma', marketingConsent: true });
    const consents = await db().consentRecord.findMany({ orderBy: { createdAt: 'asc' } });
    expect(consents.filter((c) => c.type === 'MARKETING').map((c) => c.granted)).toEqual([false, true]);
    expect(consents.every((c) => c.ipHash && c.ipHash.length === 32)).toBe(true); // hashed, never raw IP
  });
  it('rejects invalid input server-side with field errors', async () => {
    await seedBatch();
    const r = await body(
      await leads(
        req('/api/leads', {
          body: { plan: 'BASIC', name: '', phone: '123', email: 'x', termsAccepted: false },
        }),
        ctx(),
      ),
    );
    expect(r.status).toBe(422);
    expect(Object.keys(r.json.error.details.fields)).toEqual(
      expect.arrayContaining(['name', 'phone', 'email', 'termsAccepted']),
    );
  });
  it('rejects cross-origin posts (CSRF)', async () => {
    await seedBatch();
    const r = await leads(
      req('/api/leads', { body: {}, headers: { origin: 'https://evil.example' } }),
      ctx(),
    );
    expect(r.status).toBe(403);
  });
  it('refuses when enrollment is closed', async () => {
    await seedBatch({ closesInMs: -1000 });
    const r = await body(
      await leads(
        req('/api/leads', {
          body: { plan: 'BASIC', name: 'A', phone: nextPhone(), email: 'a@b.co', termsAccepted: true },
        }),
        ctx(),
      ),
    );
    expect(r.status).toBe(409);
    expect(r.json.error.code).toBe('ENROLLMENT_CLOSED');
  });
});

describe('order creation', () => {
  it('computes the amount on the server and ignores any amount sent by the browser', async () => {
    await seedBatch();
    const { token } = await startCheckout('BASIC');
    const res = await body(
      await createOrder(
        req('/api/payments/create-order', {
          body: { checkoutToken: token, idempotencyKey: crypto.randomUUID(), amountPaise: 100 },
        }),
        ctx(),
      ),
    );
    expect(res.status).toBe(200);
    expect(res.json.data.amountPaise).toBe(149_900);
    expect(rzp.orders.get(res.json.data.razorpayOrderId)?.amount).toBe(149_900);
    expect(JSON.stringify(res.json)).not.toContain(process.env.RAZORPAY_KEY_SECRET!);
  });
  it('is idempotent: repeated clicks reuse the same Razorpay order and seat hold', async () => {
    await seedBatch();
    const { token } = await startCheckout('PRO');
    const a = await order(token, 'same-key-000000000001');
    const b = await order(token, 'same-key-000000000001');
    const c = await order(token); // different key, same checkout → still reused while the hold is valid
    expect(a.json.data.razorpayOrderId).toBe(b.json.data.razorpayOrderId);
    expect(c.json.data.razorpayOrderId).toBe(a.json.data.razorpayOrderId);
    expect(await db().order.count()).toBe(1);
    expect(await db().seatReservation.count({ where: { status: 'ACTIVE' } })).toBe(1);
  });
  it('never oversells under concurrency: 12 simultaneous Pro checkouts for 5 seats', async () => {
    await seedBatch({ pro: 5 });
    const tokens = await Promise.all(
      Array.from({ length: 12 }, () => startCheckout('PRO').then((c) => c.token)),
    );
    const results = await Promise.all(tokens.map((t) => order(t)));
    const okCount = results.filter((r) => r.status === 200).length;
    expect(okCount).toBe(5);
    expect(results.filter((r) => r.status === 409).every((r) => r.json.error.code === 'SOLD_OUT')).toBe(true);
    expect(await db().seatReservation.count({ where: { status: 'ACTIVE', plan: 'PRO' } })).toBe(5);
  });
  it('the whole batch capacity holds across plans', async () => {
    await seedBatch({ total: 3, pro: 2 });
    const tokens = await Promise.all(
      [...Array(3)].map((_, i) => startCheckout(i % 2 ? 'PRO' : 'BASIC').then((c) => c.token)),
    );
    expect((await Promise.all(tokens.map((t) => order(t)))).every((r) => r.status === 200)).toBe(true);
    const late = await startCheckout('BASIC').catch(() => null);
    // session creation already reports sold out (409) — or the order does
    if (late) expect((await order(late.token)).status).toBe(409);
  });
  it('founding price is used only for the configured number of seats', async () => {
    await seedBatch({ founding: 2 });
    const amounts = [];
    for (let i = 0; i < 3; i++)
      amounts.push((await order((await startCheckout('BASIC')).token)).json.data.amountPaise);
    expect(amounts).toEqual([99_900, 99_900, 149_900]);
  });
});

describe('payment verification', () => {
  it('confirms only after signature + captured amount are verified; creates enrollment, invoice and notification jobs', async () => {
    await seedBatch();
    const { token } = await startCheckout('BASIC');
    const o = (await order(token)).json.data;
    const p = rzp.pay(o.razorpayOrderId);
    const r = await body(
      await verify(
        req('/api/payments/verify', {
          body: {
            checkoutToken: token,
            razorpay_order_id: o.razorpayOrderId,
            razorpay_payment_id: p.id,
            razorpay_signature: checkoutSignature(o.razorpayOrderId, p.id),
          },
        }),
        ctx(),
      ),
    );
    expect(r.status).toBe(200);
    expect(r.json.data.status).toBe('CONFIRMED');
    expect(r.json.data.enrollment.enrollmentCode).toMatch(/^AW\d{2}-[0-9A-Z]{6}$/);
    const e = await db().enrollment.findFirstOrThrow({ include: { invoice: true, notifications: true } });
    expect(e.amountPaise).toBe(149_900);
    expect(e.invoice?.kind).toBe('RECEIPT');
    expect(e.notifications.map((n) => n.channel).sort()).toEqual(['WHATSAPP']);
    expect(await db().lead.findFirst()).toMatchObject({ status: 'CONVERTED' });
    // status endpoint (token in header) shows the same
    const s = await body(
      await status(req('/api/payments/status', { headers: { 'x-checkout-token': token } }), ctx()),
    );
    expect(s.json.data.status).toBe('CONFIRMED');
  });
  it('rejects a forged signature and does not enroll', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    const p = rzp.pay(o.razorpayOrderId);
    const r = await verify(
      req('/api/payments/verify', {
        body: {
          checkoutToken: token,
          razorpay_order_id: o.razorpayOrderId,
          razorpay_payment_id: p.id,
          razorpay_signature: 'a'.repeat(64),
        },
      }),
      ctx(),
    );
    expect(r.status).toBe(422);
    expect(await db().enrollment.count()).toBe(0);
    expect(await db().auditLog.count({ where: { action: 'PAYMENT_SIGNATURE_INVALID' } })).toBe(1);
  });
  it('rejects a valid payment from another checkout (cannot reuse someone else’s order)', async () => {
    await seedBatch();
    const a = await startCheckout();
    const b = await startCheckout();
    const oa = (await order(a.token)).json.data;
    await order(b.token);
    const p = rzp.pay(oa.razorpayOrderId);
    const r = await verify(
      req('/api/payments/verify', {
        body: {
          checkoutToken: b.token,
          razorpay_order_id: oa.razorpayOrderId,
          razorpay_payment_id: p.id,
          razorpay_signature: checkoutSignature(oa.razorpayOrderId, p.id),
        },
      }),
      ctx(),
    );
    expect(r.status).toBe(404);
    expect(await db().enrollment.count()).toBe(0);
  });
  it('flags an amount mismatch for review instead of enrolling', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    const p = rzp.pay(o.razorpayOrderId, { amount: 100 });
    const r = await body(
      await verify(
        req('/api/payments/verify', {
          body: {
            checkoutToken: token,
            razorpay_order_id: o.razorpayOrderId,
            razorpay_payment_id: p.id,
            razorpay_signature: checkoutSignature(o.razorpayOrderId, p.id),
          },
        }),
        ctx(),
      ),
    );
    expect(r.json.data.status).toBe('REVIEW');
    expect(await db().enrollment.count()).toBe(0);
    expect(await db().order.findFirst()).toMatchObject({
      status: 'NEEDS_REVIEW',
      reviewReason: 'AMOUNT_MISMATCH',
    });
  });
  it('shows PENDING (not a fake success) while the payment is only authorized and capture fails', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    const p = rzp.pay(o.razorpayOrderId, { status: 'created' });
    const r = await body(
      await verify(
        req('/api/payments/verify', {
          body: {
            checkoutToken: token,
            razorpay_order_id: o.razorpayOrderId,
            razorpay_payment_id: p.id,
            razorpay_signature: checkoutSignature(o.razorpayOrderId, p.id),
          },
        }),
        ctx(),
      ),
    );
    expect(r.json.data.status).toBe('PENDING');
    expect(await db().enrollment.count()).toBe(0);
  });
});

describe('webhooks', () => {
  it('rejects bad signatures', async () => {
    const raw = '{"event":"payment.captured"}';
    const r = await webhook(
      req('/api/webhooks/razorpay', { raw, headers: { 'x-razorpay-signature': 'f'.repeat(64) } }),
    );
    expect(r.status).toBe(400);
  });
  it('duplicate deliveries and callback+webhook races create exactly one enrollment', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    const p = rzp.pay(o.razorpayOrderId);
    const verifyCall = verify(
      req('/api/payments/verify', {
        body: {
          checkoutToken: token,
          razorpay_order_id: o.razorpayOrderId,
          razorpay_payment_id: p.id,
          razorpay_signature: checkoutSignature(o.razorpayOrderId, p.id),
        },
      }),
      ctx(),
    );
    const responses = await Promise.all([
      verifyCall,
      webhook(webhookEvent('payment.captured', p, 'evt_1')),
      webhook(webhookEvent('payment.captured', p, 'evt_1')), // exact redelivery
      webhook(webhookEvent('order.paid', p, 'evt_2')), // different event, same payment
    ]);
    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(await db().enrollment.count()).toBe(1);
    expect(await db().payment.count()).toBe(1);
    expect(await db().invoice.count()).toBe(1);
    expect(await db().notificationJob.count()).toBe(1);
    const again = await body(await webhook(webhookEvent('payment.captured', p, 'evt_1')));
    expect(again.json.outcome).toBe('duplicate');
  });
  it('out-of-order: a late payment.failed never downgrades a captured payment', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    const p = rzp.pay(o.razorpayOrderId);
    await webhook(webhookEvent('payment.captured', p, 'evt_c'));
    await webhook(webhookEvent('payment.failed', { ...p, status: 'failed' }, 'evt_f'));
    expect(await db().payment.findFirst()).toMatchObject({ status: 'CAPTURED' });
    expect(await db().order.findFirst()).toMatchObject({ status: 'PAID' });
    expect(await db().enrollment.count()).toBe(1);
  });
  it('ignores events for orders this app did not create', async () => {
    const r = await body(
      await webhook(
        webhookEvent(
          'payment.captured',
          { id: 'pay_XXXXXXXX', order_id: 'order_UNKNOWN1', amount: 1, currency: 'INR', status: 'captured' },
          'evt_x',
        ),
      ),
    );
    expect(r.json.outcome).toBe('ignored');
  });
});

describe('recovery & late payments', () => {
  it('reconciliation recovers a payment when the browser closed before the callback', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    rzp.pay(o.razorpayOrderId);
    await db().order.updateMany({ data: { createdAt: new Date(Date.now() - 5 * 60_000) } });
    const unauth = await reconcileCron(req('/api/cron/reconcile'));
    expect(unauth.status).toBe(401);
    const r = await body(
      await reconcileCron(
        req('/api/cron/reconcile', { headers: { authorization: 'Bearer ' + process.env.CRON_SECRET } }),
      ),
    );
    expect(r.json.summary.confirmed).toBe(1);
    expect(await db().enrollment.count()).toBe(1);
  });
  it('a closed/cancelled Razorpay window (order but no payment) reports NONE, never "verifying"', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    await order(token);
    const s = await body(
      await status(req('/api/payments/status', { headers: { 'x-checkout-token': token } }), ctx()),
    );
    expect(s.json.data.status).toBe('NONE');
  });
  it('status endpoint reconciles on demand (user refreshes the page)', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    rzp.pay(o.razorpayOrderId);
    const s = await body(
      await status(req('/api/payments/status', { headers: { 'x-checkout-token': token } }), ctx()),
    );
    expect(s.json.data.status).toBe('CONFIRMED');
  });
  it('late payment after the hold expired and the batch filled → NEEDS_REVIEW, never a silent move', async () => {
    await seedBatch({ total: 1, pro: 1 });
    const a = await startCheckout();
    const oa = (await order(a.token)).json.data;
    await db().seatReservation.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await runReconciliation();
    const b = await startCheckout();
    const ob = (await order(b.token)).json.data;
    const pb = rzp.pay(ob.razorpayOrderId);
    await webhook(webhookEvent('payment.captured', pb, 'evt_b'));
    const pa = rzp.pay(oa.razorpayOrderId); // A pays late
    await webhook(webhookEvent('payment.captured', pa, 'evt_a'));
    expect(await db().enrollment.count()).toBe(1);
    const orderA = await db().order.findFirstOrThrow({ where: { razorpayOrderId: oa.razorpayOrderId } });
    expect(orderA).toMatchObject({ status: 'NEEDS_REVIEW', reviewReason: 'NO_SEAT_LATE_PAYMENT' });
    const sa = await body(
      await status(req('/api/payments/status', { headers: { 'x-checkout-token': a.token } }), ctx()),
    );
    expect(sa.json.data.status).toBe('REVIEW');
  });
  it('late payment with seats still free is honoured', async () => {
    await seedBatch();
    const a = await startCheckout();
    const oa = (await order(a.token)).json.data;
    await db().seatReservation.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    await runReconciliation();
    await webhook(webhookEvent('payment.captured', rzp.pay(oa.razorpayOrderId), 'evt_late'));
    expect(await db().enrollment.count()).toBe(1);
  });
  it('counts students who joined offline before the website, per plan, and keeps selling normally after', async () => {
    const batch = await seedBatch({ total: 100, pro: 25 });
    await db().batch.update({ where: { id: batch.id }, data: { priorBasicSold: 23, priorProSold: 7 } });
    memoryKV().clear();
    let r = await body(await availability(req('/api/availability'), ctx()));
    expect(r.json.data).toMatchObject({
      filled: 30,
      basicJoined: 23,
      proJoined: 7,
      totalCapacity: 100,
      proRemaining: 18,
      basicAvailable: true,
    });

    // A normal purchase afterwards still works and adds one on top.
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    await webhook(webhookEvent('payment.captured', rzp.pay(o.razorpayOrderId), 'evt_prior'));
    memoryKV().clear();
    r = await body(await availability(req('/api/availability'), ctx()));
    expect(r.json.data).toMatchObject({ filled: 31, basicJoined: 24, proJoined: 7 });

    // Offline sales fill real seats: nothing is left to sell once they use up the batch.
    await db().batch.update({ where: { id: batch.id }, data: { priorBasicSold: 93 } });
    memoryKV().clear();
    r = await body(await availability(req('/api/availability'), ctx()));
    expect(r.json.data).toMatchObject({ basicAvailable: false, proAvailable: false });
  });

  it('public availability counts only confirmed seats and never exposes personal data', async () => {
    await seedBatch();
    const { token } = await startCheckout();
    const o = (await order(token)).json.data;
    await webhook(webhookEvent('payment.captured', rzp.pay(o.razorpayOrderId), 'evt_av'));
    memoryKV().clear();
    const r = await body(await availability(req('/api/availability'), ctx()));
    expect(r.json.data).toMatchObject({ filled: 1, totalCapacity: 200 });
    expect(JSON.stringify(r.json)).not.toMatch(/@|98\d{8}/);
  });
});
