import { route, Errors } from '@/lib/http';
import { publicJson } from '@/lib/public-cache';
import { getPublicBatch } from '@/features/batches/service';

export const GET = route(async () => {
  const b = await getPublicBatch();
  if (!b) throw Errors.notFound('Abhi koi batch open nahi hai.');
  return publicJson(
    {
      slug: 'zero-se-realistic-portrait',
      title: 'Zero se Realistic Portrait',
      totalClasses: b.totalClasses,
      accessDays: b.accessDays,
      language: 'hi-Latn',
      mode: 'Recorded classes + LIVE doubt sessions',
    },
    300,
  );
});
