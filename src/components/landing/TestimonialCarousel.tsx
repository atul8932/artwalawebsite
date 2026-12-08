'use client';
import { useEffect, useRef, useState } from 'react';
import { VideoEmbed } from '@/components/shared/VideoEmbed';
import type { PublicTestimonial } from '@/features/content/service';

/** Native scroll-snap carousel (touch friendly, no library) with the original position dots. */
export function TestimonialCarousel({ items }: { items: PublicTestimonial[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const count = items.length || 4;

  useEffect(() => {
    const ts = ref.current;
    if (!ts) return;
    let raf = 0;
    const mark = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const kids = [...ts.children] as HTMLElement[];
        const mid = ts.scrollLeft + ts.clientWidth / 2;
        let best = 0;
        let bd = Infinity;
        kids.forEach((it, i) => {
          const dist = Math.abs(it.offsetLeft - ts.offsetLeft + it.offsetWidth / 2 - mid);
          if (dist < bd) {
            bd = dist;
            best = i;
          }
        });
        setActive(best);
      });
    };
    ts.addEventListener('scroll', mark, { passive: true });
    mark();
    return () => {
      ts.removeEventListener('scroll', mark);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div
        className="t-swipe"
        id="tswipe"
        ref={ref}
        role="region"
        aria-roledescription="carousel"
        aria-label="Student video testimonials"
        tabIndex={0}
      >
        {items.length
          ? items.map((t, i) => (
              <VideoEmbed
                key={t.id}
                className="ph vert"
                url={t.videoUrl}
                poster={t.posterUrl}
                title={t.studentName ? `${t.studentName} — testimonial` : `Video testimonial ${i + 1}`}
                event="testimonial_play"
                fallback={
                  <div>
                    <div className="play">▶</div>
                    <b>{t.studentName ?? `Video testimonial ${i + 1}`}</b>
                    {t.caption ?? ''}
                  </div>
                }
              />
            ))
          : [1, 2, 3, 4].map((n) => (
              <div className="ph vert" key={n} aria-roledescription="slide" aria-label={`${n} of 4`}>
                <div>
                  <div className="play" aria-hidden="true">
                    ▶
                  </div>
                  <b>Video testimonial {n}</b>30–60 sec
                </div>
              </div>
            ))}
      </div>
      <div className="t-dots" id="tdots" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <i key={i} className={i === active ? 'on' : undefined}></i>
        ))}
      </div>
    </>
  );
}
