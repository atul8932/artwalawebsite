import { ok, parseJson, route } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { failureReportSchema } from '@/validations/checkout';
import { recordClientFailure } from '@/features/payments/payment-service';

/** Informational: the browser reports a cancel/failure. Money state only changes via Razorpay data. */
export const POST = route(
  async (req) => {
    const b = await parseJson(req, failureReportSchema);
    await recordClientFailure(b.checkoutToken, b.kind, b.code);
    return ok({ recorded: true });
  },
  { sameOrigin: true, rateLimit: RATE_LIMITS.verify },
);
