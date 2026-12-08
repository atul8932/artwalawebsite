import { z } from 'zod';
import { ok } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { reconcileOrder } from '@/features/payments/payment-service';

export const POST = adminRoute<{ id: string }>(
  'payments:reconcile',
  async (_req, { params }) => ok(await reconcileOrder(z.string().uuid().parse(params.id))),
  { mutating: true },
);
