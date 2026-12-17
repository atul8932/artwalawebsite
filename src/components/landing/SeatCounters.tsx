'use client';
import { useEffect, useState } from 'react';

type Snapshot = { filled: number; totalCapacity: number };
let inflight: Promise<Snapshot | null> | null = null;

/** One shared request for every counter on the page (the endpoint is CDN-cached for ~10 s). */
function fetchSnapshot(): Promise<Snapshot | null> {
  inflight ??= fetch('/api/availability')
    .then((r) => (r.ok ? r.json() : null))
    .then((j) =>
      j?.ok && typeof j.data?.filled === 'number' && typeof j.data?.totalCapacity === 'number'
        ? { filled: j.data.filled as number, totalCapacity: j.data.totalCapacity as number }
        : null,
    )
    .catch(() => null)
    .finally(() => setTimeout(() => (inflight = null), 5_000));
  return inflight;
}

function useSnapshot(initial: Snapshot | null, live: boolean) {
  const [snap, setSnap] = useState(initial);
  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    void fetchSnapshot().then((s) => {
      if (s && !cancelled) setSnap(s);
    });
    return () => {
      cancelled = true;
    };
  }, [live]);
  return snap;
}

/** "100 left" — total seats minus the students who have already bought the course. */
export function SeatsLeft({ initial, live }: { initial: Snapshot | null; live: boolean }) {
  const snap = useSnapshot(initial, live);
  if (!snap) return null;
  const left = Math.max(0, snap.totalCapacity - snap.filled);
  return (
    <div className="ptimer seatsleft">
      <span>{left > 0 ? 'Limited seats' : 'Is batch ki seats'}</span>
      <b className="tm">{left > 0 ? `${left} left` : 'sold out'}</b>
    </div>
  );
}

/** "37 students joined" next to the price (hidden while nobody has joined yet). */
export function JoinedCount({ initial, live }: { initial: Snapshot | null; live: boolean }) {
  const snap = useSnapshot(initial, live);
  if (!snap || snap.filled < 1) return null;
  return (
    <small className="joined">
      👥 <b>{snap.filled}</b> student{snap.filled === 1 ? '' : 's'} joined
    </small>
  );
}
