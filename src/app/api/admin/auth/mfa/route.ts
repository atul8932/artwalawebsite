import { z } from 'zod';
import { db } from '@/lib/database/prisma';
import { ok, parseJson, route, Errors } from '@/lib/http';
import { rateLimit } from '@/lib/security/rate-limit';
import { getAdminContext } from '@/lib/auth/session';
import { verifyTotp } from '@/lib/auth/totp';
import { decryptSecret } from '@/lib/security/crypto';

const schema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
});

/** Second factor for a password-authenticated session. */
export const POST = route(
  async (req) => {
    const { code } = await parseJson(req, schema);
    const ctx = await getAdminContext();
    if (!ctx) throw Errors.unauthorized();
    const rl = await rateLimit({ name: 'admin-mfa', limit: 6, windowSeconds: 300 }, ctx.adminId);
    if (!rl.ok) throw Errors.rateLimited(rl.retryAfter);
    const user = await db().adminUser.findUniqueOrThrow({ where: { id: ctx.adminId } });
    if (!user.mfaEnabled || !user.mfaSecret) throw Errors.validation('MFA is not set up.');
    if (!verifyTotp(decryptSecret(user.mfaSecret), code, user.email))
      throw Errors.validation('Code galat hai.');
    await db().adminSession.update({ where: { id: ctx.sessionId }, data: { mfaVerified: true } });
    return ok({ next: 'dashboard' });
  },
  { sameOrigin: true },
);
