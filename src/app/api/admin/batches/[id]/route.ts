import { z } from 'zod';
import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { batchInputSchema, updateBatch } from '@/features/admin/mutations';

export const PATCH = adminRoute<{ id: string }>(
  'batches:manage',
  async (req, { params, admin }) =>
    ok(await updateBatch(z.string().uuid().parse(params.id), await parseJson(req, batchInputSchema), admin)),
  { mutating: true },
);
