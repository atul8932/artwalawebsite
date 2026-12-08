import { db } from '@/lib/database/prisma';
import { NextRequest } from 'next/server';
import { createHmac } from 'node:crypto';

export async function resetDb() {
  const tables = await db().$queryRaw<
    { tablename: string }[]
  >`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db().$executeRawUnsafe(
    `TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(', ')} RESTART IDENTITY CASCADE`,
  );
}

export async function seedBatch(
  opts: {
    total?: number;
    pro?: number;
    founding?: number | null;
    closesInMs?: number;
    reservationMinutes?: number;
  } = {},
) {
  const course = await db().course.create({
    data: { slug: 'zero-se-realistic-portrait', title: 'Zero se Realistic Portrait', totalClasses: 45 },
  });
  await db().coursePlan.createMany({
    data: [
      { courseId: course.id, code: 'BASIC', name: 'Basic' },
      { courseId: course.id, code: 'PRO', name: 'Pro' },
    ],
  });
  const close = new Date(Date.now() + (opts.closesInMs ?? 3 * 86_400_000));
  const batch = await db().batch.create({
    data: {
      courseId: course.id,
      number: 1,
      status: 'OPEN',
      enrollmentOpensAt: new Date(Date.now() - 86_400_000),
      enrollmentClosesAt: close,
      startsAt: new Date(close.getTime() + 60_000),
      totalCapacity: opts.total ?? 200,
      proCapacity: opts.pro ?? 25,
      reservationMinutes: opts.reservationMinutes ?? 20,
    },
  });
  await db().pricingRule.createMany({
    data: [
      {
        batchId: batch.id,
        plan: 'BASIC',
        tier: 'LAUNCH',
        amountPaise: 149_900,
        compareAtPaise: 199_900,
        endsAt: close,
        priority: 1,
      },
      { batchId: batch.id, plan: 'BASIC', tier: 'REGULAR', amountPaise: 199_900, priority: 2 },
      { batchId: batch.id, plan: 'PRO', tier: 'REGULAR', amountPaise: 399_900, priority: 2 },
      ...(opts.founding
        ? [
            {
              batchId: batch.id,
              plan: 'BASIC' as const,
              tier: 'FOUNDING' as const,
              amountPaise: 99_900,
              seatLimit: opts.founding,
              priority: 0,
            },
          ]
        : []),
    ],
  });
  return batch;
}

export function req(
  path: string,
  init: { method?: string; body?: unknown; headers?: Record<string, string>; raw?: string } = {},
) {
  return new NextRequest('http://localhost:3000' + path, {
    method: init.method ?? (init.body !== undefined || init.raw !== undefined ? 'POST' : 'GET'),
    headers: {
      origin: 'http://localhost:3000',
      host: 'localhost:3000',
      'content-type': 'application/json',
      'x-forwarded-for': '203.0.113.' + Math.floor(Math.random() * 250),
      ...init.headers,
    },
    body: init.raw ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
  });
}
export const ctx = <P = Record<string, never>>(params?: P) => ({
  params: Promise.resolve((params ?? {}) as P),
});

export async function body<T = any>(res: Response): Promise<{ status: number; json: T }> {
  return { status: res.status, json: (await res.json()) as T };
}

export function checkoutSignature(orderId: string, paymentId: string) {
  return createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
}
export function webhookSignature(raw: string) {
  return createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!).update(raw).digest('hex');
}

let phoneSeq = 0;
export function nextPhone() {
  return '98' + String(76540000 + ++phoneSeq).padStart(8, '0');
}
