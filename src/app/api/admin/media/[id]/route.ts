import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { deleteMedia, updateAlt } from '@/features/media/service';

const body = z.object({ alt: z.string().max(200).nullable() }).strict();

export const PATCH = adminRoute<{ id: string }>(
  'content:manage',
  async (req, { params, admin }) =>
    ok(await updateAlt(z.string().uuid().parse(params.id), (await parseJson(req, body)).alt, admin)),
  { mutating: true },
);

export const DELETE = adminRoute<{ id: string }>(
  'content:manage',
  async (_req, { params, admin }) => {
    await deleteMedia(z.string().uuid().parse(params.id), admin);
    revalidatePath('/admin/media');
    return ok({ deleted: true });
  },
  { mutating: true },
);
