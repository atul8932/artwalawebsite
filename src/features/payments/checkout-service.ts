import 'server-only';
import { db, lockBatch, lockCheckoutSession } from '@/lib/database/prisma';
import { Errors, AppError } from '@/lib/http';
import { randomToken, sha256Hex, hashIp } from '@/lib/security/crypto';
import { signToken, verifyToken } from '@/lib/security/signed-token';
import { logger } from '@/lib/logger';
import { razorpay, razorpayMode, RazorpayError } from '@/lib/razorpay/client';
import {
  availabilityFor,
  batchLabel,
  findDisplayBatch,
  invalidateBatchCaches,
  isEnrollmentOpen,
  isPlanActive,
  loadSeatUsage,
  priceFor,
} from '@/features/batches/service';
import { canReserve } from '@/features/batches/availability';
import { CONSENT_TEXT, type leadRequestSchema } from '@/validations/checkout';
import type { z } from 'zod';
import type { PlanCode } from '@/types/domain';
import { formatShortDateIST } from '@/utils/time';
import { formatINR } from '@/utils/money';

const LEAD_TOKEN_TTL = 2 * 60 * 60; // 2h
const CHECKOUT_TTL_MS = 2 * 60 * 60 * 1000; // 2h

export const ERR = {
  closed: () =>
    Errors.conflict(
      'ENROLLMENT_CLOSED',
      'Is batch ka enrollment band ho gaya hai. Agle batch ke liye WhatsApp pe contact karo.',
    ),
  planInactive: () => Errors.conflict('PLAN_UNAVAILABLE', 'Yeh plan abhi available nahi hai.'),
  soldOut: (plan: PlanCode) =>
    Errors.conflict(
      'SOLD_OUT',
      plan === 'PRO'
        ? 'Pro ki saari seats bhar gayi hain. Basic plan choose kar sakte ho.'
        : 'Is batch ki saari seats bhar gayi hain.',
    ),
  sessionExpired: () =>
    Errors.conflict('CHECKOUT_EXPIRED', 'Checkout expire ho gaya. Please details dobara bharo.'),
  gateway: () => Errors.unavailable('Payment gateway abhi respond nahi kar raha. 1–2 minute baad try karo.'),
};

type LeadInput = z.infer<typeof leadRequestSchema>;

// ---------- Step 1: lead ----------

export async function captureLead(input: LeadInput, meta: { ip: string; userAgent: string | null }) {
  const now = new Date();
  const batch = await findDisplayBatch(db(), now);
  if (!batch || !isEnrollmentOpen(batch, now)) throw ERR.closed();
  if (!isPlanActive(batch, input.plan)) throw ERR.planInactive();

  const ipHash = hashIp(meta.ip);
  const ua = meta.userAgent?.slice(0, 300) ?? null;
  const utm = input.utm ?? {};

  const lead = await db().$transaction(async (tx) => {
    const existing = await tx.lead.findUnique({
      where: { batchId_phone: { batchId: batch.id, phone: input.phone } },
    });
    const lead = existing
      ? await tx.lead.update({
          where: { id: existing.id },
          data: {
            name: input.name,
            ...(input.email ? { email: input.email } : {}),
            plan: input.plan,
            marketingConsent: input.marketingConsent,
            lastActivityAt: now,
            status:
              existing.status === 'CONVERTED'
                ? 'CONVERTED'
                : existing.status === 'ABANDONED'
                  ? 'NEW'
                  : existing.status,
            // keep first-touch attribution; fill only if missing
            utmSource: existing.utmSource ?? utm.source,
            utmMedium: existing.utmMedium ?? utm.medium,
            utmCampaign: existing.utmCampaign ?? utm.campaign,
            utmContent: existing.utmContent ?? utm.content,
            utmTerm: existing.utmTerm ?? utm.term,
          },
        })
      : await tx.lead.create({
          data: {
            batchId: batch.id,
            name: input.name,
            phone: input.phone,
            email: input.email,
            plan: input.plan,
            marketingConsent: input.marketingConsent,
            source: input.source ?? 'landing',
            utmSource: utm.source,
            utmMedium: utm.medium,
            utmCampaign: utm.campaign,
            utmContent: utm.content,
            utmTerm: utm.term,
            referrer: input.referrer,
          },
        });

    // Consent trail: record terms acceptance each time, marketing only when it changes.
    const lastMarketing = await tx.consentRecord.findFirst({
      where: { phone: input.phone, type: 'MARKETING' },
      orderBy: { createdAt: 'desc' },
    });
    const records = [
      {
        type: 'TERMS' as const,
        granted: true,
        textVersion: CONSENT_TEXT.terms.version,
        text: CONSENT_TEXT.terms.text,
      },
    ];
    if (!lastMarketing || lastMarketing.granted !== input.marketingConsent) {
      records.push({
        type: 'MARKETING' as const,
        granted: input.marketingConsent,
        textVersion: CONSENT_TEXT.marketing.version,
        text: CONSENT_TEXT.marketing.text,
      } as never);
    }
    await tx.consentRecord.createMany({
      data: records.map((r) => ({ ...r, leadId: lead.id, phone: input.phone, ipHash, userAgent: ua })),
    });
    return lead;
  });

  return { leadId: lead.id, leadToken: signToken('lead', lead.id, LEAD_TOKEN_TTL) };
}

// ---------- Step 1b: checkout session ----------

export async function startCheckoutSession(leadToken: string, plan: PlanCode) {
  const leadId = verifyToken('lead', leadToken);
  if (!leadId) throw ERR.sessionExpired();
  const now = new Date();
  const lead = await db().lead.findUnique({ where: { id: leadId } });
  if (!lead || !lead.batchId) throw ERR.sessionExpired();
  const batch = await findDisplayBatch(db(), now);
  if (!batch || batch.id !== lead.batchId || !isEnrollmentOpen(batch, now)) throw ERR.closed();
  if (!isPlanActive(batch, plan)) throw ERR.planInactive();

  const usage = await loadSeatUsage(db(), batch.id, now);
  const avail = availabilityFor(batch, usage);
  if (!canReserve(avail, plan)) throw ERR.soldOut(plan);
  const price = priceFor(batch, plan, usage, now);
  if (!price) throw ERR.planInactive();

  const token = randomToken(32);
  await db().$transaction([
    db().checkoutSession.create({
      data: {
        tokenHash: sha256Hex(token),
        leadId: lead.id,
        batchId: batch.id,
        plan,
        expiresAt: new Date(now.getTime() + CHECKOUT_TTL_MS),
      },
    }),
    db().lead.update({
      where: { id: lead.id },
      data: {
        plan,
        status: lead.status === 'CONVERTED' ? 'CONVERTED' : 'CHECKOUT_STARTED',
        lastActivityAt: now,
      },
    }),
  ]);

  return {
    checkoutToken: token,
    summary: {
      plan,
      planName: plan === 'PRO' ? 'Pro plan' : 'Basic plan',
      amountPaise: price.amountPaise,
      amountText: formatINR(price.amountPaise),
      batchLabel: batchLabel(batch),
      startDateText: formatShortDateIST(batch.startsAt),
      name: lead.name,
    },
  };
}

export async function sessionByToken(token: string) {
  return db().checkoutSession.findUnique({
    where: { tokenHash: sha256Hex(token) },
    include: { lead: true },
  });
}

// ---------- Step 2: create (or reuse) a Razorpay order ----------

export interface CheckoutOrderResponse {
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: 'INR';
  reservationExpiresAt: string;
  prefill: { name: string; email: string; contact: string };
  description: string;
}

export async function createPaymentOrder(
  checkoutToken: string,
  idempotencyKey: string,
): Promise<CheckoutOrderResponse> {
  // Fail fast BEFORE any order/seat reservation is written: missing gateway keys used to throw after
  // the order was created, leaving it stuck in CREATING (and every retry stuck on ORDER_IN_PROGRESS).
  let keyId: string;
  try {
    keyId = razorpay.publicKeyId();
  } catch (err) {
    logger.error('razorpay is not configured', { error: err });
    throw Errors.unavailable('Payments abhi setup ho rahe hain.');
  }

  const session = await sessionByToken(checkoutToken);
  if (!session) throw ERR.sessionExpired();

  const prepared = await db().$transaction(
    async (tx) => {
      await lockCheckoutSession(tx, session.id);
      const now = new Date();
      const s = await tx.checkoutSession.findUniqueOrThrow({ where: { id: session.id } });
      if (s.status === 'COMPLETED')
        throw Errors.conflict('ALREADY_PAID', 'Is checkout ka payment ho chuka hai.');
      if (s.expiresAt <= now || s.status === 'EXPIRED') throw ERR.sessionExpired();

      // Idempotency 1: the very same request replayed.
      const sameKey = await tx.order.findUnique({
        where: { idempotencyKey },
        include: { reservation: true },
      });
      if (sameKey) {
        if (sameKey.checkoutSessionId !== s.id)
          throw Errors.conflict('IDEMPOTENCY_MISMATCH', 'Invalid request.');
        if (sameKey.status === 'CREATING')
          throw Errors.conflict('ORDER_IN_PROGRESS', 'Payment shuru ho raha hai, ek second...');
        if (sameKey.razorpayOrderId && sameKey.reservation && sameKey.reservation.expiresAt > now)
          return { reuse: sameKey, sessionId: s.id };
      }

      // Idempotency 2: a still-valid order for this checkout (user clicked Pay again / reopened Razorpay).
      const open = await tx.order.findFirst({
        where: {
          checkoutSessionId: s.id,
          status: { in: ['CREATING', 'CREATED', 'ATTEMPTED', 'FAILED'] },
          reservation: { status: 'ACTIVE', expiresAt: { gt: new Date(now.getTime() + 60_000) } },
        },
        orderBy: { createdAt: 'desc' },
        include: { reservation: true },
      });
      if (open?.status === 'CREATING')
        throw Errors.conflict('ORDER_IN_PROGRESS', 'Payment shuru ho raha hai, ek second...');
      if (open?.razorpayOrderId) return { reuse: open, sessionId: s.id };

      // Fresh order: lock the batch row so seat checks are serialised across all servers.
      await lockBatch(tx, s.batchId);
      const batch = await findDisplayBatch(tx, now);
      if (!batch || batch.id !== s.batchId || !isEnrollmentOpen(batch, now)) throw ERR.closed();
      if (!isPlanActive(batch, s.plan)) throw ERR.planInactive();

      // Release any stale reservation this session still holds before counting.
      await tx.seatReservation.updateMany({
        where: { checkoutSessionId: s.id, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      });
      const usage = await loadSeatUsage(tx, batch.id, now);
      if (!canReserve(availabilityFor(batch, usage), s.plan)) throw ERR.soldOut(s.plan);
      const price = priceFor(batch, s.plan, usage, now);
      if (!price) throw ERR.planInactive();

      const reservation = await tx.seatReservation.create({
        data: {
          batchId: batch.id,
          checkoutSessionId: s.id,
          plan: s.plan,
          expiresAt: new Date(now.getTime() + batch.reservationMinutes * 60_000),
        },
      });
      const order = await tx.order.create({
        data: {
          checkoutSessionId: s.id,
          batchId: batch.id,
          reservationId: reservation.id,
          plan: s.plan,
          priceTier: price.tier,
          amountPaise: price.amountPaise,
          currency: 'INR',
          receipt: 'aw_' + randomToken(9),
          idempotencyKey,
          livemode: razorpayMode() === 'live',
          status: 'CREATING',
        },
        include: { reservation: true },
      });
      await tx.checkoutSession.update({ where: { id: s.id }, data: { status: 'ORDER_CREATED' } });
      await tx.lead.update({
        where: { id: s.leadId },
        data: { status: 'PAYMENT_PENDING', lastActivityAt: now },
      });
      return { create: order, sessionId: s.id };
    },
    { timeout: 15_000, maxWait: 5_000 },
  );

  const lead = session.lead;
  const base = {
    keyId,
    currency: 'INR' as const,
    prefill: { name: lead.name, email: lead.email, contact: '+91' + lead.phone },
  };

  if ('reuse' in prepared && prepared.reuse) {
    const o = prepared.reuse;
    return {
      ...base,
      razorpayOrderId: o.razorpayOrderId!,
      amountPaise: o.amountPaise,
      reservationExpiresAt: o.reservation!.expiresAt.toISOString(),
      description: describe(o.plan),
    };
  }

  const order = prepared.create!;
  try {
    const rzp = await razorpay.createOrder({
      amountPaise: order.amountPaise,
      receipt: order.receipt,
      notes: { order_ref: order.id, plan: order.plan, batch_id: order.batchId },
    });
    if (rzp.amount !== order.amountPaise || rzp.currency !== 'INR')
      throw new Error('Razorpay order amount mismatch');
    await db().order.update({
      where: { id: order.id },
      data: { razorpayOrderId: rzp.id, status: 'CREATED' },
    });
    await invalidateBatchCaches(order.batchId);
    return {
      ...base,
      razorpayOrderId: rzp.id,
      amountPaise: order.amountPaise,
      reservationExpiresAt: order.reservation!.expiresAt.toISOString(),
      description: describe(order.plan),
    };
  } catch (err) {
    logger.error('razorpay order creation failed', { orderId: order.id, error: err });
    await db().$transaction([
      db().order.update({
        where: { id: order.id },
        data: { status: 'FAILED', reviewReason: 'GATEWAY_ORDER_CREATE_FAILED' },
      }),
      db().seatReservation.update({ where: { id: order.reservationId! }, data: { status: 'RELEASED' } }),
    ]);
    if (err instanceof AppError) throw err;
    if (err instanceof RazorpayError && err.code === 'NOT_CONFIGURED')
      throw Errors.unavailable('Payments abhi setup ho rahe hain.');
    throw ERR.gateway();
  }
}

function describe(plan: PlanCode) {
  return plan === 'PRO' ? 'Zero se Realistic Portrait · Pro' : 'Zero se Realistic Portrait · Basic';
}
