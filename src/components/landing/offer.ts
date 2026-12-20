import type { PublicBatch } from '@/features/batches/service';

/** The crossed-out "regular" price shown next to the offer price (paise), or null. */
export function listPricePaise(batch: PublicBatch): number | null {
  const basic = batch.plans.BASIC;
  if (!basic) return null;
  const regular = batch.ladder.find((s) => s.tier === 'REGULAR')?.amountPaise ?? null;
  const v = basic.compareAtPaise ?? regular;
  return v != null && v > basic.amountPaise ? v : null;
}
