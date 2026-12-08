import { route, Errors } from '@/lib/http';
import { publicJson } from '@/lib/public-cache';
import { getPublicAvailability, getPublicBatch } from '@/features/batches/service';

/** Short-lived public summary (5–15 s). Never used for seat decisions — checkout re-checks in the DB. */
export const GET = route(async () => {
  const b = await getPublicBatch();
  if (!b) throw Errors.notFound('Abhi koi batch open nahi hai.');
  const a = await getPublicAvailability(b.id);
  return publicJson(
    { ...a, enrollmentClosesAt: b.enrollmentClosesAt, serverTime: new Date().toISOString() },
    10,
    30,
  );
});
