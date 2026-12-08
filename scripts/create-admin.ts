/**
 * Create (or reset the password of) an admin user from the command line:
 *   npm run admin:create -- --email owner@example.com --name "Owner Name" --role OWNER
 * Add --reset-mfa to also clear the authenticator (e.g. a lost phone); the user re-enrols on next login.
 * You'll be prompted for a password (min 12 chars). Roles: OWNER | ADMIN | SUPPORT | VIEWER.
 */
import 'dotenv/config';
import { createInterface } from 'node:readline';
import { randomBytes, scrypt as _scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { friendlyDbError, requireDatabaseUrl } from './lib/require-db';

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
async function hash(pw: string) {
  const salt = randomBytes(16);
  const h = await scrypt(pw.normalize('NFKC'), salt, 32, {
    N: 2 ** 15,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return ['scrypt', 2 ** 15, 8, 1, salt.toString('base64url'), h.toString('base64url')].join('$');
}

const arg = (k: string) => {
  const i = process.argv.indexOf('--' + k);
  return i > -1 ? process.argv[i + 1] : undefined;
};

async function main() {
  const email = arg('email')?.toLowerCase();
  const name = arg('name') ?? 'Admin';
  const role = (arg('role') ?? 'OWNER').toUpperCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Pass --email you@example.com');
  if (!['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'].includes(role)) throw new Error('Invalid --role');
  const connectionString = requireDatabaseUrl();
  let password = process.env.ADMIN_PASSWORD; // for CI / non-interactive use only
  if (!password) {
    password = await askHidden('Password (min 12 characters, typing is hidden): ');
    if (password.length < 12)
      throw new Error(`Password must be at least 12 characters (you typed ${password.length}).`);
    const again = await askHidden('Type the same password again: ');
    if (again !== password) throw new Error('The two passwords did not match. Nothing was changed.');
  }
  if (!password || password.length < 12) throw new Error('Password must be at least 12 characters');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const passwordHash = await hash(password);
    const resetMfa = process.argv.includes('--reset-mfa');
    const u = await prisma.adminUser.upsert({
      where: { email },
      create: { email, name, role: role as never, passwordHash },
      update: {
        passwordHash,
        failedLoginCount: 0,
        lockedUntil: null,
        isActive: true,
        ...(resetMfa ? { mfaEnabled: false, mfaSecret: null } : {}),
      },
    });
    await prisma.adminSession.deleteMany({ where: { adminUserId: u.id } }); // sign out everywhere
    await prisma.auditLog.create({
      data: {
        actorType: 'SYSTEM',
        action: 'ADMIN_CREATED_OR_RESET_CLI',
        entityType: 'AdminUser',
        entityId: u.id,
        metadata: { resetMfa },
      },
    });
    console.log(
      `\n✓ Admin ready: ${u.email} (${u.role}). Log in at /admin/login and set up MFA under Security.\n`,
    );
  } catch (e) {
    throw new Error(friendlyDbError(e));
  } finally {
    await prisma.$disconnect();
  }
}

/** Reads a line from the terminal without echoing the characters. */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let muted = false;
    out._writeToOutput = (s: string) => {
      if (!muted || s.includes('\n')) out.output.write(muted ? '\n' : s);
    };
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
    muted = true;
  });
}

main().catch((e) => {
  console.error('\n✗ ' + e.message + '\n');
  process.exit(1);
});
