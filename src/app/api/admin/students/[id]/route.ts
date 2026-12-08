import { ok, Errors } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { studentDetail } from '@/features/admin/queries';
import { z } from 'zod';

export const GET = adminRoute<{ id: string }>('students:view', async (_req, { params }) => {
  const id = z.string().uuid().parse(params.id);
  const s = await studentDetail(id);
  if (!s) throw Errors.notFound();
  return ok(s);
});
