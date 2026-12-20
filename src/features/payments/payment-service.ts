import 'server-only';
import { db } from '@/lib/database/prisma';
import { env } from '@/config/env';
import { Errors } from '@/lib/http';
import { logger } from '@/lib/logger';
import { razorpay, RazorpayError, type RazorpayPayment } from '@/lib/razorpay/client';
import { verifyPaymentSignature } from '@/lib/razorpay/signature';
import { finalizeCapturedPayment, upsertPaymentFromRazorpay, audit } from '@/features/enrollments/finalize';
import { canTransition } from '@/features/enrollments/state';
import { sessionByToken } from './checkout-service';
import { whatsappGroupLink } from './group-link';
import { formatShortDateIST } from '@/utils/time';
import { invoiceDownloadUrl } from '@/features/notifications/enqueue';
import type { CheckoutPublicStatus } from '@/types/domain';

export interface PublicPaymentStatus {
  status: CheckoutPublicStatus;
  message: string;
  enrollment?: {
    enrollmentCode: string;
    plan: 'BASIC' | 'PRO';
    amountPaise: number;
    startDateText: string;
    invoiceUrl: string | null;
    /** Students' WhatsApp group; only present once the payment is confirmed. */
    whatsappGroupUrl: string | null;
  };
  /** For de-duplicating the analytics purchase event in the browser. */
  transactionId?: string;
}

const MSG = {
  CONFIRMED: 'Aapka seat confirm ho gaya.',
  PENDING: 'Payment verify ho raha hai. Page band mat karo — confirm hote hi yahin dikh jayega.',
  REVIEW:
    'Payment mil gaya hai, par seat confirm karne mein hamari team ki madad chahiye. 24 ghante mein WhatsApp/email pe update milega.',
  FAILED: 'Payment fail ho gaya. Koi paisa kata ho to 5–7 din mein wapas aa jayega. Dobara try kar sakte ho.',
  NONE: 'Abhi tak payment complete nahi hua.',
} as const;

/** Captures an authorized payment if needed; returns the latest payment from Razorpay. */
async function ensureCaptured(p: RazorpayPayment, expectedAmount: number): Promise<RazorpayPayment> {
  if (p.status !== 'authorized') return p;
  if (p.amount !== expectedAmount) return p; // never capture a mismatched amount
  try {
    return await razorpay.capturePayment(p.id, expectedAmount);
  } catch (err) {
    // Already captured by auto-capture or a parallel worker → read the fresh state.
    if (err instanceof RazorpayError && err.status === 400) return razorpay.fetchPayment(p.id);
    throw err;
  }
}

/** Browser callback after Razorpay Checkout success. Signature is checked against the *stored* order id. */
export async function verifyCheckoutPayment(input: {
  checkoutToken: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<PublicPaymentStatus> {
  const session = await sessionByToken(input.checkoutToken);
  if (!session) throw Errors.notFound('Checkout nahi mila.');
  const order = await db().order.findFirst({
    where: { checkoutSessionId: session.id, razorpayOrderId: input.razorpay_order_id },
  });
  if (!order || !order.razorpayOrderId) throw Errors.notFound('Order nahi mila.');

  const keySecret = env().RAZORPAY_KEY_SECRET;
  if (!keySecret) throw Errors.unavailable();
  const valid = verifyPaymentSignature({
    orderId: order.razorpayOrderId,
    paymentId: input.razorpay_payment_id,
    signature: input.razorpay_signature,
    keySecret,
  });
  if (!valid) {
    await db().auditLog.create({
      data: {
        actorType: 'CUSTOMER',
        action: 'PAYMENT_SIGNATURE_INVALID',
        entityType: 'Order',
        entityId: order.id,
        metadata: { paymentId: input.razorpay_payment_id },
      },
    });
    logger.warn('invalid payment signature', { orderId: order.id });
    throw Errors.validation('Payment verify nahi ho paaya.');
  }

  // The signature proves Razorpay issued this payment for our order; now confirm the money itself.
  let payment = await razorpay.fetchPayment(input.razorpay_payment_id);
  if (payment.order_id !== order.razorpayOrderId) throw Errors.validation('Payment verify nahi ho paaya.');
  payment = await ensureCaptured(payment, order.amountPaise);

  if (payment.status === 'captured') {
    await finalizeCapturedPayment(order.id, payment, 'callback');
  } else {
    await db().$transaction(async (tx) => {
      await upsertPaymentFromRazorpay(tx, order.id, payment, { verified: true });
      if (canTransition('order', order.status, 'ATTEMPTED'))
        await tx.order.update({ where: { id: order.id }, data: { status: 'ATTEMPTED' } });
    });
  }
  return getCheckoutStatus(input.checkoutToken, { reconcile: false });
}

function groupLinkFor(plan: 'BASIC' | 'PRO') {
  const url = whatsappGroupLink(plan);
  if (!url) logger.warn('WhatsApp group link not configured for plan', { plan });
  return url;
}

/** Customer-facing status, guarded by the unguessable checkout token. Optionally reconciles a stuck order on demand. */
export async function getCheckoutStatus(
  checkoutToken: string,
  opts: { reconcile?: boolean } = {},
): Promise<PublicPaymentStatus> {
  const session = await sessionByToken(checkoutToken);
  if (!session) throw Errors.notFound('Checkout nahi mila.');
  const load = () =>
    db().order.findFirst({
      where: { checkoutSessionId: session.id, razorpayOrderId: { not: null } },
      orderBy: { createdAt: 'desc' },
      include: { enrollment: { include: { invoice: true, batch: true } }, payments: true },
    });
  let order = await db().order.findFirst({
    where: { checkoutSessionId: session.id, status: 'PAID' },
    include: { enrollment: { include: { invoice: true, batch: true } }, payments: true },
  });
  order ??= await load();
  if (!order) return { status: 'NONE', message: MSG.NONE };

  if (!order.enrollment && opts.reconcile && order.status !== 'NEEDS_REVIEW') {
    const stale = !order.lastReconciledAt || Date.now() - order.lastReconciledAt.getTime() > 20_000;
    if (stale) {
      await reconcileOrder(order.id).catch((err) =>
        logger.warn('on-demand reconcile failed', { error: err }),
      );
      order = (await db().order.findUnique({
        where: { id: order.id },
        include: { enrollment: { include: { invoice: true, batch: true } }, payments: true },
      }))!;
    }
  }

  if (order.enrollment) {
    const e = order.enrollment;
    return {
      status: 'CONFIRMED',
      message: MSG.CONFIRMED,
      enrollment: {
        enrollmentCode: e.enrollmentCode,
        plan: e.plan,
        amountPaise: e.amountPaise,
        startDateText: formatShortDateIST(e.batch.startsAt),
        invoiceUrl: e.invoice ? invoiceDownloadUrl(e.invoice.number) : null,
        whatsappGroupUrl: groupLinkFor(e.plan),
      },
      transactionId: e.enrollmentCode,
    };
  }
  if (order.status === 'NEEDS_REVIEW') return { status: 'REVIEW', message: MSG.REVIEW };
  const statuses = order.payments.map((p) => p.status);
  if (statuses.includes('CAPTURED') || statuses.includes('AUTHORIZED'))
    return { status: 'PENDING', message: MSG.PENDING };
  if (statuses.length && statuses.every((s) => s === 'FAILED'))
    return { status: 'FAILED', message: MSG.FAILED };
  // No payment attempt known to us (and, when reconciling, none at Razorpay either): the student closed
  // the window or hasn't paid yet. Never report "verifying" in that case.
  if (!statuses.length) return { status: 'NONE', message: MSG.NONE };
  return { status: 'PENDING', message: MSG.PENDING };
}

/** Records a cancel/failure reported by the browser (informational only — never changes money state). */
export async function recordClientFailure(
  checkoutToken: string,
  kind: 'cancelled' | 'failed',
  code?: string,
) {
  const session = await sessionByToken(checkoutToken);
  if (!session) return;
  await db().auditLog.create({
    data: {
      actorType: 'CUSTOMER',
      action: kind === 'cancelled' ? 'CHECKOUT_CANCELLED' : 'CHECKOUT_FAILED_CLIENT',
      entityType: 'CheckoutSession',
      entityId: session.id,
      metadata: { code: code ?? null },
    },
  });
}

/** Pulls the truth from Razorpay for one order and finalizes if a captured payment exists. */
export async function reconcileOrder(orderId: string) {
  const order = await db().order.findUnique({ where: { id: orderId } });
  if (!order?.razorpayOrderId || order.status === 'PAID') return { orderId, result: 'skip' };
  await db().order.update({ where: { id: order.id }, data: { lastReconciledAt: new Date() } });
  const { items } = await razorpay.fetchOrderPayments(order.razorpayOrderId);
  let result = 'no-captured-payment';
  for (const raw of items) {
    const p = await ensureCaptured(raw, order.amountPaise);
    if (p.status === 'captured') {
      const r = await finalizeCapturedPayment(order.id, p, 'reconcile');
      result = r.outcome;
      if (r.outcome === 'CONFIRMED') break;
    } else {
      await db().$transaction((tx) => upsertPaymentFromRazorpay(tx, order.id, p));
    }
  }
  return { orderId, result };
}

/**
 * Scheduled job: recover payments whose browser closed before the callback, expire reservations,
 * clean up orders stuck in CREATING and mark stale leads as abandoned.
 */
export async function runReconciliation(now = new Date()) {
  const summary = {
    reconciled: 0,
    confirmed: 0,
    reservationsExpired: 0,
    stuckOrders: 0,
    sessionsExpired: 0,
    leadsAbandoned: 0,
    errors: 0,
  };

  const expired = await db().seatReservation.updateMany({
    where: { status: 'ACTIVE', expiresAt: { lt: now } },
    data: { status: 'EXPIRED' },
  });
  summary.reservationsExpired = expired.count;

  const stuck = await db().order.findMany({
    where: { status: 'CREATING', createdAt: { lt: new Date(now.getTime() - 5 * 60_000) } },
    select: { id: true, reservationId: true },
  });
  for (const o of stuck) {
    await db().$transaction([
      db().order.update({ where: { id: o.id }, data: { status: 'FAILED', reviewReason: 'STUCK_CREATING' } }),
      ...(o.reservationId
        ? [
            db().seatReservation.updateMany({
              where: { id: o.reservationId, status: 'ACTIVE' },
              data: { status: 'RELEASED' },
            }),
          ]
        : []),
    ]);
  }
  summary.stuckOrders = stuck.length;

  const candidates = await db().order.findMany({
    where: {
      razorpayOrderId: { not: null },
      status: { in: ['CREATED', 'ATTEMPTED', 'FAILED', 'EXPIRED'] },
      createdAt: { gt: new Date(now.getTime() - 3 * 86_400_000), lt: new Date(now.getTime() - 2 * 60_000) },
      OR: [{ lastReconciledAt: null }, { lastReconciledAt: { lt: new Date(now.getTime() - 10 * 60_000) } }],
    },
    orderBy: { createdAt: 'desc' },
    take: 40,
    select: { id: true },
  });
  for (const c of candidates) {
    try {
      const r = await reconcileOrder(c.id);
      summary.reconciled++;
      if (r.result === 'CONFIRMED') summary.confirmed++;
    } catch (err) {
      summary.errors++;
      logger.error('reconcile failed', { orderId: c.id, error: err });
    }
  }

  // Orders untouched for 3 days whose seat hold is gone → EXPIRED (reconciliation window over).
  await db().order.updateMany({
    where: {
      status: { in: ['CREATED', 'ATTEMPTED', 'FAILED'] },
      createdAt: { lt: new Date(now.getTime() - 3 * 86_400_000) },
    },
    data: { status: 'EXPIRED' },
  });
  const sessions = await db().checkoutSession.updateMany({
    where: {
      status: { in: ['OPEN', 'ORDER_CREATED', 'FAILED'] },
      expiresAt: { lt: new Date(now.getTime() - 86_400_000) },
    },
    data: { status: 'EXPIRED' },
  });
  summary.sessionsExpired = sessions.count;
  const leads = await db().lead.updateMany({
    where: {
      status: { in: ['CHECKOUT_STARTED', 'PAYMENT_PENDING'] },
      lastActivityAt: { lt: new Date(now.getTime() - 86_400_000) },
    },
    data: { status: 'ABANDONED' },
  });
  summary.leadsAbandoned = leads.count;

  await db().auditLog.create({
    data: { actorType: 'SYSTEM', action: 'RECONCILIATION_RUN', entityType: 'System', metadata: summary },
  });
  return summary;
}

export { audit };
