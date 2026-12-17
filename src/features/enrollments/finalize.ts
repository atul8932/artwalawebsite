import 'server-only';
import { db, lockBatch, lockOrder, type Tx } from '@/lib/database/prisma';
import { logger } from '@/lib/logger';
import { randomBytes } from 'node:crypto';
import {
  availabilityFor,
  batchLabel,
  loadSeatUsage,
  invalidateBatchCaches,
} from '@/features/batches/service';
import { canReserve } from '@/features/batches/availability';
import { canTransition, mapRazorpayPaymentStatus } from './state';
import { loadSiteContentFresh } from '@/features/content/service';
import { buildInvoiceSnapshot, allocateInvoiceNumber } from '@/features/invoices/snapshot';
import { enqueueEnrollmentNotifications } from '@/features/notifications/enqueue';
import type { RazorpayPayment } from '@/lib/razorpay/client';
import type { PaymentStatus } from '@/types/domain';

export type FinalizeResult =
  | { outcome: 'CONFIRMED'; enrollmentId: string; enrollmentCode: string; created: boolean }
  | { outcome: 'REVIEW'; reason: string }
  | { outcome: 'IGNORED'; reason: string };

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function generateEnrollmentCode(batchNumber: number | null, now = new Date()): string {
  const bytes = randomBytes(6);
  let suffix = '';
  for (const b of bytes) suffix += CROCKFORD[b % 32];
  const yy = String(now.getUTCFullYear()).slice(2);
  return `AW${yy}${batchNumber != null ? 'B' + batchNumber : ''}-${suffix}`;
}

/** Upsert a payment row following the forward-only state machine. */
export async function upsertPaymentFromRazorpay(
  tx: Tx,
  orderId: string,
  p: RazorpayPayment,
  extra: { verified?: boolean } = {},
) {
  const mapped = (mapRazorpayPaymentStatus(p.status) ?? 'CREATED') as PaymentStatus;
  const existing = await tx.payment.findUnique({ where: { razorpayPaymentId: p.id } });
  const now = new Date();
  if (!existing) {
    return tx.payment.create({
      data: {
        orderId,
        razorpayPaymentId: p.id,
        amountPaise: p.amount,
        currency: p.currency,
        status: mapped,
        method: p.method ?? null,
        errorCode: p.error_code ?? null,
        errorDescription: p.error_description?.slice(0, 300) ?? null,
        verifiedAt: extra.verified ? now : null,
        capturedAt: mapped === 'CAPTURED' ? now : null,
      },
    });
  }
  if (existing.orderId !== orderId) throw new Error('Payment belongs to a different order');
  const data: Record<string, unknown> = {};
  if (canTransition('payment', existing.status, mapped)) {
    data.status = mapped;
    if (mapped === 'CAPTURED') data.capturedAt = now;
    if (mapped === 'FAILED') {
      data.errorCode = p.error_code ?? null;
      data.errorDescription = p.error_description?.slice(0, 300) ?? null;
    }
  }
  if (extra.verified && !existing.verifiedAt) data.verifiedAt = now;
  if (p.method && !existing.method) data.method = p.method;
  return Object.keys(data).length ? tx.payment.update({ where: { id: existing.id }, data }) : existing;
}

/**
 * The single place where an enrollment is created. Idempotent and safe under concurrency:
 * - the order row is locked, so the browser callback, webhook and reconciler serialise here;
 * - Enrollment.orderId and Enrollment.paymentId are UNIQUE, so a payment can never create two enrollments;
 * - amounts/currency/order are re-checked against what *we* stored when creating the order;
 * - if the seat is gone (late payment after reservation expiry and the batch filled up), nothing is
 *   moved silently: the order is flagged NEEDS_REVIEW for an admin to enroll manually or refund.
 */
export async function finalizeCapturedPayment(
  orderId: string,
  payment: RazorpayPayment,
  source: 'callback' | 'webhook' | 'reconcile' | 'admin',
): Promise<FinalizeResult> {
  const result = await db().$transaction(
    async (tx): Promise<FinalizeResult & { jobIds?: string[]; batchId?: string }> => {
      await lockOrder(tx, orderId);
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          reservation: true,
          enrollment: true,
          checkoutSession: { include: { lead: true } },
          batch: true,
        },
      });

      if (payment.order_id !== order.razorpayOrderId) return { outcome: 'IGNORED', reason: 'ORDER_MISMATCH' };
      const pay = await upsertPaymentFromRazorpay(tx, order.id, payment, { verified: source !== 'webhook' });
      if (payment.status !== 'captured') return { outcome: 'IGNORED', reason: 'NOT_CAPTURED' };

      if (order.enrollment) {
        if (order.enrollment.paymentId === pay.id)
          return {
            outcome: 'CONFIRMED',
            enrollmentId: order.enrollment.id,
            enrollmentCode: order.enrollment.enrollmentCode,
            created: false,
          };
        // A *second* captured payment on an already-paid order → needs a refund decision.
        await audit(tx, 'DUPLICATE_PAYMENT_ON_ORDER', 'Payment', pay.id, { orderId: order.id, source });
        return { outcome: 'REVIEW', reason: 'DUPLICATE_PAYMENT' };
      }

      const flag = async (reason: string) => {
        if (canTransition('order', order.status, 'NEEDS_REVIEW'))
          await tx.order.update({
            where: { id: order.id },
            data: { status: 'NEEDS_REVIEW', reviewReason: reason },
          });
        await audit(tx, 'PAYMENT_NEEDS_REVIEW', 'Order', order.id, { reason, paymentId: payment.id, source });
        return { outcome: 'REVIEW' as const, reason };
      };

      if (payment.amount !== order.amountPaise || payment.currency !== order.currency)
        return flag('AMOUNT_MISMATCH');
      if (order.status === 'NEEDS_REVIEW' && source !== 'admin')
        return { outcome: 'REVIEW', reason: order.reviewReason ?? 'REVIEW' };

      const lead = order.checkoutSession.lead;
      const now = new Date();

      // Same person already enrolled in this batch (paid twice via two checkouts) → don't consume another seat.
      const student = await tx.student.findUnique({ where: { phone: lead.phone } });
      if (student) {
        const dup = await tx.enrollment.findFirst({
          where: { studentId: student.id, batchId: order.batchId, status: 'CONFIRMED' },
        });
        if (dup && source !== 'admin') return flag('ALREADY_ENROLLED_IN_BATCH');
      }

      // Seat check: a live reservation guarantees the seat; otherwise re-check capacity under the batch lock.
      const reservationLive = order.reservation?.status === 'ACTIVE' && order.reservation.expiresAt > now;
      if (!reservationLive && source !== 'admin') {
        if (['CANCELLED', 'COMPLETED'].includes(order.batch.status)) return flag('BATCH_NOT_AVAILABLE');
        await lockBatch(tx, order.batchId);
        const usage = await loadSeatUsage(tx, order.batchId, now, order.reservationId ?? undefined);
        const proActive = order.plan === 'PRO' ? order.batch.proActive : order.batch.basicActive;
        if (!proActive || !canReserve(availabilityFor(order.batch, usage), order.plan))
          return flag('NO_SEAT_LATE_PAYMENT');
      }

      const studentRow = student
        ? await tx.student.update({
            where: { id: student.id },
            data: { name: lead.name, ...(lead.email ? { email: lead.email } : {}) },
          })
        : await tx.student.create({ data: { name: lead.name, phone: lead.phone, email: lead.email } });

      // 30 random bits per batch-year: a collision is ~1 in a billion; the UNIQUE constraint would abort
      // the transaction (and the caller retries via webhook/reconcile) rather than ever duplicating.
      const enrollment = await tx.enrollment.create({
        data: {
          enrollmentCode: generateEnrollmentCode(order.batch.showNumber ? order.batch.number : null, now),
          studentId: studentRow.id,
          batchId: order.batchId,
          plan: order.plan,
          priceTier: order.priceTier,
          orderId: order.id,
          paymentId: pay.id,
          amountPaise: order.amountPaise,
          accessEndsAt: new Date(order.batch.startsAt.getTime() + order.batch.accessDays * 86_400_000),
        },
      });

      if (
        order.reservationId &&
        order.reservation &&
        canTransition('reservation', order.reservation.status, 'CONVERTED')
      )
        await tx.seatReservation.update({
          where: { id: order.reservationId },
          data: { status: 'CONVERTED' },
        });
      await tx.order.update({ where: { id: order.id }, data: { status: 'PAID', reviewReason: null } });
      await tx.checkoutSession.update({
        where: { id: order.checkoutSessionId },
        data: { status: 'COMPLETED' },
      });
      await tx.lead.update({
        where: { id: lead.id },
        data: { status: 'CONVERTED', studentId: studentRow.id },
      });
      await tx.consentRecord.updateMany({
        where: { leadId: lead.id, studentId: null },
        data: { studentId: studentRow.id },
      });

      const content = await loadSiteContentFresh();
      const number = await allocateInvoiceNumber(tx, content.tax.invoicePrefix, now);
      await tx.invoice.create({
        data: {
          number,
          kind: content.tax.gstRegistered && content.business.gstin ? 'TAX_INVOICE' : 'RECEIPT',
          enrollmentId: enrollment.id,
          paymentId: pay.id,
          snapshot: buildInvoiceSnapshot({
            number,
            issuedAt: now,
            content,
            buyer: { name: lead.name, email: lead.email, phone: lead.phone },
            item: {
              description: `Zero se Realistic Portrait · ${order.plan === 'PRO' ? 'Pro' : 'Basic'} · ${batchLabel(order.batch)}`,
              amountPaise: order.amountPaise,
            },
            payment: {
              razorpayPaymentId: payment.id,
              razorpayOrderId: order.razorpayOrderId!,
              method: payment.method ?? null,
            },
            enrollmentCode: enrollment.enrollmentCode,
          }) as object,
        },
      });

      const jobIds = await enqueueEnrollmentNotifications(tx, {
        enrollmentId: enrollment.id,
        enrollmentCode: enrollment.enrollmentCode,
        name: lead.name,
        email: lead.email,
        phone: lead.phone,
        plan: order.plan,
        amountPaise: order.amountPaise,
        batchStartsAt: order.batch.startsAt,
        batchLabel: batchLabel(order.batch),
        invoiceNumber: number,
        content,
      });

      await audit(tx, 'ENROLLMENT_CONFIRMED', 'Enrollment', enrollment.id, {
        orderId: order.id,
        paymentId: payment.id,
        source,
        amountPaise: order.amountPaise,
      });
      return {
        outcome: 'CONFIRMED',
        enrollmentId: enrollment.id,
        enrollmentCode: enrollment.enrollmentCode,
        created: true,
        jobIds,
        batchId: order.batchId,
      };
    },
    { timeout: 20_000, maxWait: 8_000 },
  );

  if (result.outcome === 'CONFIRMED' && result.created) {
    logger.info('enrollment confirmed', { enrollmentId: result.enrollmentId, source });
    await invalidateBatchCaches(result.batchId);
    if (result.jobIds?.length) {
      const { scheduleNotificationProcessing } = await import('@/features/notifications/process');
      scheduleNotificationProcessing(result.jobIds);
    }
  }
  const {
    jobIds: _j,
    batchId: _b,
    ...publicResult
  } = result as FinalizeResult & { jobIds?: string[]; batchId?: string };
  return publicResult as FinalizeResult;
}

export async function audit(
  tx: Tx,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {},
  actor: { type?: string; id?: string | null } = {},
) {
  await tx.auditLog.create({
    data: {
      actorType: actor.type ?? 'SYSTEM',
      actorId: actor.id ?? null,
      action,
      entityType,
      entityId,
      metadata: metadata as object,
    },
  });
}
