'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

export function LoginForm({ needsMfa }: { needsMfa: boolean }) {
  const router = useRouter();
  const [stage, setStage] = useState<'password' | 'mfa'>(needsMfa ? 'mfa' : 'password');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const f = new FormData(e.currentTarget);
    try {
      if (stage === 'password') {
        const r = await adminFetch<{ next: string }>('/api/admin/auth/login', {
          body: { email: f.get('email'), password: f.get('password') },
        });
        if (r.next === 'mfa') setStage('mfa');
        else if (r.next === 'mfa-setup') router.replace('/admin/security');
        else router.replace('/admin');
      } else {
        await adminFetch('/api/admin/auth/mfa', { body: { code: String(f.get('code') ?? '').trim() } });
        router.replace('/admin');
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {stage === 'password' ? (
        <>
          <label htmlFor="a-email">
            Email
            <input id="a-email" name="email" type="email" autoComplete="username" required />
          </label>
          <label htmlFor="a-pass">
            Password
            <input id="a-pass" name="password" type="password" autoComplete="current-password" required />
          </label>
        </>
      ) : (
        <label htmlFor="a-code">
          Authenticator app ka 6-digit code
          <input
            id="a-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d{6}"
            maxLength={6}
            required
            autoFocus
          />
        </label>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-main" type="submit" disabled={busy}>
        {busy ? 'Please wait…' : stage === 'password' ? 'Login' : 'Verify'}
      </button>
    </form>
  );
}
