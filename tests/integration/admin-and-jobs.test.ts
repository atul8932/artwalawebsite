/** Admin auth/authorization, refunds, notifications and content caching — real PostgreSQL, mocked Razorpay/Resend. */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// next/headers needs a live Next.js request; give the session code a simple cookie jar instead.
const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));

import { db } from '@/lib/database/prisma';
import { memoryKV, __setKV } from '@/lib/redis';
import { hashPassword } from '@/lib/auth/password';
import { body, checkoutSignature, ctx, nextPhone, req, resetDb, seedBatch } from '../helpers/db';
import { installFakeRazorpay } from '../helpers/fake-razorpay';
import { POST as login } from '@/app/api/admin/auth/login/route';
import { POST as logout } from '@/app/api/admin/auth/logout/route';
import { GET as dashboard } from '@/app/api/admin/dashboard/route';
import { GET as students } from '@/app/api/admin/students/route';
import { GET as leadsApi } from '@/app/api/admin/leads/route';
import { POST as refunds } from '@/app/api/admin/refunds/route';
import { POST as manualEnroll } from '@/app/api/admin/enrollments/manual/route';
import { POST as securitySettings } from '@/app/api/admin/security-settings/route';
import { setMfaEnforced } from '@/lib/auth/mfa-policy';
import { PATCH as contentPatch } from '@/app/api/admin/content/route';
import { POST as batchesPost } from '@/app/api/admin/batches/route';
import { POST as leads } from '@/app/api/leads/route';
import { POST as session } from '@/app/api/checkout/session/route';
import { POST as createOrder } from '@/app/api/payments/create-order/route';
import { POST as verify } from '@/app/api/payments/verify/route';
import { processNotificationJobs } from '@/features/notifications/process';
import { getSiteContent } from '@/features/content/service';
import { __resetEnvCache } from '@/config/env';

let rzp: ReturnType<typeof installFakeRazorpay>;
beforeAll(() => {
  rzp = installFakeRazorpay();
});
afterAll(() => rzp.restore());
beforeEach(async () => {
  jar.clear();
  memoryKV().clear();
  __setKV(memoryKV());
  await resetDb();
});

async function makeAdmin(
  role: 'OWNER' | 'ADMIN' | 'SUPPORT' | 'VIEWER',
  email = role.toLowerCase() + '@artwala.test',
) {
  await db().adminUser.create({
    data: { email, name: role, role, passwordHash: await hashPassword('correct horse battery') },
  });
  const r = await login(
    req('/api/admin/auth/login', { body: { email, password: 'correct horse battery' } }),
    ctx(),
  );
  expect(r.status).toBe(200);
}

async function paidEnrollment() {
  const phone = nextPhone();
  const l = await body(
    await leads(
      req('/api/leads', {
        body: { plan: 'BASIC', name: 'Ravi', phone, email: `r${phone}@example.com`, termsAccepted: true },
      }),
      ctx(),
    ),
  );
  const s = await body(
    await session(
      req('/api/checkout/session', { body: { leadToken: l.json.data.leadToken, plan: 'BASIC' } }),
      ctx(),
    ),
  );
  const token = s.json.data.checkoutToken;
  const o = (
    await body(
      await createOrder(
        req('/api/payments/create-order', {
          body: { checkoutToken: token, idempotencyKey: crypto.randomUUID() },
        }),
        ctx(),
      ),
    )
  ).json.data;
  const p = rzp.pay(o.razorpayOrderId);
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
  );
  return db().payment.findFirstOrThrow({ where: { razorpayPaymentId: p.id } });
}

describe('admin authentication', () => {
  it('blocks every admin API without a session', async () => {
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(401);
    expect((await students(req('/api/admin/students'), ctx())).status).toBe(401);
    expect((await refunds(req('/api/admin/refunds', { body: {} }), ctx())).status).toBe(401);
  });
  it('uses a generic error for wrong email or password and locks after repeated failures', async () => {
    await db().adminUser.create({
      data: {
        email: 'x@artwala.test',
        name: 'x',
        role: 'OWNER',
        passwordHash: await hashPassword('correct horse battery'),
      },
    });
    const wrongUser = await body(
      await login(
        req('/api/admin/auth/login', { body: { email: 'nobody@artwala.test', password: 'whatever12345' } }),
        ctx(),
      ),
    );
    const wrongPass = await body(
      await login(
        req('/api/admin/auth/login', { body: { email: 'x@artwala.test', password: 'whatever12345' } }),
        ctx(),
      ),
    );
    expect(wrongUser.json.error.message).toBe(wrongPass.json.error.message);
    for (let i = 0; i < 5; i++)
      await login(
        req('/api/admin/auth/login', { body: { email: 'x@artwala.test', password: 'bad-password-' + i } }),
        ctx(),
      );
    const locked = await body(
      await login(
        req('/api/admin/auth/login', {
          body: { email: 'x@artwala.test', password: 'correct horse battery' },
        }),
        ctx(),
      ),
    );
    expect([403, 429]).toContain(locked.status);
  });
  it('stores only a hash of the session token, and logout revokes it', async () => {
    await makeAdmin('OWNER');
    const token = [...jar.values()][0]!;
    const row = await db().adminSession.findFirstOrThrow();
    expect(row.tokenHash).not.toBe(token);
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(200);
    await logout(req('/api/admin/auth/logout', { body: {} }), ctx());
    expect(await db().adminSession.count()).toBe(0);
    jar.set('aw_admin', token); // replaying the old cookie
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(401);
  });
  it('requires MFA for privileged roles when enforced', async () => {
    process.env.ADMIN_REQUIRE_MFA = 'true';
    __resetEnvCache();
    try {
      await makeAdmin('ADMIN');
      const r = await body(await dashboard(req('/api/admin/dashboard'), ctx()));
      expect(r.status).toBe(403);
    } finally {
      process.env.ADMIN_REQUIRE_MFA = 'false';
      __resetEnvCache();
    }
  });
});

describe('authenticator (MFA) switch', () => {
  async function enrolledOwner() {
    process.env.ADMIN_REQUIRE_MFA = 'true';
    __resetEnvCache();
    await db().adminUser.create({
      data: {
        email: 'owner@artwala.test',
        name: 'Owner',
        role: 'OWNER',
        passwordHash: await hashPassword('correct horse battery'),
        mfaEnabled: true,
        mfaSecret: 'not-a-real-secret',
      },
    });
    return login(
      req('/api/admin/auth/login', {
        body: { email: 'owner@artwala.test', password: 'correct horse battery' },
      }),
      ctx(),
    );
  }
  afterEach(() => {
    process.env.ADMIN_REQUIRE_MFA = 'false';
    __resetEnvCache();
  });

  it('asks for the authenticator code by default, and skips it once the owner switches it off', async () => {
    const r = await body(await enrolledOwner());
    expect(r.json.data.next).toBe('mfa');
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(403);

    await setMfaEnforced(false, (await db().adminUser.findFirstOrThrow()).id);
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(200);
    const again = await body(
      await login(
        req('/api/admin/auth/login', {
          body: { email: 'owner@artwala.test', password: 'correct horse battery' },
        }),
        ctx(),
      ),
    );
    expect(again.json.data.next).toBe('dashboard');
    expect(await db().auditLog.count({ where: { action: 'ADMIN_MFA_SWITCHED_OFF' } })).toBe(1);

    await setMfaEnforced(true, (await db().adminUser.findFirstOrThrow()).id);
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(403);
  });

  it('only an OWNER can change it, and the change is audited', async () => {
    await makeAdmin('ADMIN');
    const denied = await securitySettings(
      req('/api/admin/security-settings', { body: { mfaEnforced: false } }),
      ctx(),
    );
    expect(denied.status).toBe(403);
    jar.clear();
    await makeAdmin('OWNER');
    const ok = await securitySettings(
      req('/api/admin/security-settings', { body: { mfaEnforced: false } }),
      ctx(),
    );
    expect(ok.status).toBe(200);
    expect(await db().auditLog.count({ where: { action: 'ADMIN_MFA_SWITCHED_OFF' } })).toBe(1);
  });
});

describe('role-based access control', () => {
  it('VIEWER sees aggregates but no personal data', async () => {
    await seedBatch();
    await makeAdmin('VIEWER');
    expect((await dashboard(req('/api/admin/dashboard'), ctx())).status).toBe(200);
    expect((await students(req('/api/admin/students'), ctx())).status).toBe(403);
    expect((await leadsApi(req('/api/admin/leads'), ctx())).status).toBe(403);
  });
  it('SUPPORT can view students but cannot export or refund', async () => {
    await seedBatch();
    await makeAdmin('SUPPORT');
    expect((await students(req('/api/admin/students'), ctx())).status).toBe(200);
    expect((await students(req('/api/admin/students?format=csv'), ctx())).status).toBe(403);
    expect(
      (
        await refunds(
          req('/api/admin/refunds', {
            body: {
              paymentId: crypto.randomUUID(),
              amountPaise: 100,
              reason: 'test reason',
              confirm: 'REFUND',
            },
          }),
          ctx(),
        )
      ).status,
    ).toBe(403);
  });
  it('ADMIN can export CSV (audited) but cannot refund', async () => {
    await seedBatch();
    await paidEnrollment();
    await makeAdmin('ADMIN');
    const csv = await students(req('/api/admin/students?format=csv'), ctx());
    expect(csv.headers.get('content-type')).toContain('text/csv');
    expect(await csv.text()).toContain('Ravi');
    expect(await db().auditLog.count({ where: { action: 'EXPORT_STUDENTS' } })).toBe(1);
    expect((await refunds(req('/api/admin/refunds', { body: {} }), ctx())).status).toBe(403);
  });
  it('mutations require same-origin requests (CSRF)', async () => {
    await seedBatch();
    await makeAdmin('OWNER');
    const r = await contentPatch(
      req('/api/admin/content', {
        method: 'PATCH',
        body: { stats: { studentsTaught: 1 } },
        headers: { origin: 'https://evil.example' },
      }),
      ctx(),
    );
    expect(r.status).toBe(403);
  });
});

describe('refunds', () => {
  it('OWNER refund needs explicit confirmation, cannot exceed the payment, and is audited', async () => {
    await seedBatch();
    const payment = await paidEnrollment();
    await makeAdmin('OWNER');
    const noConfirm = await refunds(
      req('/api/admin/refunds', {
        body: { paymentId: payment.id, amountPaise: 149_900, reason: 'Customer request' },
      }),
      ctx(),
    );
    expect(noConfirm.status).toBe(422);
    const tooMuch = await refunds(
      req('/api/admin/refunds', {
        body: { paymentId: payment.id, amountPaise: 999_900, reason: 'Customer request', confirm: 'REFUND' },
      }),
      ctx(),
    );
    expect(tooMuch.status).toBe(422);
    const ok = await body(
      await refunds(
        req('/api/admin/refunds', {
          body: {
            paymentId: payment.id,
            amountPaise: 149_900,
            reason: 'Customer request',
            confirm: 'REFUND',
          },
        }),
        ctx(),
      ),
    );
    expect(ok.status).toBe(201);
    expect(await db().payment.findUniqueOrThrow({ where: { id: payment.id } })).toMatchObject({
      status: 'REFUNDED',
    });
    expect(await db().enrollment.findFirstOrThrow()).toMatchObject({ status: 'REFUNDED' });
    expect(await db().auditLog.count({ where: { action: 'REFUND_REQUESTED' } })).toBe(1);
  });
});

describe('notifications', () => {
  it('retries with backoff when the provider is not configured, without touching the enrollment', async () => {
    await seedBatch();
    await paidEnrollment();
    const r = await processNotificationJobs();
    expect(r.claimed).toBe(1);
    const jobs = await db().notificationJob.findMany();
    expect(jobs.every((j) => j.status === 'FAILED' && j.nextAttemptAt > new Date())).toBe(true);
    expect(await db().enrollment.findFirstOrThrow()).toMatchObject({ status: 'CONFIRMED' });
  });
  it('never creates or sends an email job: confirmations go out on WhatsApp only', async () => {
    await seedBatch();
    await paidEnrollment();
    process.env.RESEND_API_KEY = 're_test';
    process.env.EMAIL_FROM = 'Artwala <hello@artwala.test>';
    __resetEnvCache();
    const realFetch = globalThis.fetch;
    const emailCalls: string[] = [];
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url.startsWith('https://api.resend.com')) emailCalls.push(url);
      return realFetch(input, init);
    });
    try {
      await processNotificationJobs();
      expect(emailCalls).toHaveLength(0);
      expect(await db().notificationJob.count({ where: { channel: 'EMAIL' } })).toBe(0);
    } finally {
      spy.mockRestore();
      delete process.env.RESEND_API_KEY;
      delete process.env.EMAIL_FROM;
      __resetEnvCache();
    }
  });
});

describe('manual enrollment', () => {
  const form = (batchId: string, over: Record<string, unknown> = {}) => ({
    name: 'Offline Student',
    phone: '98765 12345',
    email: 'offline@example.com',
    batchId,
    plan: 'BASIC',
    amountRupees: 1499,
    method: 'UPI',
    reference: 'UTR123456',
    note: 'Paid by UPI to owner',
    sendWhatsApp: false,
    confirm: 'ENROLL',
    ...over,
  });

  it('OWNER records an offline payment, enrolls the student with a receipt, and it is audited', async () => {
    const batch = await seedBatch();
    await makeAdmin('OWNER');
    const r = await body(
      await manualEnroll(req('/api/admin/enrollments/manual', { body: form(batch.id) }), ctx()),
    );
    expect(r.status).toBe(201);
    const e = await db().enrollment.findFirstOrThrow({
      include: { payment: true, invoice: true, student: true },
    });
    expect(e).toMatchObject({ status: 'CONFIRMED', amountPaise: 149_900 });
    expect(e.student.phone).toBe('9876512345');
    expect(e.payment).toMatchObject({ status: 'CAPTURED', method: 'MANUAL_UPI' });
    expect(e.payment.razorpayPaymentId.startsWith('manual_')).toBe(true);
    expect(e.invoice).not.toBeNull();
    expect(await db().auditLog.count({ where: { action: 'ENROLLMENT_MANUAL_CREATED' } })).toBe(1);
    expect(await db().notificationJob.count()).toBe(0); // sendWhatsApp=false
  });

  it('rejects non-owners, a missing ENROLL confirmation, duplicates and full batches', async () => {
    const batch = await seedBatch({ total: 1, pro: 1 });
    await makeAdmin('ADMIN');
    expect(
      (await manualEnroll(req('/api/admin/enrollments/manual', { body: form(batch.id) }), ctx())).status,
    ).toBe(403);
    jar.clear();
    await makeAdmin('OWNER', 'owner2@artwala.test');
    expect(
      (
        await manualEnroll(
          req('/api/admin/enrollments/manual', { body: form(batch.id, { confirm: 'yes' }) }),
          ctx(),
        )
      ).status,
    ).toBe(422);
    expect(
      (await manualEnroll(req('/api/admin/enrollments/manual', { body: form(batch.id) }), ctx())).status,
    ).toBe(201);
    // same phone again → already enrolled (also capacity is now full)
    expect(
      (await manualEnroll(req('/api/admin/enrollments/manual', { body: form(batch.id) }), ctx())).status,
    ).toBe(409);
    expect(
      (
        await manualEnroll(
          req('/api/admin/enrollments/manual', { body: form(batch.id, { phone: '9123456780' }) }),
          ctx(),
        )
      ).status,
    ).toBe(409);
    expect(await db().enrollment.count()).toBe(1);
  });

  it('a manual payment cannot be refunded through Razorpay', async () => {
    const batch = await seedBatch();
    await makeAdmin('OWNER');
    await manualEnroll(req('/api/admin/enrollments/manual', { body: form(batch.id) }), ctx());
    const payment = await db().payment.findFirstOrThrow();
    const r = await refunds(
      req('/api/admin/refunds', {
        body: { paymentId: payment.id, amountPaise: 149_900, reason: 'Customer request', confirm: 'REFUND' },
      }),
      ctx(),
    );
    expect(r.status).toBe(422);
    expect(await db().refund.count()).toBe(0);
  });
});

describe('content & batch management', () => {
  it('content updates invalidate the cache immediately (no redeploy)', async () => {
    await seedBatch();
    await makeAdmin('ADMIN');
    expect((await getSiteContent()).stats.studentsTaught).toBe(2000);
    const r = await contentPatch(
      req('/api/admin/content', { method: 'PATCH', body: { stats: { studentsTaught: 2150 } } }),
      ctx(),
    );
    expect(r.status).toBe(200);
    expect((await getSiteContent()).stats.studentsTaught).toBe(2150);
  });
  it('rejects unknown content fields (mass assignment) and invalid values', async () => {
    await seedBatch();
    await makeAdmin('ADMIN');
    expect(
      (await contentPatch(req('/api/admin/content', { method: 'PATCH', body: { isAdmin: true } }), ctx()))
        .status,
    ).toBe(422);
    expect(
      (
        await contentPatch(
          req('/api/admin/content', { method: 'PATCH', body: { business: { gstin: 'NOT-A-GSTIN' } } }),
          ctx(),
        )
      ).status,
    ).toBe(422);
  });
  it('validates batch configuration', async () => {
    await seedBatch();
    await makeAdmin('ADMIN');
    const now = Date.now();
    const bad = {
      number: 2,
      name: null,
      showNumber: false,
      status: 'DRAFT',
      enrollmentOpensAt: new Date(now).toISOString(),
      enrollmentClosesAt: new Date(now + 86_400_000).toISOString(),
      startsAt: new Date(now + 2 * 86_400_000).toISOString(),
      endsAt: null,
      totalCapacity: 10,
      proCapacity: 20,
      proCountsTowardTotal: true,
      basicActive: true,
      proActive: true,
      accessDays: 90,
      reservationMinutes: 20,
      pricing: {
        basicLaunch: 1499,
        basicRegular: 1999,
        basicFounding: null,
        foundingSeats: null,
        launchEndsAt: null,
        pro: 3999,
      },
    };
    expect((await batchesPost(req('/api/admin/batches', { body: bad }), ctx())).status).toBe(422);
    const good = await body(
      await batchesPost(req('/api/admin/batches', { body: { ...bad, proCapacity: 5 } }), ctx()),
    );
    expect(good.status).toBe(201);
    expect(await db().pricingRule.count({ where: { batchId: good.json.data.id } })).toBe(3);
  });
});
