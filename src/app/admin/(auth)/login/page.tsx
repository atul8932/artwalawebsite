import { redirect } from 'next/navigation';
import { getAdminContext } from '@/lib/auth/session';
import { LoginForm } from '@/components/admin/LoginForm';

export const metadata = { title: 'Login' };

export default async function LoginPage() {
  const ctx = await getAdminContext().catch(() => null);
  if (ctx && !ctx.needsMfa) redirect('/admin');
  return (
    <main className="auth-box">
      <h1 style={{ fontSize: 24 }}>Artwala Admin</h1>
      <LoginForm needsMfa={Boolean(ctx?.needsMfa && ctx.mfaEnabled)} />
    </main>
  );
}
