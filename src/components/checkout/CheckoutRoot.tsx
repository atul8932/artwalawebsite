'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { checkoutStore, useCheckoutState } from '@/components/shared/checkout-store';
import { loadCheckout } from './api';
import type { CheckoutConfig } from './types';

// The modal (form + validation + payment flow) is split into its own chunk and only downloaded when
// needed: prefetched when the browser is idle, rendered on the first "Join" click.
const CheckoutModal = dynamic(() => import('./CheckoutModal'), { ssr: false });

export function CheckoutRoot({ config }: { config: CheckoutConfig }) {
  const { open } = useCheckoutState();
  const [mounted, setMounted] = useState(false);
  if (open && !mounted) setMounted(true); // derived during render: once opened, keep the modal mounted
  useEffect(() => {
    // Download the checkout code only after the visitor starts interacting (scroll, touch, hover,
    // keyboard) — never during the initial load, so it can't delay the page becoming interactive.
    let done = false;
    const events = ['pointerdown', 'pointerover', 'keydown', 'scroll', 'touchstart'] as const;
    const prefetch = () => {
      if (done) return;
      done = true;
      events.forEach((ev) => window.removeEventListener(ev, prefetch));
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      };
      const run = () => void import('./CheckoutModal');
      if (w.requestIdleCallback) w.requestIdleCallback(run, { timeout: 3000 });
      else setTimeout(run, 500);
    };
    events.forEach((ev) => window.addEventListener(ev, prefetch, { passive: true }));
    // A refresh during payment: reopen the modal in status mode so the student sees the result.
    if (loadCheckout()?.paying) checkoutStore.open(null, null);
    return () => events.forEach((ev) => window.removeEventListener(ev, prefetch));
  }, []);
  return mounted ? <CheckoutModal config={config} /> : null;
}
