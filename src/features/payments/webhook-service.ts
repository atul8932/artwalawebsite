import 'server-only';
import { createHash } from 'node:crypto';
import { db } from '@/lib/database/prisma';
import { logger } from '@/lib/logger';
import { razorpay, RazorpayError, type RazorpayPayment, type RazorpayRefund } from '@/lib/razorpay/client';
import { finalizeCapturedPayment, upsertPaymentFromRazorpay } from '@/features/enrollments/finalize';
import { canTransition } from '@/features/enrollments/state';
import { invalidateBatchCaches } from '@/features/batches/service';

interface RazorpayWebhook {
  event: string;
  payload: {
    payment?: { entity: RazorpayPayment };
    order?: { entity: { id: string } };
    refund?: { entity: RazorpayRefund & { notes?: Record<string, string> } };
  };
  created_at?: number;
}

export type WebhookOutcome = 'processed' | 'duplicate' | 'ignored';

/**
 * Idempotent webhook processing. The event is recorded first under a UNIQUE (provider, eventId);
 * a redelivery of an already-processed event is acknowledged without side effects. Processing
 * itself is idempotent too (finalize locks the order and enrollments are unique per order/payment),
 * so out-of-order or concurrent deliveries converge to the same state.
 */
export async function processRazorpayWebhook(
  rawBody: string,
  eventIdHeader: string | null,
): Promise<WebhookOutcome> {
  const event = JSON.parse(rawBody) as RazorpayWebhook;
  const eventId =
    eventIdHeader && /^[\w-]{6,80}$/.test(eventIdHeader)
      ? eventIdHeader
      : 'sha256:' + createHash('sha256').update(rawBody).digest('hex');

  const existing = await db().webhookEvent.findUnique({
    where: { provider_eventId: { provider: 'razorpay', eventId } },
  });
  if (existing && (existing.status === 'PROCESSED' || existing.status === 'IGNORED')) return 'duplicate';
  const row =
    existing ??
    (await db()
      .webhookEvent.create({
        data: {
          provider: 'razorpay',
          eventId,
          eventType: event.event.slice(0, 60),
          payload: event as object,
        },
      })
      .catch(async (e) => {
        // A concurrent delivery inserted it first.
        const r = await db().webhookEvent.findUnique({
          where: { provider_eventId: { provider: 'razorpay', eventId } },
        });
        if (!r) throw e;
        return r;
      }));

  try {
    const outcome = await handle(event);
    await db().webhookEvent.update({
      where: { id: row.id },
      data: {
        status: outcome === 'ignored' ? 'IGNORED' : 'PROCESSED',
        processedAt: new Date(),
        attempts: { increment: 1 },
        error: null,
      },
    });
    return outcome;
  } catch (err) {
    await db().webhookEvent.update({
      where: { id: row.id },
      data: {
        status: 'FAILED',
        attempts: { increment: 1 },
        error: err instanceof Error ? err.message.slice(0, 500) : 'error',
      },
    });
    throw err; // → 500 so Razorpay retries
  }
}

async function handle(event: RazorpayWebhook): Promise<WebhookOutcome> {
  switch (event.event) {
    case 'payment.captured':
    case 'order.paid':
    case 'payment.authorized': {
      const p = event.payload.payment?.entity;
      if (!p?.order_id) return 'ignored';
      const order = await db().order.findUnique({ where: { razorpayOrderId: p.order_id } });
      if (!order) return 'ignored'; // not created by this app
      let payment = p;
      if (p.status === 'authorized' && p.amount === order.amountPaise) {
        try {
          payment = await razorpay.capturePayment(p.id, order.amountPaise);
        } catch (err) {
          if (err instanceof RazorpayError && err.status === 400) payment = await razorpay.fetchPayment(p.id);
          else throw err;
        }
      }
      if (payment.status === 'captured') await finalizeCapturedPayment(order.id, payment, 'webhook');
      else await db().$transaction((tx) => upsertPaymentFromRazorpay(tx, order.id, payment));
      return 'processed';
    }
    case 'payment.failed': {
      const p = event.payload.payment?.entity;
      if (!p?.order_id) return 'ignored';
      const order = await db().order.findUnique({ where: { razorpayOrderId: p.order_id } });
      if (!order) return 'ignored';
      await db().$transaction(async (tx) => {
        await upsertPaymentFromRazorpay(tx, order.id, p); // state machine refuses CAPTURED → FAILED
        if (canTransition('order', order.status, 'FAILED'))
          await tx.order.update({ where: { id: order.id }, data: { status: 'FAILED' } });
      });
      return 'processed';
    }
    case 'refund.created':
    case 'refund.processed':
    case 'refund.failed': {
      const r = event.payload.refund?.entity;
      if (!r) return 'ignored';
      return (await syncRefund(r)) ? 'processed' : 'ignored';
    }
    default:
      return 'ignored';
  }
}

/** Upserts a refund (also covers refunds issued from the Razorpay dashboard) and updates payment/enrollment. */
export async function syncRefund(r: RazorpayRefund): Promise<boolean> {
  const payment = await db().payment.findUnique({
    where: { razorpayPaymentId: r.payment_id },
    include: { enrollment: true },
  });
  if (!payment) return false;
  const status = r.status === 'processed' ? 'PROCESSED' : r.status === 'failed' ? 'FAILED' : 'PENDING';
  await db().$transaction(async (tx) => {
    const existing = await tx.refund.findUnique({ where: { razorpayRefundId: r.id } });
    if (existing) {
      if (existing.status !== 'PROCESSED')
        await tx.refund.update({ where: { id: existing.id }, data: { status } });
    } else {
      await tx.refund.create({
        data: {
          paymentId: payment.id,
          razorpayRefundId: r.id,
          amountPaise: r.amount,
          status,
          reason: 'Created outside admin (Razorpay dashboard)',
        },
      });
    }
    const processed = await tx.refund.aggregate({
      where: { paymentId: payment.id, status: 'PROCESSED' },
      _sum: { amountPaise: true },
    });
    const refunded = processed._sum.amountPaise ?? 0;
    if (refunded > 0) {
      const next = refunded >= payment.amountPaise ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
      if (canTransition('payment', payment.status, next))
        await tx.payment.update({ where: { id: payment.id }, data: { status: next } });
      if (next === 'REFUNDED' && payment.enrollment?.status === 'CONFIRMED') {
        await tx.enrollment.update({ where: { id: payment.enrollment.id }, data: { status: 'REFUNDED' } });
        await tx.auditLog.create({
          data: {
            actorType: 'WEBHOOK',
            action: 'ENROLLMENT_REFUNDED',
            entityType: 'Enrollment',
            entityId: payment.enrollment.id,
            metadata: { refundId: r.id },
          },
        });
      }
    }
  });
  if (payment.enrollment) await invalidateBatchCaches(payment.enrollment.batchId);
  logger.info('refund synced', { refundId: r.id, status });
  return true;
}
