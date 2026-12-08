import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { db } from '@/lib/database/prisma';
import { batchInputSchema, createBatch } from '@/features/admin/mutations';
import { availabilityFor, loadSeatUsage } from '@/features/batches/service';

export const GET = adminRoute('batches:view', async () => {
  const batches = await db().batch.findMany({
    orderBy: { startsAt: 'desc' },
    take: 50,
    include: { pricingRules: true },
  });
  const now = new Date();
  const withAvailability = await Promise.all(
    batches.map(async (b) => {
      const usage = await loadSeatUsage(db(), b.id, now);
      return { ...b, usage, availability: availabilityFor(b, usage) };
    }),
  );
  return ok(withAvailability);
});

export const POST = adminRoute(
  'batches:manage',
  async (req, { admin }) =>
    ok(await createBatch(await parseJson(req, batchInputSchema), admin), { status: 201 }),
  { mutating: true },
);
