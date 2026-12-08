'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

export function MfaSetup() {
  const router = useRouter();
  const [secret, setSecret] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  useEffect(() => {
    adminFetch<{ secret: string; otpauthUri: string }>('/api/admin/auth/mfa-setup')
      .then(setSecret)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <ol style={{ paddingLeft: 20, margin: 0 }}>
        <li>Install Google Authenticator / Microsoft Authenticator on your phone.</li>
        <li>Add account → &quot;Enter a setup key&quot; → paste the key below (type: time based).</li>
        <li>Type the 6-digit code shown in the app.</li>
      </ol>
      {secret && (
        <>
          <div className="code" aria-label="Setup key">
            {secret.secret}
          </div>
          <details>
            <summary className="muted">otpauth link (for apps that accept a link)</summary>
            <div className="code">{secret.otpauthUri}</div>
          </details>
        </>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          try {
            await adminFetch('/api/admin/auth/mfa-setup', { body: { code } });
            router.replace('/admin');
            router.refresh();
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed');
          }
        }}
        style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <label htmlFor="mfa-code">
          6-digit code
          <input
            id="mfa-code"
            inputMode="numeric"
            maxLength={6}
            pattern="\d{6}"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-main" type="submit">
          Enable MFA
        </button>
      </form>
    </div>
  );
}
