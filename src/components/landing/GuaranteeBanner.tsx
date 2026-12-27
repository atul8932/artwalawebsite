'use client';
import { useRef } from 'react';
import { LazyMotion, useInView, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';

const loadFeatures = () => import('./motion-features').then((r) => r.default);

const SPARKLES = [
  { left: '1.5%', top: '9%', size: 10, delay: 0 },
  { left: '58%', top: '76%', size: 10, delay: 0.9 },
  { left: '95%', top: '8%', size: 12, delay: 0.4 },
];

/**
 * Money-back guarantee banner shown beside the Join buttons; display only, not a link.
 * Readable without JS. Loops run only while it is on screen and never with reduced motion.
 */
export function GuaranteeBanner({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduced = useReducedMotion();
  const play = inView && !reduced;

  return (
    <LazyMotion features={loadFeatures} strict>
      <div ref={ref} className={`mbg-wrap ${className}`.trim()}>
        <m.div
          className="mbg-glow"
          aria-hidden="true"
          animate={
            play ? { opacity: [0.35, 0.9, 0.35], scale: [0.98, 1.02, 0.98] } : { opacity: 0.5, scale: 1 }
          }
          transition={play ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
        />
        <m.div
          className="mbg-card"
          animate={play ? { scale: [0.94, 1.03, 1] } : { scale: 1 }}
          transition={{ duration: play ? 0.6 : 0, ease: 'easeOut' }}
        >
          <div className="mbg">
            <m.span
              className="mbg-beam"
              aria-hidden="true"
              animate={play ? { rotate: 360 } : { rotate: 0 }}
              transition={play ? { duration: 4, repeat: Infinity, ease: 'linear' } : { duration: 0 }}
            />
            <span className="mbg-face" aria-hidden="true">
              <m.span
                className="mbg-shine"
                animate={play ? { x: ['-150%', '520%'] } : { x: '-150%' }}
                transition={
                  play
                    ? { duration: 1.3, repeat: Infinity, repeatDelay: 1.9, ease: 'easeInOut' }
                    : { duration: 0 }
                }
              />
            </span>
            {SPARKLES.map((s) => (
              <m.svg
                key={s.left}
                className="mbg-spark"
                viewBox="0 0 24 24"
                width={s.size}
                height={s.size}
                style={{ left: s.left, top: s.top }}
                aria-hidden="true"
                animate={
                  play ? { opacity: [0, 1, 0], scale: [0.3, 1.2, 0.3], rotate: [0, 90] } : { opacity: 0.6 }
                }
                transition={
                  play
                    ? { duration: 1.8, delay: s.delay, repeat: Infinity, repeatDelay: 0.6 }
                    : { duration: 0 }
                }
              >
                <path
                  fill="currentColor"
                  d="M12 0c1 7.5 4.5 11 12 12-7.5 1-11 4.5-12 12-1-7.5-4.5-11-12-12 7.5-1 11-4.5 12-12z"
                />
              </m.svg>
            ))}
            <m.span
              className="mbg-pct"
              animate={play ? { scale: [1.2, 0.94, 1, 1.07, 1] } : { scale: 1 }}
              transition={
                play ? { duration: 2.4, times: [0, 0.18, 0.28, 0.64, 1], ease: 'easeInOut' } : { duration: 0 }
              }
            >
              100%
            </m.span>
            <b className="mbg-tx">Money-Back Guarantee</b>
          </div>
        </m.div>
      </div>
    </LazyMotion>
  );
}
