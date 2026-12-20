'use client';
import { MARQUEE_COPIES as COPIES } from './marquee-config';
import { useEffect, useRef, type ReactNode } from 'react';

const SPEED = 38; // px per second
const RESUME_MS = 2500;

/**
 * Auto-scrolling strip that people can also scroll themselves (swipe, trackpad, mouse drag, arrow buttons).
 * `children` is the card list rendered COPIES times, so scrolling wraps seamlessly by one list-width.
 * Auto-scroll pauses while the strip is touched / hovered / dragged / off-screen and resumes shortly after.
 */
export function MarqueeScroller({ children, reverse }: { children: ReactNode; reverse?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // One list-width; we stay inside [period, 2 × period) so there is always content on both sides.
    const period = () => el.scrollWidth / COPIES;
    let pos = period();
    el.scrollLeft = pos;

    let raf = 0;
    let last = 0;
    let visible = false;
    let holds = 0; // active reasons to pause (hover, touch, drag)
    let resumeAt = 0;
    let dragging = false;
    let dragX = 0;
    let dragStart = 0;

    const wrap = () => {
      const p = period();
      if (p <= 0) return;
      if (el.scrollLeft >= 2 * p) el.scrollLeft -= p;
      else if (el.scrollLeft < p) el.scrollLeft += p;
    };
    const tick = (t: number) => {
      const dt = last ? Math.min(t - last, 64) : 0;
      last = t;
      if (visible && !reduce && holds === 0 && t >= resumeAt) {
        pos += (reverse ? -1 : 1) * ((SPEED * dt) / 1000);
        const p = period();
        if (p > 0) {
          if (pos >= 2 * p) pos -= p;
          else if (pos < p) pos += p;
        }
        el.scrollLeft = pos;
      }
      raf = requestAnimationFrame(tick);
    };
    const hold = () => void holds++;
    const release = () => {
      holds = Math.max(0, holds - 1);
      resumeAt = performance.now() + RESUME_MS;
    };
    const touchedByUser = () => {
      resumeAt = performance.now() + RESUME_MS;
    };

    const onScroll = () => {
      wrap();
      // Follow manual scrolling so auto-scroll continues from where the user left it.
      if (holds > 0 || performance.now() < resumeAt) pos = el.scrollLeft;
    };
    const onEnter = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') hold();
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') release();
    };
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        hold();
        return;
      }
      dragging = true;
      dragX = e.clientX;
      dragStart = el.scrollLeft;
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) el.scrollLeft = dragStart - (e.clientX - dragX);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        release();
        return;
      }
      dragging = false;
      el.classList.remove('dragging');
    };

    const io = new IntersectionObserver(([en]) => (visible = Boolean(en?.isIntersecting)), {
      rootMargin: '100px 0px',
    });
    io.observe(el);
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('wheel', touchedByUser, { passive: true });
    el.addEventListener('keydown', touchedByUser);
    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointerleave', onLeave);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('wheel', touchedByUser);
      el.removeEventListener('keydown', touchedByUser);
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, [reverse]);

  const nudge = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * 420, behavior: 'smooth' });
  };

  return (
    <div className="marquee-wrap">
      <button type="button" className="m-arrow prev" aria-label="Pichle photos" onClick={() => nudge(-1)}>
        ‹
      </button>
      <div className="marquee" ref={ref} tabIndex={0} role="region" aria-label="Students ke masterpieces">
        <div className="track-m">{children}</div>
      </div>
      <button type="button" className="m-arrow next" aria-label="Agle photos" onClick={() => nudge(1)}>
        ›
      </button>
    </div>
  );
}
