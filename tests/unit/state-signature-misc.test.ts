import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { canTransition, mapRazorpayPaymentStatus } from '@/features/enrollments/state';
import { verifyPaymentSignature, verifyWebhookSignature } from '@/lib/razorpay/signature';
import { buildInvoiceSnapshot, financialYear } from '@/features/invoices/snapshot';
import { DEFAULT_SITE_CONTENT, mergeSiteContent, siteContentSchema } from '@/features/content/schema';
import { enrollmentFormSchema, createOrderRequestSchema } from '@/validations/checkout';
import { toCsv } from '@/features/admin/queries';
import { backoffMs } from '@/features/notifications/process';
import { hasPermission } from '@/lib/auth/permissions';
import { cdnImage } from '@/lib/media/image-url';
import { youtubeEmbed } from '@/components/shared/VideoEmbed';

describe('state machines', () => {
  it('payments only move forward (captured can never become failed)', () => {
    expect(canTransition('payment', 'CREATED', 'CAPTURED')).toBe(true);
    expect(canTransition('payment', 'FAILED', 'CAPTURED')).toBe(true);
    expect(canTransition('payment', 'CAPTURED', 'FAILED')).toBe(false);
    expect(canTransition('payment', 'REFUNDED', 'CAPTURED')).toBe(false);
  });
  it('orders: paid is terminal; late payment can revive expired', () => {
    expect(canTransition('order', 'PAID', 'FAILED')).toBe(false);
    expect(canTransition('order', 'EXPIRED', 'PAID')).toBe(true);
    expect(canTransition('order', 'CREATED', 'CREATED')).toBe(false);
  });
  it('reservations convert once', () => {
    expect(canTransition('reservation', 'ACTIVE', 'CONVERTED')).toBe(true);
    expect(canTransition('reservation', 'CONVERTED', 'EXPIRED')).toBe(false);
  });
  it('maps Razorpay statuses', () => {
    expect(mapRazorpayPaymentStatus('captured')).toBe('CAPTURED');
    expect(mapRazorpayPaymentStatus('weird')).toBeNull();
  });
});

describe('Razorpay signatures', () => {
  const secret = 'shh';
  const sig = createHmac('sha256', secret).update('order_ABC123|pay_XYZ789').digest('hex');
  it('accepts a valid checkout signature', () => {
    expect(
      verifyPaymentSignature({
        orderId: 'order_ABC123',
        paymentId: 'pay_XYZ789',
        signature: sig,
        keySecret: secret,
      }),
    ).toBe(true);
  });
  it('rejects a signature made for a different order (order swap attack)', () => {
    expect(
      verifyPaymentSignature({
        orderId: 'order_OTHER1',
        paymentId: 'pay_XYZ789',
        signature: sig,
        keySecret: secret,
      }),
    ).toBe(false);
  });
  it('rejects malformed signatures', () => {
    expect(
      verifyPaymentSignature({
        orderId: 'order_ABC123',
        paymentId: 'pay_XYZ789',
        signature: 'nope',
        keySecret: secret,
      }),
    ).toBe(false);
  });
  it('verifies webhooks against the exact raw body', () => {
    const body = '{"event":"payment.captured","payload":{}}';
    const s = createHmac('sha256', 'wh').update(body).digest('hex');
    expect(verifyWebhookSignature(body, s, 'wh')).toBe(true);
    expect(verifyWebhookSignature(body + ' ', s, 'wh')).toBe(false);
    expect(verifyWebhookSignature(body, null, 'wh')).toBe(false);
  });
});

describe('invoices', () => {
  it('uses the Indian financial year in IST', () => {
    expect(financialYear(new Date('2026-12-08T00:00:00Z'))).toBe('2026-27');
    expect(financialYear(new Date('2027-03-31T18:30:00Z'))).toBe('2027-28'); // 00:00 IST, 1 Apr 2027
    expect(financialYear(new Date('2027-03-31T18:29:00Z'))).toBe('2026-27'); // 23:59 IST, 31 Mar 2027
  });
  const params = {
    number: 'AW/2026-27/00001',
    issuedAt: new Date('2026-12-08T06:00:00Z'),
    buyer: { name: 'Pooja', email: 'p@example.com', phone: '9876543210' },
    item: { description: 'Basic', amountPaise: 149_900 },
    payment: { razorpayPaymentId: 'pay_1', razorpayOrderId: 'order_1', method: 'upi' },
    enrollmentCode: 'AW26-ABCDEF',
  };
  it('issues a plain receipt (no GST) unless GST is fully configured — never invents tax', () => {
    const s = buildInvoiceSnapshot({ ...params, content: DEFAULT_SITE_CONTENT });
    expect(s.kind).toBe('RECEIPT');
    expect(s.tax).toBeNull();
    expect(s.seller.gstin).toBeNull();
    expect(s.totalPaise).toBe(149_900);
  });
  it('splits inclusive GST into CGST/SGST that add up exactly', () => {
    const content = mergeSiteContent(DEFAULT_SITE_CONTENT, {
      business: { gstin: '27AAAAA0000A1Z5' },
      tax: { gstRegistered: true, gstRatePercent: 18, sacCode: '999293' },
    });
    const s = buildInvoiceSnapshot({ ...params, content });
    expect(s.kind).toBe('TAX_INVOICE');
    expect(s.tax!.taxablePaise + s.tax!.cgstPaise + s.tax!.sgstPaise).toBe(149_900);
    expect(s.tax!.taxablePaise).toBe(127_034);
  });
});

describe('validation', () => {
  const ok = {
    plan: 'BASIC',
    name: 'Pooja Sharma',
    phone: '98765 43210',
    email: 'Pooja@Gmail.com ',
    marketingConsent: false,
    termsAccepted: true,
  };
  it('normalises valid input', () => {
    expect(enrollmentFormSchema.parse(ok)).toMatchObject({ phone: '9876543210', email: 'pooja@gmail.com' });
  });
  it('requires explicit terms acceptance; marketing consent defaults to false', () => {
    expect(enrollmentFormSchema.safeParse({ ...ok, termsAccepted: false }).success).toBe(false);
    const { marketingConsent: _m, ...noConsent } = ok;
    expect(enrollmentFormSchema.parse(noConsent).marketingConsent).toBe(false);
  });
  it('rejects bad names, emails, phones and plans', () => {
    expect(enrollmentFormSchema.safeParse({ ...ok, name: '<script>' }).success).toBe(false);
    expect(enrollmentFormSchema.safeParse({ ...ok, email: 'nope' }).success).toBe(false);
    expect(enrollmentFormSchema.safeParse({ ...ok, phone: '12345' }).success).toBe(false);
    expect(enrollmentFormSchema.safeParse({ ...ok, plan: 'GOLD' }).success).toBe(false);
  });
  it('create-order requests cannot carry an amount (it is stripped)', () => {
    const parsed = createOrderRequestSchema.parse({
      checkoutToken: 'a'.repeat(43),
      idempotencyKey: 'k'.repeat(20),
      amountPaise: 1,
    }) as Record<string, unknown>;
    expect(parsed.amountPaise).toBeUndefined();
  });
  it('site content rejects an invalid GSTIN', () => {
    expect(siteContentSchema.safeParse({ business: { gstin: 'ABC' } }).success).toBe(false);
  });
});

describe('misc security helpers', () => {
  it('CSV export neutralises formula injection', () => {
    const csv = toCsv(['a'], [['=HYPERLINK("http://x")'], ['+1'], ['ok, "quoted"']]);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).toContain("'+1");
    expect(csv).toContain('"ok, ""quoted"""');
  });
  it('notification backoff grows and is capped', () => {
    expect(backoffMs(1)).toBeGreaterThanOrEqual(48_000);
    expect(backoffMs(3)).toBeGreaterThan(backoffMs(1));
    expect(backoffMs(30)).toBeLessThanOrEqual(6 * 3600_000 * 1.2);
  });
  it('role permissions follow least privilege', () => {
    expect(hasPermission('VIEWER', 'students:view')).toBe(false);
    expect(hasPermission('SUPPORT', 'refunds:create')).toBe(false);
    expect(hasPermission('ADMIN', 'refunds:create')).toBe(false);
    expect(hasPermission('OWNER', 'refunds:create')).toBe(true);
    expect(hasPermission('ADMIN', 'data:export')).toBe(true);
  });
  it('builds CDN and privacy-enhanced video URLs', () => {
    expect(cdnImage('https://res.cloudinary.com/demo/image/upload/v1/a.jpg', 200)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_400/v1/a.jpg',
    );
    expect(cdnImage('https://example.com/a.jpg', 200)).toBe('https://example.com/a.jpg');
    expect(youtubeEmbed('https://youtu.be/dQw4w9WgXcQ')).toContain('youtube-nocookie.com/embed/dQw4w9WgXcQ');
    expect(youtubeEmbed('https://www.youtube.com/shorts/abcdefghijk')).toContain('/embed/abcdefghijk');
    expect(youtubeEmbed('https://evil.example/watch?v=x')).toBeNull();
  });
});
