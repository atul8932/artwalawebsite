import { afterEach, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { proxy } from '@/proxy';

const get = (path: string) => proxy(new NextRequest('https://artwalaacademy.com' + path));

describe('proxy / maintenance mode', () => {
  afterEach(() => {
    delete process.env.MAINTENANCE_MODE;
  });

  it('does nothing special when maintenance mode is off', () => {
    const r = get('/contact');
    expect(r.status).toBe(200);
    expect(r.headers.get('x-middleware-rewrite')).toBeNull();
  });

  it('rewrites public pages to /maintenance with 503 and refuses new checkouts', async () => {
    process.env.MAINTENANCE_MODE = 'true';
    const page = get('/');
    expect(page.status).toBe(503);
    expect(page.headers.get('x-middleware-rewrite')).toContain('/maintenance');
    expect(page.headers.get('retry-after')).toBe('600');
    const checkout = get('/api/payments/create-order');
    expect(checkout.status).toBe(503);
    expect((await checkout.json()).error.code).toBe('MAINTENANCE');
  });

  it('keeps admin, webhooks, cron, verification and status working during maintenance', () => {
    process.env.MAINTENANCE_MODE = 'true';
    for (const p of [
      '/api/webhooks/razorpay',
      '/api/cron/reconcile',
      '/api/payments/verify',
      '/api/payments/status',
    ]) {
      const r = get(p);
      expect(r.status, p).toBe(200);
      expect(r.headers.get('x-middleware-rewrite'), p).toBeNull();
    }
    expect(get('/admin/login').headers.get('x-middleware-rewrite')).toBeNull();
  });
});
