import { z } from 'zod';
import { ok, route, Errors } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { getCheckoutStatus } from '@/features/payments/payment-service';

const tokenSchema = z
  .string()
  .min(20)
  .max(200)
  .regex(/^[\w.-]+$/);

/**
 * Private status lookup. The unguessable checkout token is sent in a header (not the URL) so it never
 * lands in access logs or browser history. Reconciles with Razorpay on demand if still pending.
 */
export const GET = route(
  async (req) => {
    const parsed = tokenSchema.safeParse(req.headers.get('x-checkout-token'));
    if (!parsed.success) throw Errors.unauthorized('Checkout token missing.');
    return ok(await getCheckoutStatus(parsed.data, { reconcile: true }));
  },
  { rateLimit: RATE_LIMITS.status },
);
