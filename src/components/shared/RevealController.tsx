'use client';
import { useEffect } from 'react';

/**
 * Progressive-enhancement scroll animations, same behaviour as the prototype: content is fully visible
 * without JS; when JS runs (and the user doesn't prefer reduced motion) <html> gets `.anim` and elements
 * marked .rv / .pop / .wordline / .fit div / .hcard animate in once when they enter the viewport.
 * One shared IntersectionObserver; everything is cleaned up on unmount. Also pauses off-screen marquees.
 */
export function RevealController() {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cleanups: (() => void)[] = [];

    if ('IntersectionObserver' in window) {
      const marqueeIo = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) =>
            e.target.querySelector('.track-m')?.classList.toggle('paused', !e.isIntersecting),
          ),
        { rootMargin: '100px 0px' },
      );
      document.querySelectorAll('.marquee').forEach((m) => marqueeIo.observe(m));
      cleanups.push(() => marqueeIo.disconnect());
    }

    if ('IntersectionObserver' in window && !reduce) {
      const root = document.documentElement;
      root.classList.add('anim');
      const io = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (!e.isIntersecting) return;
            e.target.classList.add('on');
            io.unobserve(e.target);
          }),
        { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
      );
      const els = document.querySelectorAll('.rv, .pop, .wordline');
      els.forEach((el) => io.observe(el));
      // Safety net (as in the prototype): anything already on screen after 1.5 s is shown.
      const t = setTimeout(() => {
        els.forEach((el) => {
          if (el.getBoundingClientRect().top < innerHeight) el.classList.add('on');
        });
      }, 1500);
      cleanups.push(() => {
        clearTimeout(t);
        io.disconnect();
        root.classList.remove('anim');
      });
    }
    return () => cleanups.forEach((c) => c());
  }, []);
  return null;
}
