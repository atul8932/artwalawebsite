/**
 * Emergency switch for the authenticator-app step at admin login, for when you are locked out:
 *   npm run admin:mfa -- off     (skip the authenticator code; email + password still required)
 *   npm run admin:mfa -- on      (back to normal)
 * Normally use Admin → Settings instead. This writes the same database setting and is audited.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { friendlyDbError, requireDatabaseUrl } from './lib/require-db';

async function main() {
  const mode = process.argv[2];
  if (mode !== 'on' && mode !== 'off') throw new Error('Usage: npm run admin:mfa -- off|on');
  const enforced = mode === 'on';
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: requireDatabaseUrl() }) });
  try {
    await prisma.$transaction([
      prisma.siteSetting.upsert({
        where: { key: 'admin-security' },
        create: { key: 'admin-security', value: { mfaEnforced: enforced } },
        update: { value: { mfaEnforced: enforced } },
      }),
      prisma.auditLog.create({
        data: {
          actorType: 'SYSTEM',
          action: enforced ? 'ADMIN_MFA_SWITCHED_ON' : 'ADMIN_MFA_SWITCHED_OFF',
          entityType: 'SiteSetting',
          entityId: 'admin-security',
          metadata: { via: 'cli' },
        },
      }),
    ]);
    console.log(
      enforced
        ? '\n✓ Authenticator step is ON again.\n'
        : '\n✓ Authenticator step is OFF: log in with email + password. Turn it back on in Admin → Settings.\n',
    );
  } catch (e) {
    throw new Error(friendlyDbError(e));
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((e) => {
  console.error('\n✗', e instanceof Error ? e.message : e, '\n');
  process.exit(1);
});
