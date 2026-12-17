import 'server-only';
import { z } from 'zod';
import { db } from '@/lib/database/prisma';
import { availabilityFor, batchLabel, loadSeatUsage } from '@/features/batches/service';
import { istDayKey } from '@/utils/time';
import type { Prisma } from '@/generated/prisma/client';
import { razorpayMode } from '@/lib/razorpay/client';

/** Admin only shows data for the Razorpay mode this server runs in, so test payments never mix with live ones. */
const liveOrders = (): Prisma.OrderWhereInput => ({ livemode: razorpayMode() === 'live' });

export const listQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  status: z.string().trim().max(40).optional(),
  plan: z.enum(['BASIC', 'PRO']).optional(),
  batchId: z.string().uuid().optional(),
  consent: z.enum(['yes', 'no']).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(5).max(100).default(25),
  format: z.enum(['json', 'csv']).default('json'),
});
export type ListQuery = z.infer<typeof listQuerySchema>;

export function parseListQuery(
  sp: URLSearchParams | Record<string, string | string[] | undefined>,
): ListQuery {
  const obj =
    sp instanceof URLSearchParams
      ? Object.fromEntries(sp)
      : Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const clean = Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== ''));
  return listQuerySchema.parse(clean);
}

// ---------------- Dashboard ----------------

export async function dashboardStats() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * 86_400_000);
  const [
    revenue,
    refunds,
    payByStatus,
    enrByPlan,
    leads,
    converted,
    batches,
    recentEnrollments,
    reviewCount,
    deadNotifications,
    failedWebhooks,
    pendingProvisioning,
  ] = await Promise.all([
    db().payment.aggregate({
      where: { status: { in: ['CAPTURED', 'PARTIALLY_REFUNDED', 'REFUNDED'] }, order: liveOrders() },
      _sum: { amountPaise: true },
    }),
    db().refund.aggregate({
      where: { status: 'PROCESSED', payment: { order: liveOrders() } },
      _sum: { amountPaise: true },
      _count: { _all: true },
    }),
    db().payment.groupBy({ by: ['status'], where: { order: liveOrders() }, _count: { _all: true } }),
    db().enrollment.groupBy({
      by: ['plan'],
      where: { status: 'CONFIRMED', order: liveOrders() },
      _count: { _all: true },
    }),
    db().lead.count(),
    db().lead.count({ where: { status: 'CONVERTED' } }),
    db().batch.findMany({
      where: { status: { in: ['OPEN', 'CLOSED'] } },
      orderBy: { startsAt: 'desc' },
      take: 6,
    }),
    db().enrollment.findMany({
      where: { createdAt: { gte: since30 }, order: liveOrders() },
      select: { createdAt: true, amountPaise: true, plan: true },
    }),
    db().order.count({ where: { status: 'NEEDS_REVIEW', ...liveOrders() } }),
    db().notificationJob.count({ where: { status: 'DEAD' } }),
    db().webhookEvent.count({ where: { status: 'FAILED' } }),
    db().enrollment.count({
      where: {
        provisioningStatus: { in: ['PENDING', 'FAILED'] },
        status: 'CONFIRMED',
        order: liveOrders(),
      },
    }),
  ]);
  const pendingOrders = await db().order.count({
    where: {
      ...liveOrders(),
      status: { in: ['CREATED', 'ATTEMPTED'] },
      reservation: { status: 'ACTIVE', expiresAt: { gt: now } },
    },
  });
  const count = (s: string) => payByStatus.find((p) => p.status === s)?._count._all ?? 0;
  const enr = (p: 'BASIC' | 'PRO') => enrByPlan.find((e) => e.plan === p)?._count._all ?? 0;

  const revenueByBatch = await Promise.all(
    batches.map(async (b) => {
      const [sum, usage] = await Promise.all([
        db().enrollment.aggregate({
          where: { batchId: b.id, status: 'CONFIRMED', order: liveOrders() },
          _sum: { amountPaise: true },
          _count: { _all: true },
        }),
        loadSeatUsage(db(), b.id, now),
      ]);
      const a = availabilityFor(b, usage);
      return {
        batchId: b.id,
        label: b.number != null ? `Batch ${b.number}` : batchLabel(b),
        status: b.status,
        revenuePaise: sum._sum.amountPaise ?? 0,
        enrollments: sum._count._all,
        remaining: a.totalRemaining,
        proRemaining: a.proRemaining,
        reserved: usage.reserved.BASIC + usage.reserved.PRO,
      };
    }),
  );

  const daily = new Map<string, { enrollments: number; revenuePaise: number }>();
  for (let i = 29; i >= 0; i--)
    daily.set(istDayKey(new Date(now.getTime() - i * 86_400_000)), { enrollments: 0, revenuePaise: 0 });
  for (const e of recentEnrollments) {
    const d = daily.get(istDayKey(e.createdAt));
    if (d) {
      d.enrollments++;
      d.revenuePaise += e.amountPaise;
    }
  }
  const monthlyRows = await db().$queryRaw<{ month: string; enrollments: bigint; revenue: bigint }[]>`
    SELECT to_char(date_trunc('month', e."createdAt" AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM') AS month,
           count(*) AS enrollments, coalesce(sum(e."amountPaise"),0) AS revenue
    FROM "Enrollment" e JOIN "Order" o ON o.id = e."orderId"
    WHERE e."createdAt" > now() - interval '12 months' AND o."livemode" = ${razorpayMode() === 'live'}
    GROUP BY 1 ORDER BY 1`;

  return {
    grossRevenuePaise: revenue._sum.amountPaise ?? 0,
    refundedPaise: refunds._sum.amountPaise ?? 0,
    refundCount: refunds._count._all,
    netRevenuePaise: (revenue._sum.amountPaise ?? 0) - (refunds._sum.amountPaise ?? 0),
    payments: {
      successful: count('CAPTURED') + count('PARTIALLY_REFUNDED') + count('REFUNDED'),
      failed: count('FAILED'),
      pending: count('AUTHORIZED') + count('CREATED') + pendingOrders,
    },
    enrollments: { total: enr('BASIC') + enr('PRO'), basic: enr('BASIC'), pro: enr('PRO') },
    leads: { total: leads, converted, conversionRate: leads ? converted / leads : 0 },
    batches: revenueByBatch,
    daily: [...daily.entries()].map(([day, v]) => ({ day, ...v })),
    monthly: monthlyRows.map((r) => ({
      month: r.month,
      enrollments: Number(r.enrollments),
      revenuePaise: Number(r.revenue),
    })),
    alerts: { reviewCount, deadNotifications, failedWebhooks, pendingProvisioning },
  };
}

// ---------------- Students ----------------

export async function listStudents(q: ListQuery) {
  const where: Prisma.EnrollmentWhereInput = {
    order: liveOrders(),
    ...(q.plan ? { plan: q.plan } : {}),
    ...(q.batchId ? { batchId: q.batchId } : {}),
    ...(q.status ? { status: q.status as never } : {}),
    ...(q.q
      ? {
          OR: [
            { enrollmentCode: { contains: q.q, mode: 'insensitive' } },
            { student: { name: { contains: q.q, mode: 'insensitive' } } },
            { student: { email: { contains: q.q, mode: 'insensitive' } } },
            { student: { phone: { contains: q.q.replace(/\D/g, '') || q.q } } },
          ],
        }
      : {}),
  };
  const take = q.format === 'csv' ? 5000 : q.pageSize;
  const skip = q.format === 'csv' ? 0 : (q.page - 1) * q.pageSize;
  const [rows, total] = await Promise.all([
    db().enrollment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
      include: {
        student: true,
        batch: { select: { number: true, name: true, showNumber: true, startsAt: true } },
        payment: { select: { razorpayPaymentId: true, status: true, method: true } },
        invoice: { select: { number: true } },
        notifications: {
          select: { id: true, channel: true, status: true, lastError: true, sentAt: true, deliveredAt: true },
        },
      },
    }),
    db().enrollment.count({ where }),
  ]);
  return { rows, total, page: q.page, pageSize: q.pageSize };
}

export async function studentDetail(studentId: string) {
  return db().student.findUnique({
    where: { id: studentId },
    include: {
      enrollments: {
        include: { batch: true, payment: { include: { refunds: true } }, invoice: true, notifications: true },
        orderBy: { createdAt: 'desc' },
      },
      leads: { orderBy: { createdAt: 'desc' }, take: 10 },
      consents: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });
}

// ---------------- Leads ----------------

export async function listLeads(q: ListQuery) {
  const where: Prisma.LeadWhereInput = {
    ...(q.plan ? { plan: q.plan } : {}),
    ...(q.batchId ? { batchId: q.batchId } : {}),
    ...(q.status ? { status: q.status as never } : {}),
    ...(q.consent ? { marketingConsent: q.consent === 'yes' } : {}),
    ...(q.q
      ? {
          OR: [
            { name: { contains: q.q, mode: 'insensitive' } },
            { email: { contains: q.q, mode: 'insensitive' } },
            { phone: { contains: q.q.replace(/\D/g, '') || q.q } },
            { utmCampaign: { contains: q.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const take = q.format === 'csv' ? 5000 : q.pageSize;
  const skip = q.format === 'csv' ? 0 : (q.page - 1) * q.pageSize;
  const [rows, total, byStatus] = await Promise.all([
    db().lead.findMany({ where, orderBy: { createdAt: 'desc' }, take, skip }),
    db().lead.count({ where }),
    db().lead.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);
  return {
    rows,
    total,
    page: q.page,
    pageSize: q.pageSize,
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
  };
}

// ---------------- Payments ----------------

export async function listPayments(q: ListQuery) {
  const where: Prisma.OrderWhereInput = {
    ...liveOrders(),
    // Razorpay orders, plus payments recorded manually by an admin (cash / direct UPI / bank).
    AND: [
      {
        OR: [
          { razorpayOrderId: { not: null } },
          { payments: { some: { method: { startsWith: 'MANUAL_' } } } },
        ],
      },
    ],
    ...(q.status ? { status: q.status as never } : {}),
    ...(q.plan ? { plan: q.plan } : {}),
    ...(q.batchId ? { batchId: q.batchId } : {}),
    ...(q.q
      ? {
          OR: [
            { razorpayOrderId: { contains: q.q } },
            { payments: { some: { razorpayPaymentId: { contains: q.q } } } },
            { checkoutSession: { lead: { name: { contains: q.q, mode: 'insensitive' } } } },
            { checkoutSession: { lead: { phone: { contains: q.q.replace(/\D/g, '') || q.q } } } },
          ],
        }
      : {}),
  };
  const take = q.format === 'csv' ? 5000 : q.pageSize;
  const skip = q.format === 'csv' ? 0 : (q.page - 1) * q.pageSize;
  const [rows, total] = await Promise.all([
    db().order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
      include: {
        payments: { include: { refunds: true }, orderBy: { createdAt: 'desc' } },
        enrollment: { include: { invoice: true } },
        checkoutSession: { include: { lead: { select: { name: true, phone: true, email: true } } } },
        batch: { select: { number: true, name: true, showNumber: true } },
      },
    }),
    db().order.count({ where }),
  ]);
  return { rows, total, page: q.page, pageSize: q.pageSize };
}

// ---------------- CSV ----------------

export function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const cell = (v: unknown) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // CSV/formula injection guard
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [headers, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}
