'use client';
import { useEffect, useState } from 'react';

export type Snapshot = {
  filled: number;
  totalCapacity: number;
  basicJoined: number | null;
  proJoined: number | null;
};
let inflight: Promise<Snapshot | null> | null = null;

const num = (v: unknown) => (typeof v === 'number' ? v : null);

/** One shared request for every counter on the page (the endpoint is CDN-cached for ~10 s). */
function fetchSnapshot(): Promise<Snapshot | null> {
  inflight ??= fetch('/api/availability')
    .then((r) => (r.ok ? r.json() : null))
    .then((j) =>
      j?.ok && typeof j.data?.filled === 'number' && typeof j.data?.totalCapacity === 'number'
        ? {
            filled: j.data.filled as number,
            totalCapacity: j.data.totalCapacity as number,
            basicJoined: num(j.data.basicJoined),
            proJoined: num(j.data.proJoined),
          }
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

/** "70 left" — total seats minus the students who have already bought the course. */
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

/** "23 students joined" for one plan (hidden while nobody has joined yet). */
export function JoinedCount({
  initial,
  live,
  plan,
}: {
  initial: Snapshot | null;
  live: boolean;
  plan: 'BASIC' | 'PRO';
}) {
  const snap = useSnapshot(initial, live);
  const n = plan === 'PRO' ? snap?.proJoined : snap?.basicJoined;
  if (n == null || n < 1) return null;
  return (
    <small className="joined">
      👥 <b>{n}</b> student{n === 1 ? '' : 's'} joined
    </small>
  );
}
