'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * "x/200 seats filled" with the real number of confirmed enrollments. Refreshes once from
 * /api/availability (CDN-cached ~10 s) when the pricing card scrolls into view, and animates the bar.
 */
export function SeatAvailability({
  label,
  initialFilled,
  capacity,
  live,
}: {
  label: string;
  initialFilled: number | null;
  capacity: number;
  live: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [filled, setFilled] = useState(initialFilled);
  const [cap, setCap] = useState(capacity);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // (With reduced motion the CSS transition is disabled globally, so the bar simply appears.)
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el.closest('.pcard') ?? el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !live) return;
    const ac = new AbortController();
    fetch('/api/availability', { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.ok && typeof j.data?.filled === 'number') {
          setFilled(j.data.filled);
          setCap(j.data.totalCapacity);
        }
      })
      .catch(() => {});
    return () => ac.abort();
  }, [visible, live]);

  const pct = visible && filled != null && cap > 0 ? Math.min(100, (filled / cap) * 100) : 0;
  return (
    <div className="seats" ref={ref}>
      <span>
        <span>{label}</span>: <b>{filled ?? '–'}</b>/<span>{cap}</span> seats filled
      </span>
      <div
        className="track"
        role="progressbar"
        aria-label="Seats filled"
        aria-valuemin={0}
        aria-valuemax={cap}
        aria-valuenow={filled ?? undefined}
      >
        <i style={{ width: pct + '%' }}></i>
      </div>
    </div>
  );
}
