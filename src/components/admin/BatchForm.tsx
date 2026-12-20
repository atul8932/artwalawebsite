'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from './client';

export interface BatchFormInitial {
  number: number | null;
  name: string | null;
  showNumber: boolean;
  status: string;
  enrollmentOpensAt: string;
  enrollmentClosesAt: string;
  startsAt: string;
  endsAt: string | null;
  totalCapacity: number;
  proCapacity: number;
  proCountsTowardTotal: boolean;
  priorBasicSold: number;
  priorProSold: number;
  basicActive: boolean;
  proActive: boolean;
  accessDays: number;
  reservationMinutes: number;
  pricing: {
    basicLaunch: number;
    basicRegular: number;
    basicFounding: number | null;
    foundingSeats: number | null;
    launchEndsAt: string | null;
    pro: number;
  };
}

// <input type="datetime-local"> works in local wall-clock time; we always edit in IST.
const toIstInput = (iso: string | null) =>
  iso ? new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16) : '';
const fromIstInput = (v: string) => (v ? new Date(v + ':00+05:30').toISOString() : null);

export function BatchForm({ id, initial }: { id?: string; initial: BatchFormInitial }) {
  const router = useRouter();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="form-grid"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const num = (k: string) => (f.get(k) === '' || f.get(k) == null ? null : Number(f.get(k)));
        const body = {
          number: num('number'),
          name: (f.get('name') as string) || null,
          showNumber: f.get('showNumber') === 'on',
          status: f.get('status'),
          enrollmentOpensAt: fromIstInput(f.get('enrollmentOpensAt') as string),
          enrollmentClosesAt: fromIstInput(f.get('enrollmentClosesAt') as string),
          startsAt: fromIstInput(f.get('startsAt') as string),
          endsAt: fromIstInput(f.get('endsAt') as string),
          totalCapacity: num('totalCapacity'),
          proCapacity: num('proCapacity'),
          proCountsTowardTotal: f.get('proCountsTowardTotal') === 'on',
          priorBasicSold: num('priorBasicSold') ?? 0,
          priorProSold: num('priorProSold') ?? 0,
          basicActive: f.get('basicActive') === 'on',
          proActive: f.get('proActive') === 'on',
          accessDays: num('accessDays'),
          reservationMinutes: num('reservationMinutes'),
          pricing: {
            basicLaunch: num('basicLaunch'),
            basicRegular: num('basicRegular'),
            basicFounding: num('basicFounding'),
            foundingSeats: num('foundingSeats'),
            launchEndsAt: fromIstInput(f.get('launchEndsAt') as string),
            pro: num('pro'),
          },
        };
        if (body.status === 'OPEN' && !window.confirm('Save and make this batch live (OPEN)?')) return;
        setBusy(true);
        setMsg('');
        try {
          await adminFetch(id ? `/api/admin/batches/${id}` : '/api/admin/batches', {
            method: id ? 'PATCH' : 'POST',
            body,
          });
          setMsg('✓ Saved');
          router.refresh();
        } catch (err) {
          setMsg('✗ ' + (err instanceof Error ? err.message : 'failed'));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Batch number
        <input name="number" type="number" min={1} defaultValue={initial.number ?? ''} />
      </label>
      <label>
        Name (optional)
        <input name="name" defaultValue={initial.name ?? ''} maxLength={60} />
      </label>
      <label>
        Status
        <select name="status" defaultValue={initial.status}>
          {['DRAFT', 'OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED'].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>
      <label>
        <span>
          <input name="showNumber" type="checkbox" defaultChecked={initial.showNumber} /> Show &quot;Batch
          N&quot; publicly (else &quot;Batch&quot;)
        </span>
      </label>
      <label>
        Enrollment opens (IST)
        <input
          name="enrollmentOpensAt"
          type="datetime-local"
          required
          defaultValue={toIstInput(initial.enrollmentOpensAt)}
        />
      </label>
      <label>
        Enrollment closes (IST)
        <input
          name="enrollmentClosesAt"
          type="datetime-local"
          required
          defaultValue={toIstInput(initial.enrollmentClosesAt)}
        />
      </label>
      <label>
        Batch starts (IST)
        <input name="startsAt" type="datetime-local" required defaultValue={toIstInput(initial.startsAt)} />
      </label>
      <label>
        Batch ends (IST, optional)
        <input name="endsAt" type="datetime-local" defaultValue={toIstInput(initial.endsAt)} />
      </label>
      <label>
        Total seats
        <input name="totalCapacity" type="number" min={1} required defaultValue={initial.totalCapacity} />
      </label>
      <label>
        Pro seats
        <input name="proCapacity" type="number" min={0} required defaultValue={initial.proCapacity} />
      </label>
      <label>
        <span>
          <input name="proCountsTowardTotal" type="checkbox" defaultChecked={initial.proCountsTowardTotal} />{' '}
          Pro seats count toward total
        </span>
      </label>
      <label>
        Basic already sold before the website
        <input name="priorBasicSold" type="number" min={0} defaultValue={initial.priorBasicSold} />
      </label>
      <label>
        Pro already sold before the website
        <input name="priorProSold" type="number" min={0} defaultValue={initial.priorProSold} />
      </label>
      <p className="muted" style={{ gridColumn: '1 / -1' }}>
        Students who joined offline before the site. They are counted as sold seats on the public page and in
        seats left. Enter only real numbers.
      </p>
      <label>
        <span>
          <input name="basicActive" type="checkbox" defaultChecked={initial.basicActive} /> Basic plan on sale
        </span>
      </label>
      <label>
        <span>
          <input name="proActive" type="checkbox" defaultChecked={initial.proActive} /> Pro plan on sale
        </span>
      </label>
      <label>
        Course access (days)
        <input name="accessDays" type="number" min={1} required defaultValue={initial.accessDays} />
      </label>
      <label>
        Seat hold during checkout (minutes)
        <input
          name="reservationMinutes"
          type="number"
          min={5}
          max={120}
          required
          defaultValue={initial.reservationMinutes}
        />
      </label>
      <label>
        Basic launch price (₹)
        <input name="basicLaunch" type="number" min={1} required defaultValue={initial.pricing.basicLaunch} />
      </label>
      <label>
        Launch price ends (IST, blank = when enrollment closes)
        <input
          name="launchEndsAt"
          type="datetime-local"
          defaultValue={toIstInput(initial.pricing.launchEndsAt)}
        />
      </label>
      <label>
        Basic regular price (₹)
        <input
          name="basicRegular"
          type="number"
          min={1}
          required
          defaultValue={initial.pricing.basicRegular}
        />
      </label>
      <label>
        Basic founding price (₹, optional)
        <input
          name="basicFounding"
          type="number"
          min={1}
          defaultValue={initial.pricing.basicFounding ?? ''}
        />
      </label>
      <label>
        Founding seats (required with founding price)
        <input
          name="foundingSeats"
          type="number"
          min={1}
          defaultValue={initial.pricing.foundingSeats ?? ''}
        />
      </label>
      <label>
        Pro price (₹)
        <input name="pro" type="number" min={1} required defaultValue={initial.pricing.pro} />
      </label>
      <div style={{ gridColumn: '1/-1', display: 'flex', gap: 10, alignItems: 'center' }}>
        <button className="btn btn-main btn-sm" type="submit" disabled={busy}>
          {busy ? 'Saving…' : id ? 'Save changes' : 'Create batch'}
        </button>
        {msg && <span className="muted">{msg}</span>}
      </div>
    </form>
  );
}
