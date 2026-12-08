import { z } from 'zod';
import { db } from '@/lib/database/prisma';
import { ok, parseJson, route, Errors } from '@/lib/http';
import { getAdminContext } from '@/lib/auth/session';
import { newTotpSecret, totpFor, verifyTotp } from '@/lib/auth/totp';
import { encryptSecret, decryptSecret } from '@/lib/security/crypto';
import { kv } from '@/lib/redis';

/**
 * Enrol an authenticator app. GET issues a pending secret (kept 10 min server-side); POST confirms it
 * with a valid code. Only possible for a session whose user has no MFA yet (or has already passed MFA).
 */
export const GET = route(async () => {
  const ctx = await getAdminContext();
  if (!ctx) throw Errors.unauthorized();
  if (ctx.mfaEnabled && !ctx.mfaVerified) throw Errors.forbidden();
  const secret = newTotpSecret();
  await (await kv()).set(`aw:mfa-pending:${ctx.sessionId}`, encryptSecret(secret), { ttlSeconds: 600 });
  return ok({ secret, otpauthUri: totpFor(secret, ctx.email).toString() });
});

const schema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
});
export const POST = route(
  async (req) => {
    const { code } = await parseJson(req, schema);
    const ctx = await getAdminContext();
    if (!ctx) throw Errors.unauthorized();
    if (ctx.mfaEnabled && !ctx.mfaVerified) throw Errors.forbidden();
    const store = await kv();
    const boxed = await store.get(`aw:mfa-pending:${ctx.sessionId}`);
    if (!boxed) throw Errors.validation('Setup expire ho gaya, page refresh karo.');
    const secret = decryptSecret(boxed);
    if (!verifyTotp(secret, code, ctx.email)) throw Errors.validation('Code galat hai.');
    await db().$transaction([
      db().adminUser.update({
        where: { id: ctx.adminId },
        data: { mfaEnabled: true, mfaSecret: encryptSecret(secret) },
      }),
      db().adminSession.update({ where: { id: ctx.sessionId }, data: { mfaVerified: true } }),
      db().adminSession.deleteMany({ where: { adminUserId: ctx.adminId, id: { not: ctx.sessionId } } }),
      db().auditLog.create({
        data: {
          actorType: 'ADMIN',
          actorId: ctx.adminId,
          action: 'ADMIN_MFA_ENABLED',
          entityType: 'AdminUser',
          entityId: ctx.adminId,
        },
      }),
    ]);
    await store.del(`aw:mfa-pending:${ctx.sessionId}`);
    return ok({ enabled: true });
  },
  { sameOrigin: true },
);
