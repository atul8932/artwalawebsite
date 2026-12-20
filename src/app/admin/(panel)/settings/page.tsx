import { requireAdminPage } from '@/lib/auth/session';
import { mfaSwitchedOff } from '@/lib/auth/mfa-policy';
import { MfaPolicyToggle } from '@/components/admin/MfaPolicyToggle';

export const metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  await requireAdminPage('security:manage');
  const enforced = !(await mfaSwitchedOff());
  return (
    <>
      <h1>Settings</h1>
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ fontSize: 20 }}>Login security</h2>
        <p className="muted">
          When ON, admins sign in with email + password and then a 6-digit code from their authenticator app.
          When OFF, the code step is skipped (passwords are still required). Your authenticator setup is kept,
          so turning it back ON needs no new setup. Every change is saved in the audit log.
        </p>
        <MfaPolicyToggle enforced={enforced} />
      </section>
    </>
  );
}
