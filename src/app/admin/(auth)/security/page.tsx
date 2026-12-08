import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getAdminContext } from '@/lib/auth/session';
import { MfaSetup } from '@/components/admin/MfaSetup';
import { mfaRequired } from '@/config/env';

export const metadata = { title: 'Security' };

export default async function SecurityPage() {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');
  if (ctx.mfaEnabled && !ctx.mfaVerified) redirect('/admin/login');
  return (
    <main className="auth-box" style={{ maxWidth: 520 }}>
      <h1 style={{ fontSize: 24 }}>2-step verification (MFA)</h1>
      {ctx.mfaEnabled ? (
        <>
          <p>✅ MFA is enabled for {ctx.email}.</p>
          <Link className="btn btn-main" href="/admin">
            Go to dashboard
          </Link>
        </>
      ) : (
        <>
          {mfaRequired() && (
            <p className="notice">Your role requires MFA before you can use the admin panel.</p>
          )}
          <MfaSetup />
        </>
      )}
    </main>
  );
}
