import 'server-only';
import { z } from 'zod';
import { db, lockBatch } from '@/lib/database/prisma';
import { Errors } from '@/lib/http';
import { razorpayMode } from '@/lib/razorpay/client';
import { randomToken, sha256Hex } from '@/lib/security/crypto';
import { normalizeIndianMobile } from '@/utils/phone';
import { formatShortDateIST } from '@/utils/time';
import {
  availabilityFor,
  batchLabel,
  invalidateBatchCaches,
  loadSeatUsage,
} from '@/features/batches/service';
import { canReserve } from '@/features/batches/availability';
import { audit, generateEnrollmentCode } from '@/features/enrollments/finalize';
import { loadSiteContentFresh } from '@/features/content/service';
import { allocateInvoiceNumber, buildInvoiceSnapshot } from '@/features/invoices/snapshot';
import { enqueueEnrollmentNotifications } from '@/features/notifications/enqueue';
import type { AdminContext } from '@/lib/auth/session';

export const MANUAL_METHODS = ['CASH', 'UPI', 'BANK_TRANSFER', 'OTHER'] as const;
const METHOD_LABEL: Record<(typeof MANUAL_METHODS)[number], string> = {
  CASH: 'Cash',
  UPI: 'UPI (direct)',
  BANK_TRANSFER: 'Bank transfer',
  OTHER: 'Other',
};

/** Payment ids of manually recorded payments start with this — they never exist at Razorpay. */
export const MANUAL_PAYMENT_PREFIX = 'manual_';
export const isManualPaymentId = (id: string) => id.startsWith(MANUAL_PAYMENT_PREFIX);

export const manualEnrollmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = normalizeIndianMobile(v);
      if (!n) ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit Indian mobile number' });
      return n ?? '';
    }),
  email: z.string().trim().toLowerCase().email().max(120),
  batchId: z.string().uuid(),
  plan: z.enum(['BASIC', 'PRO']),
  amountRupees: z.number().min(0).max(10_000_000), // 0 = free / scholarship seat
  method: z.enum(MANUAL_METHODS),
  reference: z.string().trim().max(100).optional(),
  note: z.string().trim().min(5).max(300), // why this was enrolled manually (audited)
  sendWhatsApp: z.boolean().default(true),
  confirm: z.literal('ENROLL'),
});
export type ManualEnrollmentInput = z.infer<typeof manualEnrollmentSchema>;

/**
 * Admin records an offline payment (cash / direct UPI / bank transfer / free seat) and enrolls the student.
 * Creates the same chain a Razorpay checkout would (lead → session → order → payment → enrollment →
 * receipt), flagged as MANUAL so it can't be refunded through Razorpay. Respects batch capacity.
 */
export async function createManualEnrollment(input: ManualEnrollmentInput, admin: AdminContext) {
  const now = new Date();
  const content = await loadSiteContentFresh();
  const amountPaise = Math.round(input.amountRupees * 100);
  const manualId = randomToken(9);

  const result = await db().$transaction(
    async (tx) => {
      await lockBatch(tx, input.batchId);
      const batch = await tx.batch.findUnique({ where: { id: input.batchId } });
      if (!batch) throw Errors.notFound('Batch not found');
      if (['CANCELLED', 'COMPLETED'].includes(batch.status))
        throw Errors.validation('This batch is cancelled or completed.');

      const usage = await loadSeatUsage(tx, batch.id, now);
      if (!canReserve(availabilityFor(batch, usage), input.plan))
        throw Errors.conflict(
          'SOLD_OUT',
          'No seats left for this plan. Increase the batch capacity in Batches first.',
        );

      const existing = await tx.student.findUnique({ where: { phone: input.phone } });
      if (existing) {
        const dup = await tx.enrollment.findFirst({
          where: { studentId: existing.id, batchId: batch.id, status: 'CONFIRMED' },
        });
        if (dup)
          throw Errors.conflict(
            'ALREADY_ENROLLED',
            `Already enrolled in this batch (${dup.enrollmentCode}).`,
          );
      }
      const student = existing
        ? await tx.student.update({
            where: { id: existing.id },
            data: { name: input.name, email: input.email },
          })
        : await tx.student.create({ data: { name: input.name, phone: input.phone, email: input.email } });

      const lead = await tx.lead.upsert({
        where: { batchId_phone: { batchId: batch.id, phone: input.phone } },
        create: {
          batchId: batch.id,
          studentId: student.id,
          name: input.name,
          phone: input.phone,
          email: input.email,
          plan: input.plan,
          status: 'CONVERTED',
          source: 'admin_manual',
        },
        update: {
          studentId: student.id,
          name: input.name,
          email: input.email,
          plan: input.plan,
          status: 'CONVERTED',
        },
      });
      const session = await tx.checkoutSession.create({
        data: {
          tokenHash: sha256Hex('manual:' + manualId),
          leadId: lead.id,
          batchId: batch.id,
          plan: input.plan,
          status: 'COMPLETED',
          expiresAt: now,
        },
      });
      const order = await tx.order.create({
        data: {
          checkoutSessionId: session.id,
          batchId: batch.id,
          plan: input.plan,
          priceTier: 'REGULAR',
          amountPaise,
          receipt: 'manual_' + manualId,
          idempotencyKey: 'manual_' + manualId,
          livemode: razorpayMode() === 'live',
          status: 'PAID',
        },
      });
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          razorpayPaymentId: MANUAL_PAYMENT_PREFIX + manualId,
          amountPaise,
          currency: 'INR',
          status: 'CAPTURED',
          method: 'MANUAL_' + input.method,
          verifiedAt: now,
          capturedAt: now,
        },
      });
      const enrollment = await tx.enrollment.create({
        data: {
          enrollmentCode: generateEnrollmentCode(batch.showNumber ? batch.number : null, now),
          studentId: student.id,
          batchId: batch.id,
          plan: input.plan,
          priceTier: 'REGULAR',
          orderId: order.id,
          paymentId: payment.id,
          amountPaise,
          accessEndsAt: new Date(batch.startsAt.getTime() + batch.accessDays * 86_400_000),
        },
      });

      const number = await allocateInvoiceNumber(tx, content.tax.invoicePrefix, now);
      await tx.invoice.create({
        data: {
          number,
          kind: content.tax.gstRegistered && content.business.gstin ? 'TAX_INVOICE' : 'RECEIPT',
          enrollmentId: enrollment.id,
          paymentId: payment.id,
          snapshot: buildInvoiceSnapshot({
            number,
            issuedAt: now,
            content,
            buyer: { name: input.name, email: input.email, phone: input.phone },
            item: {
              description: `Zero se Realistic Portrait · ${input.plan === 'PRO' ? 'Pro' : 'Basic'} · ${batchLabel(batch)}`,
              amountPaise,
            },
            payment: {
              razorpayPaymentId: input.reference || payment.razorpayPaymentId,
              razorpayOrderId: 'Offline payment',
              method: METHOD_LABEL[input.method],
            },
            enrollmentCode: enrollment.enrollmentCode,
          }) as object,
        },
      });

      const jobIds = input.sendWhatsApp
        ? await enqueueEnrollmentNotifications(tx, {
            enrollmentId: enrollment.id,
            enrollmentCode: enrollment.enrollmentCode,
            name: input.name,
            email: input.email,
            phone: input.phone,
            plan: input.plan,
            amountPaise,
            batchStartsAt: batch.startsAt,
            batchLabel: batchLabel(batch),
            invoiceNumber: number,
            content,
          })
        : [];

      await audit(
        tx,
        'ENROLLMENT_MANUAL_CREATED',
        'Enrollment',
        enrollment.id,
        {
          studentId: student.id,
          amountPaise,
          method: input.method,
          reference: input.reference ?? null,
          note: input.note,
          batchId: batch.id,
          startsOn: formatShortDateIST(batch.startsAt),
        },
        { type: 'ADMIN', id: admin.adminId },
      );
      return {
        enrollmentId: enrollment.id,
        enrollmentCode: enrollment.enrollmentCode,
        studentId: student.id,
        invoiceNumber: number,
        batchId: batch.id,
        jobIds,
      };
    },
    { timeout: 20_000, maxWait: 8_000 },
  );

  await invalidateBatchCaches(result.batchId);
  if (result.jobIds.length) {
    const { scheduleNotificationProcessing } = await import('@/features/notifications/process');
    scheduleNotificationProcessing(result.jobIds);
  }
  const { jobIds: _jobIds, batchId: _batchId, ...publicResult } = result;
  return publicResult;
}
