import { ok, parseJson, route } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { leadRequestSchema } from '@/validations/checkout';
import { captureLead } from '@/features/payments/checkout-service';

export const POST = route(
  async (req, { ip }) => {
    const input = await parseJson(req, leadRequestSchema);
    const r = await captureLead(input, { ip, userAgent: req.headers.get('user-agent') });
    return ok(r, { status: 201 });
  },
  { sameOrigin: true, rateLimit: RATE_LIMITS.lead },
);
