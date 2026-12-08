'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

/** Refund with explicit amount, reason and typed confirmation (server re-validates everything + audit log). */
export function RefundButton({ paymentId, maxPaise }: { paymentId: string; maxPaise: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState('');
  if (!open)
    return (
      <button type="button" className="btn btn-line btn-sm" onClick={() => setOpen(true)}>
        Refund…
      </button>
    );
  return (
    <form
      style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 220 }}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const rupees = Number(f.get('amount'));
        try {
          await adminFetch('/api/admin/refunds', {
            body: {
              paymentId,
              amountPaise: Math.round(rupees * 100),
              reason: String(f.get('reason')),
              confirm: String(f.get('confirm')),
            },
          });
          setMsg('✓ Refund requested');
          router.refresh();
        } catch (err) {
          setMsg('✗ ' + (err instanceof Error ? err.message : 'failed'));
        }
      }}
    >
      <input
        name="amount"
        type="number"
        step="0.01"
        min="1"
        max={maxPaise / 100}
        defaultValue={maxPaise / 100}
        aria-label="Refund amount (₹)"
      />
      <input name="reason" placeholder="Reason (required)" minLength={5} required aria-label="Reason" />
      <input
        name="confirm"
        placeholder="Type REFUND"
        pattern="REFUND"
        required
        aria-label="Type REFUND to confirm"
      />
      <button className="btn btn-pro btn-sm" type="submit">
        Confirm refund
      </button>
      {msg && <span className="muted">{msg}</span>}
    </form>
  );
}
