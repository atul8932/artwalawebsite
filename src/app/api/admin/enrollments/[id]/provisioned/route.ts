import { z } from 'zod';
import { ok } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { markProvisioned } from '@/features/admin/mutations';

export const POST = adminRoute<{ id: string }>(
  'enrollments:provision',
  async (_req, { params, admin }) => {
    await markProvisioned(z.string().uuid().parse(params.id), admin);
    return ok({ provisioned: true });
  },
  { mutating: true },
);
