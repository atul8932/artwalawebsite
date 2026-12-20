'use client';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { api } from '@/components/checkout/api';
import type { StatusInfo } from '@/components/checkout/types';
import { trackPurchaseOnce } from '@/lib/analytics/client';
import { formatINR } from '@/utils/money';

const subscribeHash = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};
const readHash = () => {
  const t = location.hash.slice(1);
  return /^[\w.-]{20,200}$/.test(t) ? t : '';
};

export function StatusChecker() {
  // undefined during SSR; '' when the link has no valid token
  const token = useSyncExternalStore<string | undefined>(subscribeHash, readHash, () => undefined);
  const [status, setStatus] = useState<StatusInfo | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async (t: string) => {
    setBusy(true);
    setError('');
    try {
      const s = await api<StatusInfo>('/api/payments/status', { headers: { 'X-Checkout-Token': t } });
      setStatus(s);
      if (s.status === 'CONFIRMED' && s.transactionId && s.enrollment)
        trackPurchaseOnce(s.transactionId, s.enrollment.amountPaise / 100, s.enrollment.plan);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Status check nahi ho paaya.');
    } finally {
      setBusy(false);
    }
  }, []);

  // First check, then re-check every 10 s while the payment is still being confirmed.
  useEffect(() => {
    if (!token) return;
    if (status && status.status !== 'PENDING') return;
    const id = setTimeout(() => void check(token), status ? 10_000 : 0);
    return () => clearTimeout(id);
  }, [token, status, check]);

  if (token === undefined || (token && !status && !error)) {
    return (
      <div className="status-box">
        <span className="spinner" aria-hidden="true" /> Status check ho raha hai…
      </div>
    );
  }
  return (
    <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 520 }}>
      {!token && (
        <p className="err" role="alert">
          Yeh link adhoora hai. Payment confirmation email/WhatsApp check karo, ya support se contact karo.
        </p>
      )}
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {status && (
        <div className="status-box">
          {status.status === 'PENDING' && <span className="spinner" aria-hidden="true" />}
          <span>{status.message}</span>
        </div>
      )}
      {status?.status === 'CONFIRMED' && status.enrollment && (
        <div className="sum">
          <div>
            <span>Enrollment ID</span>
            <b>{status.enrollment.enrollmentCode}</b>
          </div>
          <div>
            <span>Plan</span>
            <span>{status.enrollment.plan === 'PRO' ? 'Pro' : 'Basic'}</span>
          </div>
          <div>
            <span>Amount</span>
            <span>{formatINR(status.enrollment.amountPaise)}</span>
          </div>
          <div>
            <span>Class 1</span>
            <span>{status.enrollment.startDateText}</span>
          </div>
          {status.enrollment.invoiceUrl && (
            <div>
              <span>Receipt</span>
              <a href={status.enrollment.invoiceUrl} style={{ color: '#7c3aed', fontWeight: 600 }}>
                Download
              </a>
            </div>
          )}
        </div>
      )}
      {status?.status === 'CONFIRMED' && status.enrollment?.whatsappGroupUrl && (
        <a
          className="btn btn-wa"
          href={status.enrollment.whatsappGroupUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          💬 WhatsApp group join karo
        </a>
      )}
      {token && status?.status !== 'CONFIRMED' && (
        <button type="button" className="btn btn-main" onClick={() => check(token)} disabled={busy}>
          {busy ? 'Check ho raha hai…' : 'Status dobara check karo'}
        </button>
      )}
      {(status?.status === 'FAILED' || status?.status === 'NONE') && (
        <Link className="btn btn-line" style={{ color: 'var(--purple)' }} href="/#pricing">
          Dobara try karo
        </Link>
      )}
      <p className="note-sm">
        Madad chahiye? <Link href="/contact">Contact karo</Link> — apna Payment ID (pay_…) saath bhejo.
      </p>
    </div>
  );
}
