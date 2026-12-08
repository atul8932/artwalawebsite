/**
 * REAL Razorpay Test Mode check (not mocked). Skipped unless RAZORPAY_TEST_KEY_ID / RAZORPAY_TEST_KEY_SECRET
 * are provided (use rzp_test_ keys only — never live keys). Verifies our client creates and fetches a real
 * order with the exact server-computed amount. Completing a payment needs the Razorpay test checkout UI;
 * do that manually with the test cards/UPI IDs in docs/RAZORPAY.md.
 */
import { describe, expect, it } from 'vitest';
import { __resetEnvCache } from '@/config/env';

const id = process.env.RAZORPAY_TEST_KEY_ID;
const secret = process.env.RAZORPAY_TEST_KEY_SECRET;
describe.skipIf(!id || !secret || !id.startsWith('rzp_test_'))('Razorpay Test Mode (live API)', () => {
  it('creates and fetches an order', async () => {
    process.env.RAZORPAY_KEY_ID = id;
    process.env.RAZORPAY_KEY_SECRET = secret;
    __resetEnvCache();
    const { razorpay } = await import('@/lib/razorpay/client');
    const o = await razorpay.createOrder({
      amountPaise: 149_900,
      receipt: 'ci_' + Date.now(),
      notes: { test: 'ci' },
    });
    expect(o.id).toMatch(/^order_/);
    expect(o.amount).toBe(149_900);
    const fetched = await razorpay.fetchOrder(o.id);
    expect(fetched.status).toBe('created');
  });
});
