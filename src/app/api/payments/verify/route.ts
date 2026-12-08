import { ok, parseJson, route } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { verifyRequestSchema } from '@/validations/checkout';
import { verifyCheckoutPayment } from '@/features/payments/payment-service';

export const POST = route(
  async (req) => {
    const input = await parseJson(req, verifyRequestSchema);
    return ok(await verifyCheckoutPayment(input));
  },
  { sameOrigin: true, rateLimit: RATE_LIMITS.verify },
);
