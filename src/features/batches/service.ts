import 'server-only';
import { db, type Tx } from '@/lib/database/prisma';
import { cached, CacheKeys, invalidate } from '@/lib/cache';
import { env } from '@/config/env';
import { razorpayMode } from '@/lib/razorpay/client';
import { computeAvailability, type Availability, type PlanCounts } from './availability';
import { buildPriceLadder, selectPrice, type PricingRuleInput, type TierUsage } from './pricing';
import type { PlanCode, PriceTier } from '@/types/domain';
import { formatShortDateIST, weekdayIST } from '@/utils/time';

export const COURSE_SLUG = 'zero-se-realistic-portrait';

type Client = Tx | ReturnType<typeof db>;

export function batchLabel(b: { number: number | null; name: string | null; showNumber: boolean }): string {
  if (b.showNumber && b.number != null) return b.name?.trim() || `Batch ${b.number}`;
  return 'Batch';
}

/** The batch shown on the site: the earliest OPEN batch whose enrollment hasn't closed yet. */
export async function findDisplayBatch(client: Client = db(), now = new Date()) {
  return client.batch.findFirst({
    where: { status: 'OPEN', enrollmentClosesAt: { gt: now }, course: { slug: COURSE_SLUG } },
    orderBy: [{ enrollmentClosesAt: 'asc' }],
    include: { pricingRules: true, course: { include: { plans: true } } },
  });
}
export type BatchWithRules = NonNullable<Awaited<ReturnType<typeof findDisplayBatch>>>;

export function isEnrollmentOpen(
  b: { status: string; enrollmentOpensAt: Date; enrollmentClosesAt: Date },
  now = new Date(),
) {
  return b.status === 'OPEN' && b.enrollmentOpensAt <= now && now < b.enrollmentClosesAt;
}

export function isPlanActive(b: BatchWithRules, plan: PlanCode) {
  const coursePlan = b.course.plans.find((p) => p.code === plan);
  if (!coursePlan?.isActive) return false;
  return plan === 'PRO' ? b.proActive : b.basicActive;
}

export interface SeatUsage {
  confirmed: PlanCounts;
  reserved: PlanCounts;
  tierUsage: Record<PlanCode, TierUsage>;
}

/** Authoritative seat usage straight from the database (call inside the locking transaction). */
export async function loadSeatUsage(
  client: Client,
  batchId: string,
  now = new Date(),
  excludeReservationId?: string,
): Promise<SeatUsage> {
  const [enr, res, resTiers, prior] = await Promise.all([
    client.enrollment.groupBy({
      by: ['plan', 'priceTier'],
      where: { batchId, status: 'CONFIRMED', order: { livemode: razorpayMode() === 'live' } },
      _count: { _all: true },
    }),
    client.seatReservation.groupBy({
      by: ['plan'],
      where: {
        batchId,
        status: 'ACTIVE',
        expiresAt: { gt: now },
        ...(excludeReservationId ? { id: { not: excludeReservationId } } : {}),
      },
      _count: { _all: true },
    }),
    client.order.groupBy({
      by: ['plan', 'priceTier'],
      where: {
        batchId,
        reservation: {
          status: 'ACTIVE',
          expiresAt: { gt: now },
          ...(excludeReservationId ? { id: { not: excludeReservationId } } : {}),
        },
      },
      _count: { _all: true },
    }),
    client.batch.findUnique({ where: { id: batchId }, select: { priorBasicSold: true, priorProSold: true } }),
  ]);
  const confirmed: PlanCounts = { BASIC: 0, PRO: 0 };
  const reserved: PlanCounts = { BASIC: 0, PRO: 0 };
  const tierUsage: Record<PlanCode, TierUsage> = { BASIC: {}, PRO: {} };
  for (const r of enr) {
    confirmed[r.plan] += r._count._all;
    tierUsage[r.plan][r.priceTier as PriceTier] =
      (tierUsage[r.plan][r.priceTier as PriceTier] ?? 0) + r._count._all;
  }
  // Offline enrollments from before the website count as sold seats (they are not in the tier counts).
  confirmed.BASIC += prior?.priorBasicSold ?? 0;
  confirmed.PRO += prior?.priorProSold ?? 0;
  for (const r of res) reserved[r.plan] += r._count._all;
  for (const r of resTiers) {
    tierUsage[r.plan][r.priceTier as PriceTier] =
      (tierUsage[r.plan][r.priceTier as PriceTier] ?? 0) + r._count._all;
  }
  return { confirmed, reserved, tierUsage };
}

export function availabilityFor(
  b: { totalCapacity: number; proCapacity: number; proCountsTowardTotal: boolean },
  u: SeatUsage,
): Availability {
  return computeAvailability(b, u.confirmed, u.reserved);
}

export function rulesOf(b: BatchWithRules): PricingRuleInput[] {
  return b.pricingRules.map((r) => ({
    plan: r.plan,
    tier: r.tier,
    amountPaise: r.amountPaise,
    compareAtPaise: r.compareAtPaise,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    seatLimit: r.seatLimit,
    priority: r.priority,
    isActive: r.isActive,
  }));
}

export function priceFor(b: BatchWithRules, plan: PlanCode, usage: SeatUsage, now = new Date()) {
  return selectPrice(rulesOf(b), plan, now, usage.tierUsage[plan]);
}

// ----- Public (cached) view -----

export interface PublicBatch {
  id: string;
  label: string;
  startDateText: string;
  startWeekday: string;
  startsAt: string;
  enrollmentClosesAt: string;
  enrollmentOpen: boolean;
  totalCapacity: number;
  proCapacity: number;
  accessDays: number;
  totalClasses: number;
  plans: {
    BASIC: PublicPlanPrice | null;
    PRO: PublicPlanPrice | null;
  };
  ladder: {
    tier: PriceTier;
    amountPaise: number;
    state: 'done' | 'now' | 'coming';
    soldOut: boolean;
    endsAt: string | null;
  }[];
}
export interface PublicPlanPrice {
  amountPaise: number;
  compareAtPaise: number | null;
  tier: PriceTier;
  active: boolean;
}
export interface PublicAvailability {
  batchId: string;
  filled: number;
  /** Students who bought each plan (includes offline enrollments entered by the admin). */
  basicJoined: number;
  proJoined: number;
  totalCapacity: number;
  proRemaining: number;
  basicAvailable: boolean;
  proAvailable: boolean;
}

export async function loadPublicBatch(): Promise<PublicBatch | null> {
  const now = new Date();
  const b = await findDisplayBatch(db(), now);
  if (!b) return null;
  const usage = await loadSeatUsage(db(), b.id, now);
  const rules = rulesOf(b);
  const plan = (code: PlanCode): PublicPlanPrice | null => {
    const p = selectPrice(rules, code, now, usage.tierUsage[code]);
    return p
      ? {
          amountPaise: p.amountPaise,
          compareAtPaise: p.compareAtPaise,
          tier: p.tier,
          active: isPlanActive(b, code),
        }
      : null;
  };
  return {
    id: b.id,
    label: batchLabel(b),
    startDateText: formatShortDateIST(b.startsAt),
    startWeekday: weekdayIST(b.startsAt),
    startsAt: b.startsAt.toISOString(),
    enrollmentClosesAt: b.enrollmentClosesAt.toISOString(),
    enrollmentOpen: isEnrollmentOpen(b, now),
    totalCapacity: b.totalCapacity,
    proCapacity: b.proCapacity,
    accessDays: b.accessDays,
    totalClasses: b.course.totalClasses,
    plans: { BASIC: plan('BASIC'), PRO: plan('PRO') },
    ladder: buildPriceLadder(rules, 'BASIC', now, usage.tierUsage.BASIC).map((s) => ({
      ...s,
      endsAt: s.endsAt?.toISOString() ?? null,
    })),
  };
}

/** Cached briefly: the price shown publicly; checkout always re-computes from the DB. */
export function getPublicBatch(): Promise<PublicBatch | null> {
  return cached(CacheKeys.currentBatch, Math.min(env().CACHE_TTL_AVAILABILITY * 3, 60), loadPublicBatch);
}

export async function loadPublicAvailability(batchId: string): Promise<PublicAvailability | null> {
  const b = await db().batch.findUnique({ where: { id: batchId } });
  if (!b) return null;
  const usage = await loadSeatUsage(db(), b.id);
  const a = availabilityFor(b, usage);
  return {
    batchId: b.id,
    filled: a.filled,
    basicJoined: usage.confirmed.BASIC,
    proJoined: usage.confirmed.PRO,
    totalCapacity: b.totalCapacity,
    proRemaining: a.proRemaining,
    basicAvailable: a.basicAvailable && b.basicActive,
    proAvailable: a.proAvailable && b.proActive,
  };
}

export function getPublicAvailability(batchId: string): Promise<PublicAvailability | null> {
  return cached(CacheKeys.availability(batchId), env().CACHE_TTL_AVAILABILITY, () =>
    loadPublicAvailability(batchId),
  );
}

export async function invalidateBatchCaches(batchId?: string) {
  await invalidate(
    CacheKeys.currentBatch,
    CacheKeys.course,
    ...(batchId ? [CacheKeys.availability(batchId)] : []),
  );
}
