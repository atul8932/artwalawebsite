import { describe, expect, it } from 'vitest';
import { buildPriceLadder, selectPrice, type PricingRuleInput } from '@/features/batches/pricing';
import { canReserve, computeAvailability } from '@/features/batches/availability';

const close = new Date('2026-12-13T18:29:00Z');
const base = (r: Partial<PricingRuleInput>): PricingRuleInput => ({
  plan: 'BASIC',
  tier: 'LAUNCH',
  amountPaise: 149_900,
  compareAtPaise: 199_900,
  startsAt: null,
  endsAt: null,
  seatLimit: null,
  priority: 1,
  isActive: true,
  ...r,
});
const rules: PricingRuleInput[] = [
  base({ tier: 'FOUNDING', amountPaise: 99_900, seatLimit: 50, priority: 0 }),
  base({ tier: 'LAUNCH', amountPaise: 149_900, endsAt: close, priority: 1 }),
  base({ tier: 'REGULAR', amountPaise: 199_900, compareAtPaise: null, priority: 2 }),
  base({ plan: 'PRO', tier: 'REGULAR', amountPaise: 399_900, compareAtPaise: null, priority: 2 }),
];
const now = new Date('2026-12-08T06:00:00Z');

describe('pricing rules (server authoritative)', () => {
  it('founding price applies only while founding seats remain', () => {
    expect(selectPrice(rules, 'BASIC', now, { FOUNDING: 49 })?.amountPaise).toBe(99_900);
    expect(selectPrice(rules, 'BASIC', now, { FOUNDING: 50 })?.amountPaise).toBe(149_900);
  });
  it('launch price ends at its end time, then regular', () => {
    const r = rules.filter((x) => x.tier !== 'FOUNDING');
    expect(selectPrice(r, 'BASIC', now)?.tier).toBe('LAUNCH');
    expect(selectPrice(r, 'BASIC', new Date(close.getTime() + 1))?.amountPaise).toBe(199_900);
  });
  it('pro has its own price', () => {
    expect(selectPrice(rules, 'PRO', now)).toMatchObject({ amountPaise: 399_900, tier: 'REGULAR' });
  });
  it('ignores inactive or invalid rules and returns null if none apply', () => {
    expect(selectPrice([base({ isActive: false })], 'BASIC', now)).toBeNull();
    expect(selectPrice([base({ amountPaise: 0 })], 'BASIC', now)).toBeNull();
    expect(selectPrice([base({ amountPaise: 12.5 })], 'BASIC', now)).toBeNull();
    expect(selectPrice(rules, 'PRO', now, {}) && selectPrice([], 'PRO', now)).toBeNull();
  });
  it('ladder never shows an un-started founding tier, and marks it sold out once used up', () => {
    const noFounding = rules.filter((x) => x.tier !== 'FOUNDING');
    expect(buildPriceLadder(noFounding, 'BASIC', now).map((s) => `${s.tier}:${s.state}`)).toEqual([
      'LAUNCH:now',
      'REGULAR:coming',
    ]);
    const soldOut = buildPriceLadder(rules, 'BASIC', now, { FOUNDING: 50 });
    expect(soldOut.map((s) => `${s.tier}:${s.state}`)).toEqual([
      'FOUNDING:done',
      'LAUNCH:now',
      'REGULAR:coming',
    ]);
    expect(soldOut[0]!.soldOut).toBe(true);
    expect(buildPriceLadder(rules, 'BASIC', now, { FOUNDING: 3 })[0]).toMatchObject({
      tier: 'FOUNDING',
      state: 'now',
    });
  });
});

describe('seat availability', () => {
  const cfg = { totalCapacity: 200, proCapacity: 25, proCountsTowardTotal: true };
  it('counts confirmed + live reservations; pro seats are inside the total', () => {
    const a = computeAvailability(cfg, { BASIC: 150, PRO: 20 }, { BASIC: 10, PRO: 3 });
    expect(a).toMatchObject({
      filled: 170,
      totalRemaining: 17,
      proRemaining: 2,
      basicAvailable: true,
      proAvailable: true,
    });
  });
  it('pro sells out at its own cap', () => {
    const a = computeAvailability(cfg, { BASIC: 0, PRO: 24 }, { BASIC: 0, PRO: 1 });
    expect(canReserve(a, 'PRO')).toBe(false);
    expect(canReserve(a, 'BASIC')).toBe(true);
  });
  it('pro is unavailable when the whole batch is full even if pro seats remain', () => {
    const a = computeAvailability(cfg, { BASIC: 195, PRO: 5 }, { BASIC: 0, PRO: 0 });
    expect(a.totalRemaining).toBe(0);
    expect(canReserve(a, 'PRO')).toBe(false);
  });
  it('supports pro seats configured outside the total', () => {
    const a = computeAvailability(
      { ...cfg, proCountsTowardTotal: false },
      { BASIC: 200, PRO: 5 },
      { BASIC: 0, PRO: 0 },
    );
    expect(a.basicAvailable).toBe(false);
    expect(a.proAvailable).toBe(true);
    expect(a.filled).toBe(200);
  });
  it('never goes negative', () => {
    const a = computeAvailability(cfg, { BASIC: 250, PRO: 30 }, { BASIC: 5, PRO: 5 });
    expect(a.totalRemaining).toBe(0);
    expect(a.proRemaining).toBe(0);
  });
});
