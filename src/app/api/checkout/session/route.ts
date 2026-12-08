import { ok, parseJson, route } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { checkoutSessionRequestSchema } from '@/validations/checkout';
import { startCheckoutSession } from '@/features/payments/checkout-service';

export const POST = route(
  async (req) => {
    const { leadToken, plan } = await parseJson(req, checkoutSessionRequestSchema);
    return ok(await startCheckoutSession(leadToken, plan), { status: 201 });
  },
  { sameOrigin: true, rateLimit: RATE_LIMITS.checkout },
);
