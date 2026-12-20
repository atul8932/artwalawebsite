import 'server-only';
import { z } from 'zod';
import { mediaUrlSchema } from '@/lib/media/url';
import { db } from '@/lib/database/prisma';
import { Errors } from '@/lib/http';
import { razorpay } from '@/lib/razorpay/client';
import { finalizeCapturedPayment } from '@/features/enrollments/finalize';
import { invalidateBatchCaches, COURSE_SLUG } from '@/features/batches/service';
import { invalidateContentCaches } from '@/features/content/service';
import { syncRefund } from '@/features/payments/webhook-service';
import { processNotificationJobs } from '@/features/notifications/process';
import { randomToken } from '@/lib/security/crypto';
import { isManualPaymentId } from '@/features/admin/manual-enrollment';
import type { AdminContext } from '@/lib/auth/session';

const rupees = z.number().int().min(1).max(10_000_000); // whole rupees in forms → paise in DB
const isoDate = z.string().datetime({ offset: true });

const pricingSchema = z.object({
  basicLaunch: rupees,
  basicRegular: rupees,
  basicFounding: rupees.nullable(),
  foundingSeats: z.number().int().min(1).max(10_000).nullable(),
  launchEndsAt: isoDate.nullable(),
  pro: rupees,
});

export const batchInputSchema = z
  .object({
    number: z.number().int().min(1).max(100_000).nullable(),
    name: z.string().trim().max(60).nullable(),
    showNumber: z.boolean(),
    status: z.enum(['DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED']),
    enrollmentOpensAt: isoDate,
    enrollmentClosesAt: isoDate,
    startsAt: isoDate,
    endsAt: isoDate.nullable(),
    totalCapacity: z.number().int().min(1).max(100_000),
    proCapacity: z.number().int().min(0).max(100_000),
    proCountsTowardTotal: z.boolean(),
    priorBasicSold: z.number().int().min(0).max(100_000).default(0),
    priorProSold: z.number().int().min(0).max(100_000).default(0),
    basicActive: z.boolean(),
    proActive: z.boolean(),
    accessDays: z.number().int().min(1).max(3650),
    reservationMinutes: z.number().int().min(5).max(120),
    pricing: pricingSchema,
  })
  .strict()
  .superRefine((b, ctx) => {
    if (new Date(b.enrollmentOpensAt) >= new Date(b.enrollmentClosesAt))
      ctx.addIssue({ code: 'custom', path: ['enrollmentClosesAt'], message: 'Close must be after open' });
    if (new Date(b.enrollmentClosesAt) > new Date(b.startsAt))
      ctx.addIssue({
        code: 'custom',
        path: ['startsAt'],
        message: 'Batch must start after enrollment closes',
      });
    if (b.priorProSold > b.proCapacity)
      ctx.addIssue({
        code: 'custom',
        path: ['priorProSold'],
        message: 'Pro sold before the website cannot exceed Pro seats',
      });
    if (b.priorBasicSold + (b.proCountsTowardTotal ? b.priorProSold : 0) > b.totalCapacity)
      ctx.addIssue({
        code: 'custom',
        path: ['priorBasicSold'],
        message: 'Sold before the website cannot exceed total seats',
      });
    if (b.proCapacity > b.totalCapacity)
      ctx.addIssue({ code: 'custom', path: ['proCapacity'], message: 'Pro seats cannot exceed total seats' });
    if (b.pricing.basicFounding != null && !b.pricing.foundingSeats)
      ctx.addIssue({
        code: 'custom',
        path: ['pricing', 'foundingSeats'],
        message: 'Founding price needs a seat limit',
      });
    if (b.pricing.basicLaunch > b.pricing.basicRegular)
      ctx.addIssue({
        code: 'custom',
        path: ['pricing', 'basicLaunch'],
        message: 'Launch price should not exceed regular price',
      });
  });
export type BatchInput = z.infer<typeof batchInputSchema>;

function pricingRows(batchId: string, b: BatchInput) {
  const p = b.pricing;
  const close = new Date(b.enrollmentClosesAt);
  const launchEnds = p.launchEndsAt ? new Date(p.launchEndsAt) : close;
  const rows = [
    {
      batchId,
      plan: 'BASIC' as const,
      tier: 'LAUNCH' as const,
      amountPaise: p.basicLaunch * 100,
      compareAtPaise: p.basicRegular * 100,
      endsAt: launchEnds,
      priority: 1,
      seatLimit: null,
    },
    {
      batchId,
      plan: 'BASIC' as const,
      tier: 'REGULAR' as const,
      amountPaise: p.basicRegular * 100,
      compareAtPaise: null,
      endsAt: null,
      priority: 2,
      seatLimit: null,
    },
    {
      batchId,
      plan: 'PRO' as const,
      tier: 'REGULAR' as const,
      amountPaise: p.pro * 100,
      compareAtPaise: null,
      endsAt: null,
      priority: 2,
      seatLimit: null,
    },
  ];
  if (p.basicFounding != null && p.foundingSeats)
    rows.push({
      batchId,
      plan: 'BASIC',
      tier: 'FOUNDING' as never,
      amountPaise: p.basicFounding * 100,
      compareAtPaise: p.basicRegular * 100,
      endsAt: null as never,
      priority: 0,
      seatLimit: p.foundingSeats as never,
    });
  return rows;
}

export async function createBatch(input: BatchInput, admin: AdminContext) {
  const course = await db().course.findUnique({ where: { slug: COURSE_SLUG } });
  if (!course) throw Errors.notFound('Course not seeded. Run the seed script first.');
  const batch = await db().$transaction(async (tx) => {
    const { pricing: _p, ...data } = input;
    const b = await tx.batch.create({
      data: {
        ...data,
        courseId: course.id,
        enrollmentOpensAt: new Date(data.enrollmentOpensAt),
        enrollmentClosesAt: new Date(data.enrollmentClosesAt),
        startsAt: new Date(data.startsAt),
        endsAt: data.endsAt ? new Date(data.endsAt) : null,
      },
    });
    await tx.pricingRule.createMany({ data: pricingRows(b.id, input) });
    await tx.auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: admin.adminId,
        action: 'BATCH_CREATED',
        entityType: 'Batch',
        entityId: b.id,
        metadata: input as object,
      },
    });
    return b;
  });
  await invalidateBatchCaches(batch.id);
  return batch;
}

export async function updateBatch(id: string, input: BatchInput, admin: AdminContext) {
  const batch = await db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Batch" WHERE id = ${id}::uuid FOR UPDATE`;
    const existing = await tx.batch.findUnique({ where: { id } });
    if (!existing) throw Errors.notFound();
    const confirmed = await tx.enrollment.groupBy({
      by: ['plan'],
      where: { batchId: id, status: 'CONFIRMED' },
      _count: { _all: true },
    });
    const pro = (confirmed.find((c) => c.plan === 'PRO')?._count._all ?? 0) + input.priorProSold;
    const basic = (confirmed.find((c) => c.plan === 'BASIC')?._count._all ?? 0) + input.priorBasicSold;
    if (input.proCapacity < pro)
      throw Errors.validation(`Pro seats cannot be lower than confirmed Pro enrollments (${pro}).`);
    if (input.totalCapacity < basic + (input.proCountsTowardTotal ? pro : 0))
      throw Errors.validation('Total seats cannot be lower than confirmed enrollments.');
    const { pricing: _p, ...data } = input;
    const b = await tx.batch.update({
      where: { id },
      data: {
        ...data,
        enrollmentOpensAt: new Date(data.enrollmentOpensAt),
        enrollmentClosesAt: new Date(data.enrollmentClosesAt),
        startsAt: new Date(data.startsAt),
        endsAt: data.endsAt ? new Date(data.endsAt) : null,
      },
    });
    // Price changes never affect orders already created (their amount is stored on the order).
    await tx.pricingRule.deleteMany({ where: { batchId: id } });
    await tx.pricingRule.createMany({ data: pricingRows(id, input) });
    await tx.auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: admin.adminId,
        action: 'BATCH_UPDATED',
        entityType: 'Batch',
        entityId: id,
        metadata: { before: existing, after: input } as object,
      },
    });
    return b;
  });
  await invalidateBatchCaches(id);
  return batch;
}

// ---------------- Refunds ----------------

export const refundInputSchema = z.object({
  paymentId: z.string().uuid(),
  amountPaise: z.number().int().min(100),
  reason: z.string().trim().min(5).max(300),
  confirm: z.literal('REFUND'),
});

export async function createRefund(input: z.infer<typeof refundInputSchema>, admin: AdminContext) {
  const payment = await db().payment.findUnique({
    where: { id: input.paymentId },
    include: { refunds: true },
  });
  if (!payment) throw Errors.notFound('Payment not found');
  if (!['CAPTURED', 'PARTIALLY_REFUNDED'].includes(payment.status))
    throw Errors.validation('Only captured payments can be refunded.');
  if (isManualPaymentId(payment.razorpayPaymentId))
    throw Errors.validation(
      'This payment was recorded manually (cash/UPI/bank) — refund it outside Razorpay.',
    );
  const already = payment.refunds.filter((r) => r.status !== 'FAILED').reduce((s, r) => s + r.amountPaise, 0);
  if (input.amountPaise > payment.amountPaise - already)
    throw Errors.validation('Refund amount exceeds the refundable balance.');
  const refund = await db().refund.create({
    data: {
      paymentId: payment.id,
      amountPaise: input.amountPaise,
      reason: input.reason,
      requestedById: admin.adminId,
    },
  });
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'REFUND_REQUESTED',
      entityType: 'Payment',
      entityId: payment.id,
      metadata: { refundId: refund.id, amountPaise: input.amountPaise, reason: input.reason },
    },
  });
  try {
    const r = await razorpay.createRefund(
      payment.razorpayPaymentId,
      input.amountPaise,
      { refund_ref: refund.id, reason: input.reason.slice(0, 200) },
      'refund_' + refund.id,
    );
    await db().refund.update({ where: { id: refund.id }, data: { razorpayRefundId: r.id } });
    await syncRefund(r);
    return { refundId: refund.id, razorpayRefundId: r.id, status: r.status };
  } catch (err) {
    await db().refund.update({ where: { id: refund.id }, data: { status: 'FAILED' } });
    await db().auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: admin.adminId,
        action: 'REFUND_FAILED',
        entityType: 'Refund',
        entityId: refund.id,
        metadata: { error: err instanceof Error ? err.message : 'error' },
      },
    });
    throw Errors.unavailable(
      'Razorpay refund failed: ' + (err instanceof Error ? err.message : 'unknown error'),
    );
  }
}

/** OWNER confirms a NEEDS_REVIEW payment (e.g. late payment where they decided to add a seat). */
export async function resolveReviewByEnrolling(orderId: string, admin: AdminContext) {
  const order = await db().order.findUnique({ where: { id: orderId }, include: { payments: true } });
  if (!order || order.status !== 'NEEDS_REVIEW' || !order.razorpayOrderId)
    throw Errors.validation('Order is not awaiting review.');
  const captured = order.payments.find((p) => p.status === 'CAPTURED');
  if (!captured) throw Errors.validation('No captured payment on this order.');
  const live = await razorpay.fetchPayment(captured.razorpayPaymentId);
  const r = await finalizeCapturedPayment(order.id, live, 'admin');
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'REVIEW_RESOLVED_ENROLLED',
      entityType: 'Order',
      entityId: order.id,
      metadata: { result: r.outcome },
    },
  });
  return r;
}

export async function resendNotifications(enrollmentId: string, admin: AdminContext) {
  const jobs = await db().notificationJob.findMany({ where: { enrollmentId } });
  if (!jobs.length) throw Errors.notFound('No notifications for this enrollment.');
  await db().notificationJob.updateMany({
    where: { enrollmentId, status: { in: ['FAILED', 'DEAD', 'SENT', 'DELIVERED'] } },
    data: { status: 'PENDING', attempts: 0, nextAttemptAt: new Date(), lastError: null },
  });
  // Re-sending a SENT email needs a fresh idempotency key at the provider.
  for (const j of jobs.filter((j) => j.status === 'SENT' || j.status === 'DELIVERED')) {
    await db().notificationJob.update({
      where: { id: j.id },
      data: {
        dedupeKey: `${j.dedupeKey.split('#')[0]}#resend-${randomToken(6)}`,
        providerMessageId: null,
        sentAt: null,
        deliveredAt: null,
      },
    });
  }
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'NOTIFICATIONS_RESENT',
      entityType: 'Enrollment',
      entityId: enrollmentId,
    },
  });
  return processNotificationJobs({ ids: jobs.map((j) => j.id) });
}

export async function markProvisioned(enrollmentId: string, admin: AdminContext) {
  await db().enrollment.update({
    where: { id: enrollmentId },
    data: { provisioningStatus: 'PROVISIONED', provisionedAt: new Date(), provisioningError: null },
  });
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'ENROLLMENT_PROVISIONED_MANUALLY',
      entityType: 'Enrollment',
      entityId: enrollmentId,
    },
  });
}

// ---------------- Content collections ----------------

// Uploaded files (/media/…) or https links (YouTube, Cloudinary, any CDN).
const httpsUrl = mediaUrlSchema;

export const testimonialInput = z
  .object({
    studentName: z.string().trim().max(80).nullable(),
    videoUrl: httpsUrl,
    posterUrl: httpsUrl.nullable(),
    caption: z.string().trim().max(200).nullable(),
    sortOrder: z.number().int().min(0).max(1000),
    isPublished: z.boolean(),
  })
  .strict();

export const artworkInput = z
  .object({
    kind: z.enum(['BEFORE_AFTER', 'MASTERPIECE']),
    studentName: z.string().trim().min(1).max(80),
    age: z.number().int().min(3).max(120).nullable(),
    city: z.string().trim().max(60).nullable(),
    batchLabel: z.string().trim().max(40).nullable(),
    imageUrl: httpsUrl,
    beforeImageUrl: httpsUrl.nullable(),
    imageAlt: z.string().trim().max(160).nullable(),
    consentConfirmed: z.boolean(),
    sortOrder: z.number().int().min(0).max(1000),
    isPublished: z.boolean(),
  })
  .strict()
  .refine((a) => !a.isPublished || a.consentConfirmed, {
    message: 'Student consent is required before publishing',
    path: ['consentConfirmed'],
  });

export const mentorInput = z
  .object({
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{2,40}$/),
    name: z.string().trim().min(2).max(80),
    degrees: z.string().trim().max(80),
    bio: z.string().trim().max(300),
    photoUrl: httpsUrl.nullable(),
    photoAlt: z.string().trim().max(160).nullable(),
    sortOrder: z.number().int().min(0).max(100),
  })
  .strict();

export const collectionOpSchema = z.discriminatedUnion('collection', [
  z.object({
    collection: z.literal('testimonials'),
    action: z.enum(['create', 'update', 'delete']),
    id: z.string().uuid().optional(),
    data: testimonialInput.optional(),
  }),
  z.object({
    collection: z.literal('artworks'),
    action: z.enum(['create', 'update', 'delete']),
    id: z.string().uuid().optional(),
    data: artworkInput.optional(),
  }),
  z.object({
    collection: z.literal('mentors'),
    action: z.enum(['create', 'update', 'delete']),
    id: z.string().uuid().optional(),
    data: mentorInput.optional(),
  }),
]);

export async function applyCollectionOp(op: z.infer<typeof collectionOpSchema>, admin: AdminContext) {
  if (op.action !== 'delete' && !op.data) throw Errors.validation('Missing data');
  if (op.action !== 'create' && !op.id) throw Errors.validation('Missing id');
  const model = { testimonials: db().testimonial, artworks: db().studentArtwork, mentors: db().mentor }[
    op.collection
  ] as unknown as {
    create(a: { data: unknown }): Promise<{ id: string }>;
    update(a: { where: { id: string }; data: unknown }): Promise<{ id: string }>;
    delete(a: { where: { id: string } }): Promise<{ id: string }>;
  };
  let res: { id: string };
  if (op.action === 'create') res = await model.create({ data: op.data });
  else if (op.action === 'update') res = await model.update({ where: { id: op.id! }, data: op.data });
  else res = await model.delete({ where: { id: op.id! } });
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: `CONTENT_${op.collection.toUpperCase()}_${op.action.toUpperCase()}`,
      entityType: op.collection,
      entityId: res.id,
    },
  });
  await invalidateContentCaches();
  return res;
}

// ---------- Lists: reorder and add many at once ----------

export const collectionReorderSchema = z
  .object({
    action: z.literal('reorder'),
    collection: z.enum(['testimonials', 'artworks', 'mentors']),
    ids: z.array(z.string().uuid()).min(1).max(200),
  })
  .strict();

export const artworkBulkSchema = z
  .object({
    action: z.literal('bulkCreate'),
    collection: z.literal('artworks'),
    items: z.array(artworkInput).min(1).max(40),
  })
  .strict();

export const collectionRequestSchema = z.union([
  collectionReorderSchema,
  artworkBulkSchema,
  collectionOpSchema,
]);

/** Saves a new display order (position in the list = sortOrder). */
export async function reorderCollection(op: z.infer<typeof collectionReorderSchema>, admin: AdminContext) {
  const ids = [...new Set(op.ids)];
  await db().$transaction(async (tx) => {
    const m = { testimonials: tx.testimonial, artworks: tx.studentArtwork, mentors: tx.mentor }[
      op.collection
    ] as unknown as {
      update(a: { where: { id: string }; data: { sortOrder: number } }): Promise<unknown>;
    };
    for (const [i, id] of ids.entries()) await m.update({ where: { id }, data: { sortOrder: i } });
    await tx.auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: admin.adminId,
        action: `CONTENT_${op.collection.toUpperCase()}_REORDER`,
        entityType: op.collection,
        metadata: { count: ids.length },
      },
    });
  });
  await invalidateContentCaches();
  return { reordered: ids.length };
}

/** "Add many images at once" for masterpieces / before-after (each becomes its own list item). */
export async function bulkCreateArtworks(op: z.infer<typeof artworkBulkSchema>, admin: AdminContext) {
  const last = await db().studentArtwork.aggregate({ _max: { sortOrder: true } });
  const start = (last._max.sortOrder ?? -1) + 1;
  const created = await db().$transaction(
    op.items.map((item, i) =>
      db().studentArtwork.create({ data: { ...item, sortOrder: item.sortOrder || start + i } }),
    ),
  );
  await db().auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.adminId,
      action: 'CONTENT_ARTWORKS_BULK_CREATE',
      entityType: 'artworks',
      metadata: { count: created.length },
    },
  });
  await invalidateContentCaches();
  return { created: created.length, ids: created.map((c) => c.id) };
}
