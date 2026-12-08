import type { PlanCode } from '@/types/domain';

export interface CapacityConfig {
  totalCapacity: number;
  proCapacity: number;
  proCountsTowardTotal: boolean;
}
export interface PlanCounts {
  BASIC: number;
  PRO: number;
}

export interface Availability {
  /** Seats counted against the batch total that are confirmed (paid). Shown publicly as "filled". */
  filled: number;
  totalRemaining: number;
  proRemaining: number;
  basicAvailable: boolean;
  proAvailable: boolean;
}

/**
 * Pure seat arithmetic. "reserved" = live, unexpired checkout reservations. Pro seats count toward the
 * batch total unless configured otherwise.
 */
export function computeAvailability(
  cfg: CapacityConfig,
  confirmed: PlanCounts,
  reserved: PlanCounts,
): Availability {
  const proUsed = confirmed.PRO + reserved.PRO;
  const usedTotal = confirmed.BASIC + reserved.BASIC + (cfg.proCountsTowardTotal ? proUsed : 0);
  const totalRemaining = Math.max(0, cfg.totalCapacity - usedTotal);
  let proRemaining = Math.max(0, cfg.proCapacity - proUsed);
  if (cfg.proCountsTowardTotal) proRemaining = Math.min(proRemaining, totalRemaining);
  const filled = confirmed.BASIC + (cfg.proCountsTowardTotal ? confirmed.PRO : 0);
  return {
    filled,
    totalRemaining,
    proRemaining,
    basicAvailable: totalRemaining > 0,
    proAvailable: proRemaining > 0,
  };
}

export function canReserve(a: Availability, plan: PlanCode): boolean {
  return plan === 'PRO' ? a.proAvailable : a.basicAvailable;
}
