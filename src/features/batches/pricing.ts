import type { PlanCode, PriceTier } from '@/types/domain';

export interface PricingRuleInput {
  plan: PlanCode;
  tier: PriceTier;
  amountPaise: number;
  compareAtPaise: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  seatLimit: number | null;
  priority: number;
  isActive: boolean;
}

/** Seats already used per tier (confirmed enrollments + live reservations at that tier). */
export type TierUsage = Partial<Record<PriceTier, number>>;

export interface SelectedPrice {
  plan: PlanCode;
  tier: PriceTier;
  amountPaise: number;
  compareAtPaise: number | null;
  endsAt: Date | null;
}

function inWindow(rule: PricingRuleInput, now: Date) {
  if (rule.startsAt && now < rule.startsAt) return false;
  if (rule.endsAt && now >= rule.endsAt) return false;
  return true;
}

export function isTierExhausted(rule: PricingRuleInput, usage: TierUsage): boolean {
  return rule.seatLimit != null && (usage[rule.tier] ?? 0) >= rule.seatLimit;
}

/**
 * Server-authoritative price for a plan. The first active rule (lowest priority number) whose time
 * window contains `now` and whose seat limit is not exhausted wins. Returns null if nothing applies
 * (the plan then cannot be purchased).
 */
export function selectPrice(
  rules: PricingRuleInput[],
  plan: PlanCode,
  now: Date,
  usage: TierUsage = {},
): SelectedPrice | null {
  const candidates = rules
    .filter((r) => r.plan === plan && r.isActive && Number.isInteger(r.amountPaise) && r.amountPaise > 0)
    .sort((a, b) => a.priority - b.priority);
  for (const r of candidates) {
    if (!inWindow(r, now) || isTierExhausted(r, usage)) continue;
    return {
      plan,
      tier: r.tier,
      amountPaise: r.amountPaise,
      compareAtPaise: r.compareAtPaise,
      endsAt: r.endsAt,
    };
  }
  return null;
}

export type LadderState = 'done' | 'now' | 'coming';
export interface LadderStep {
  tier: PriceTier;
  amountPaise: number;
  state: LadderState;
  /** Only for done founding tier: was it closed because seats ran out (true) or because time ended. */
  soldOut: boolean;
  endsAt: Date | null;
}

/**
 * Builds the Founding → Launch → Regular ladder shown on the Basic card. A founding step is only
 * shown once it is genuinely over (sold out / ended) or currently running — never invented.
 */
export function buildPriceLadder(
  rules: PricingRuleInput[],
  plan: PlanCode,
  now: Date,
  usage: TierUsage = {},
): LadderStep[] {
  const current = selectPrice(rules, plan, now, usage);
  const order: PriceTier[] = ['FOUNDING', 'LAUNCH', 'REGULAR'];
  const steps: LadderStep[] = [];
  let passedCurrent = false;
  for (const tier of order) {
    const r = rules.find((x) => x.plan === plan && x.tier === tier && x.isActive);
    if (!r) continue;
    const isNow = current?.tier === tier;
    let state: LadderState;
    if (isNow) state = 'now';
    else if (passedCurrent || !current) state = 'coming';
    else state = 'done';
    if (isNow) passedCurrent = true;
    // Founding is shown only when it was real: running now, or finished.
    if (tier === 'FOUNDING' && state === 'coming') continue;
    steps.push({
      tier,
      amountPaise: r.amountPaise,
      state,
      soldOut: isTierExhausted(r, usage),
      endsAt: r.endsAt,
    });
  }
  return steps;
}
