import { ok, parseJson, route } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { createOrderRequestSchema } from '@/validations/checkout';
import { createPaymentOrder } from '@/features/payments/checkout-service';

/** The amount is never accepted from the client: it is computed from the batch's pricing rules. */
export const POST = route(
  async (req) => {
    const { checkoutToken, idempotencyKey } = await parseJson(req, createOrderRequestSchema);
    return ok(await createPaymentOrder(checkoutToken, idempotencyKey));
  },
  { sameOrigin: true, rateLimit: RATE_LIMITS.createOrder },
);
