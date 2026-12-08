'use client';
import { useEffect, useState } from 'react';
import { JoinButton } from '@/components/shared/JoinButton';
import { Countdown } from '@/components/shared/Countdown';

/** Bottom bar; slides away while the hero (which has its own Join button) is on screen. */
export function StickyEnrollmentBar({
  priceText,
  compareText,
  label,
  closesAt,
}: {
  priceText: string;
  compareText: string | null;
  label: string;
  closesAt: string;
}) {
  const [away, setAway] = useState(true);
  useEffect(() => {
    const hero = document.getElementById('hero');
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setAway(Boolean(e?.isIntersecting)), { threshold: 0.25 });
    io.observe(hero);
    return () => io.disconnect();
  }, []);
  return (
    <div
      className={'sticky' + (away ? ' away' : '')}
      aria-hidden={away || undefined}
      inert={away || undefined}
    >
      <div className="row">
        <div className="p">
          <b>
            {priceText}{' '}
            {compareText ? (
              <s style={{ fontSize: 13, opacity: 0.6, fontWeight: 500 }}>{compareText}</s>
            ) : null}
          </b>
          <small>
            <span>{label}</span> · closes in <Countdown target={closesAt} />
          </small>
        </div>
        <JoinButton className="btn btn-main" location="sticky_bar">
          Join Now →
        </JoinButton>
      </div>
    </div>
  );
}
