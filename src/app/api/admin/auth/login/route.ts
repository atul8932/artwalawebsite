import { z } from 'zod';
import { db } from '@/lib/database/prisma';
import { ok, parseJson, route, Errors } from '@/lib/http';
import { rateLimit, RATE_LIMITS } from '@/lib/security/rate-limit';
import { verifyPassword, DUMMY_HASH } from '@/lib/auth/password';
import { createAdminSession } from '@/lib/auth/session';
import { hashIp } from '@/lib/security/crypto';
import { mfaRequired } from '@/config/env';
import { isPrivileged } from '@/lib/auth/permissions';
import { mfaSwitchedOff } from '@/lib/auth/mfa-policy';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(1).max(200),
});
const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

export const POST = route(
  async (req, { ip }) => {
    const { email, password } = await parseJson(req, schema);
    const perEmail = await rateLimit(RATE_LIMITS.adminLogin, 'email:' + email);
    if (!perEmail.ok) throw Errors.rateLimited(perEmail.retryAfter);

    const user = await db().adminUser.findUnique({ where: { email } });
    const valid = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
    const generic = Errors.unauthorized('Email ya password galat hai.');
    if (!user || !user.isActive) throw generic;
    if (user.lockedUntil && user.lockedUntil > new Date())
      throw Errors.forbidden('Account temporarily locked. 15 minute baad try karo.');
    if (!valid) {
      const fails = user.failedLoginCount + 1;
      await db().adminUser.update({
        where: { id: user.id },
        data: {
          failedLoginCount: fails,
          lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
        },
      });
      await db().auditLog.create({
        data: {
          actorType: 'ADMIN',
          actorId: user.id,
          action: 'ADMIN_LOGIN_FAILED',
          entityType: 'AdminUser',
          entityId: user.id,
          ipHash: hashIp(ip),
        },
      });
      throw generic;
    }
    await db().adminUser.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await createAdminSession(user.id, { ip, userAgent: req.headers.get('user-agent') }, false);
    await db().auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: user.id,
        action: 'ADMIN_LOGIN',
        entityType: 'AdminUser',
        entityId: user.id,
        ipHash: hashIp(ip),
      },
    });
    const next = (await mfaSwitchedOff())
      ? 'dashboard'
      : user.mfaEnabled
        ? 'mfa'
        : mfaRequired() && isPrivileged(user.role)
          ? 'mfa-setup'
          : 'dashboard';
    return ok({ next });
  },
  { sameOrigin: true, rateLimit: RATE_LIMITS.adminLogin },
);
