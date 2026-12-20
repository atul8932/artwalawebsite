import 'server-only';
import { db } from '@/lib/database/prisma';

/**
 * Owner-controlled switch for the authenticator-app (MFA) step at admin login.
 * Stored in the database so it can be changed from the admin panel without a redeploy.
 *
 * Absent or `true`  → normal behaviour: MFA required for everyone who enrolled, and for OWNER/ADMIN
 *                     when ADMIN_REQUIRE_MFA / production requires it.
 * `false`           → the authenticator step is skipped at login (passwords still required).
 *                     Enrolled authenticators are kept, so switching back on needs no re-enrolment.
 */
export const ADMIN_SECURITY_KEY = 'admin-security';

export async function mfaSwitchedOff(): Promise<boolean> {
  const row = await db().siteSetting.findUnique({ where: { key: ADMIN_SECURITY_KEY } });
  return (row?.value as { mfaEnforced?: unknown } | null)?.mfaEnforced === false;
}

export async function setMfaEnforced(enforced: boolean, adminId: string): Promise<void> {
  await db().$transaction([
    db().siteSetting.upsert({
      where: { key: ADMIN_SECURITY_KEY },
      create: { key: ADMIN_SECURITY_KEY, value: { mfaEnforced: enforced }, updatedById: adminId },
      update: { value: { mfaEnforced: enforced }, updatedById: adminId },
    }),
    db().auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: adminId,
        action: enforced ? 'ADMIN_MFA_SWITCHED_ON' : 'ADMIN_MFA_SWITCHED_OFF',
        entityType: 'SiteSetting',
        entityId: ADMIN_SECURITY_KEY,
      },
    }),
  ]);
}
