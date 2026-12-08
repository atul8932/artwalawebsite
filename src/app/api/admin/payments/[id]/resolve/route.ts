import { z } from 'zod';
import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { resolveReviewByEnrolling } from '@/features/admin/mutations';

const body = z.object({ confirm: z.literal('ENROLL') });
export const POST = adminRoute<{ id: string }>(
  'payments:resolve-review',
  async (req, { params, admin }) => {
    await parseJson(req, body);
    return ok(await resolveReviewByEnrolling(z.string().uuid().parse(params.id), admin));
  },
  { mutating: true },
);
