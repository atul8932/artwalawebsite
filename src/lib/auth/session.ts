import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/database/prisma';
import { env, isProduction, mfaRequired } from '@/config/env';
import { mfaSwitchedOff } from './mfa-policy';
import { randomToken, sha256Hex, hashIp } from '@/lib/security/crypto';
import { Errors } from '@/lib/http';
import { hasPermission, isPrivileged, type Permission } from './permissions';
import type { AdminRole } from '@/types/domain';

export function adminCookieName() {
  return isProduction() ? '__Host-aw_admin' : 'aw_admin';
}

export interface AdminContext {
  sessionId: string;
  adminId: string;
  email: string;
  name: string;
  role: AdminRole;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  /** True when policy requires MFA for this role and the session hasn't satisfied it. */
  needsMfa: boolean;
}

export async function createAdminSession(
  adminId: string,
  meta: { ip: string; userAgent: string | null },
  mfaVerified: boolean,
) {
  const token = randomToken(32);
  const expiresAt = new Date(Date.now() + env().ADMIN_SESSION_HOURS * 3600_000);
  await db().adminSession.create({
    data: {
      tokenHash: sha256Hex(token),
      adminUserId: adminId,
      mfaVerified,
      expiresAt,
      ipHash: hashIp(meta.ip),
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    },
  });
  const jar = await cookies();
  jar.set(adminCookieName(), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'strict',
    path: '/',
    expires: expiresAt,
  });
}

const IDLE_TIMEOUT_MS = 2 * 3600_000;

export async function getAdminContext(): Promise<AdminContext | null> {
  const jar = await cookies();
  const token = jar.get(adminCookieName())?.value;
  if (!token || token.length > 200) return null;
  const session = await db().adminSession.findUnique({
    where: { tokenHash: sha256Hex(token) },
    include: { adminUser: true },
  });
  const now = Date.now();
  if (
    !session ||
    session.expiresAt.getTime() <= now ||
    now - session.lastSeenAt.getTime() > IDLE_TIMEOUT_MS ||
    !session.adminUser.isActive
  ) {
    return null;
  }
  if (now - session.lastSeenAt.getTime() > 60_000) {
    await db().adminSession.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } });
  }
  const u = session.adminUser;
  const mfaOff = await mfaSwitchedOff(); // owner-controlled switch (Admin → Settings)
  const needsMfa =
    !mfaOff && (u.mfaEnabled || (mfaRequired() && isPrivileged(u.role))) && !session.mfaVerified;
  return {
    sessionId: session.id,
    adminId: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    mfaEnabled: u.mfaEnabled,
    mfaVerified: session.mfaVerified,
    needsMfa,
  };
}

/** API guard — always enforced on the server, regardless of what the UI shows. */
export async function requireAdmin(perm: Permission): Promise<AdminContext> {
  const ctx = await getAdminContext();
  if (!ctx) throw Errors.unauthorized();
  if (ctx.needsMfa) throw Errors.forbidden('Pehle 2-step verification (MFA) complete karo.');
  if (!hasPermission(ctx.role, perm)) throw Errors.forbidden();
  return ctx;
}

/** Page guard for server components under /admin. */
export async function requireAdminPage(perm: Permission): Promise<AdminContext> {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');
  if (ctx.needsMfa) redirect('/admin/security');
  if (!hasPermission(ctx.role, perm)) redirect('/admin?denied=1');
  return ctx;
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(adminCookieName())?.value;
  if (token) await db().adminSession.deleteMany({ where: { tokenHash: sha256Hex(token) } });
  jar.delete(adminCookieName());
}
