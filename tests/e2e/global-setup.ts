import { execSync } from 'node:child_process';

/** Prepares the e2e database: seed course/batch (idempotent) and an OWNER admin for the admin specs. */
export default function globalSetup() {
  if (process.env.BASELINE) return;
  const env = { ...process.env, ADMIN_PASSWORD: process.env.E2E_ADMIN_PASSWORD ?? 'e2e-owner-password-123' };
  execSync('npx tsx prisma/seed.ts', { stdio: 'inherit', env });
  execSync(
    `npx tsx scripts/create-admin.ts --email ${process.env.E2E_ADMIN_EMAIL ?? 'owner@e2e.test'} --name "E2E Owner" --role OWNER --reset-mfa`,
    { stdio: 'inherit', env },
  );
}
