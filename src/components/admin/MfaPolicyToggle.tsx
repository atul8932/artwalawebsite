'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

export function MfaPolicyToggle({ enforced }: { enforced: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const change = async (next: boolean) => {
    if (
      !next &&
      !window.confirm(
        'Authenticator code ka step band ho jayega: login sirf email + password se hoga. Sirf tab karo jab zaroori ho, aur jaldi wapas ON kar dena. Band karein?',
      )
    )
      return;
    setBusy(true);
    setMsg('');
    try {
      await adminFetch('/api/admin/security-settings', { body: { mfaEnforced: next } });
      setMsg(next ? '✓ Authenticator step ON' : '✓ Authenticator step OFF');
      router.refresh();
    } catch (e) {
      setMsg('✗ ' + (e instanceof Error ? e.message : 'failed'));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 560 }}>
      <p>
        Authenticator-app code at admin login:{' '}
        <b style={{ color: enforced ? '#15803d' : '#b91c1c' }}>{enforced ? 'ON' : 'OFF'}</b>
      </p>
      {!enforced && (
        <p className="notice">
          Abhi login sirf email + password se ho raha hai. Admin panel mein students ka data aur refunds hain,
          isliye kaam hone ke baad ise wapas ON karo.
        </p>
      )}
      <div>
        <button
          type="button"
          className={enforced ? 'btn btn-line btn-sm' : 'btn btn-main btn-sm'}
          disabled={busy}
          onClick={() => change(!enforced)}
        >
          {busy ? '…' : enforced ? 'Turn OFF authenticator step' : 'Turn ON authenticator step'}
        </button>{' '}
        {msg && <span className="muted">{msg}</span>}
      </div>
    </div>
  );
}
