import { z } from 'zod';
import { ok } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { resendNotifications } from '@/features/admin/mutations';

export const POST = adminRoute<{ id: string }>(
  'notifications:resend',
  async (_req, { params, admin }) => ok(await resendNotifications(z.string().uuid().parse(params.id), admin)),
  { mutating: true },
);
