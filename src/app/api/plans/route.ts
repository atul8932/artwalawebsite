import { route, Errors } from '@/lib/http';
import { publicJson } from '@/lib/public-cache';
import { getPublicBatch } from '@/features/batches/service';

export const GET = route(async () => {
  const b = await getPublicBatch();
  if (!b) throw Errors.notFound('Abhi koi batch open nahi hai.');
  return publicJson({ batchId: b.id, plans: b.plans, ladder: b.ladder, proCapacity: b.proCapacity }, 15);
});
