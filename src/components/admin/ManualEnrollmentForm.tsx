'use client';
import { useState } from 'react';
import Link from 'next/link';
import { adminFetch } from './client';

export interface ManualBatchOption {
  id: string;
  label: string;
  basicRupees: number | null;
  proRupees: number | null;
}

/** Record an offline payment (cash / direct UPI / bank) and enroll the student. Server enforces OWNER, capacity and audit. */
export function ManualEnrollmentForm({ batches }: { batches: ManualBatchOption[] }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ code: string; studentId: string; invoice: string } | null>(null);
  const [batchId, setBatchId] = useState(batches[0]?.id ?? '');
  const [plan, setPlan] = useState<'BASIC' | 'PRO'>('BASIC');
  const [amount, setAmount] = useState('');
  const batch = batches.find((b) => b.id === batchId);
  const suggested = plan === 'PRO' ? batch?.proRupees : batch?.basicRupees;

  if (done)
    return (
      <div className="panel">
        <h2>✓ Enrolled</h2>
        <p>
          Enrollment <b>{done.code}</b> created. A receipt (<b>{done.invoice}</b>) was generated.
        </p>
        <p>
          <Link className="btn btn-main btn-sm" href={`/admin/students/${done.studentId}`}>
            View student
          </Link>{' '}
          <button className="btn btn-line btn-sm" type="button" onClick={() => setDone(null)}>
            Add another
          </button>
        </p>
      </div>
    );

  return (
    <form
      className="form-grid"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        setMsg('');
        try {
          const r = await adminFetch<{ enrollmentCode: string; studentId: string; invoiceNumber: string }>(
            '/api/admin/enrollments/manual',
            {
              body: {
                name: String(f.get('name')),
                phone: String(f.get('phone')),
                email: String(f.get('email')),
                batchId,
                plan,
                amountRupees: Number(amount),
                method: String(f.get('method')),
                reference: String(f.get('reference') || '') || undefined,
                note: String(f.get('note')),
                sendWhatsApp: f.get('sendWhatsApp') === 'on',
                confirm: String(f.get('confirm')),
              },
            },
          );
          setDone({ code: r.enrollmentCode, studentId: r.studentId, invoice: r.invoiceNumber });
        } catch (err) {
          setMsg('✗ ' + (err instanceof Error ? err.message : 'failed'));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Student name
        <input name="name" required minLength={2} maxLength={100} />
      </label>
      <label>
        WhatsApp / mobile (10 digits)
        <input name="phone" type="tel" required inputMode="numeric" />
      </label>
      <label>
        Email
        <input name="email" type="email" required />
      </label>
      <label>
        Batch
        <select value={batchId} onChange={(e) => setBatchId(e.target.value)} required>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Plan
        <select value={plan} onChange={(e) => setPlan(e.target.value as 'BASIC' | 'PRO')}>
          <option value="BASIC">Basic</option>
          <option value="PRO">Pro</option>
        </select>
      </label>
      <label>
        Amount received (₹) — 0 for a free seat
        <input
          name="amount"
          type="number"
          min="0"
          step="1"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder={suggested != null ? String(suggested) : ''}
        />
        {suggested != null && (
          <button type="button" className="btn btn-line btn-sm" onClick={() => setAmount(String(suggested))}>
            Use current price ₹{suggested}
          </button>
        )}
      </label>
      <label>
        Payment method
        <select name="method" defaultValue="UPI">
          <option value="UPI">UPI (direct)</option>
          <option value="CASH">Cash</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
          <option value="OTHER">Other / free</option>
        </select>
      </label>
      <label>
        Transaction / reference no. (optional)
        <input name="reference" maxLength={100} />
      </label>
      <label>
        Reason (required, saved in the audit log)
        <input
          name="note"
          required
          minLength={5}
          maxLength={300}
          placeholder="e.g. Paid ₹1,499 by UPI to owner"
        />
      </label>
      <label className="chk">
        <input type="checkbox" name="sendWhatsApp" defaultChecked />
        <span>Send the WhatsApp confirmation</span>
      </label>
      <label>
        Type ENROLL to confirm
        <input name="confirm" required pattern="ENROLL" placeholder="ENROLL" />
      </label>
      <button className="btn btn-main" type="submit" disabled={busy || !batchId}>
        {busy ? 'Enrolling…' : 'Enroll student'}
      </button>
      {msg && <p className="muted">{msg}</p>}
    </form>
  );
}
