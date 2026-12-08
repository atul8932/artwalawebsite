import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { createRefund, refundInputSchema } from '@/features/admin/mutations';

/** OWNER only (+MFA when enforced); requires typing REFUND; fully audited. */
export const POST = adminRoute(
  'refunds:create',
  async (req, { admin }) =>
    ok(await createRefund(await parseJson(req, refundInputSchema), admin), { status: 201 }),
  { mutating: true },
);
