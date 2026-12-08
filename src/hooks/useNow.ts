'use client';
import { useSyncExternalStore } from 'react';

/**
 * One shared 1-second ticker for every countdown on the page. Only the tiny <Countdown> leaves
 * subscribe, so the rest of the app never re-renders because of the clock. The interval stops when
 * nothing is subscribed. Returns 0 during SSR/hydration (renders "–", like the original before JS ran).
 */
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

function emit() {
  now = Date.now();
  listeners.forEach((l) => l());
}
function onVisible() {
  if (document.visibilityState === 'visible') emit();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    now = Date.now();
    timer = setInterval(emit, 1000);
    document.addEventListener('visibilitychange', onVisible);
    queueMicrotask(emit);
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = undefined;
      document.removeEventListener('visibilitychange', onVisible);
    }
  };
}

export function useNow(): number {
  return useSyncExternalStore(
    subscribe,
    () => now,
    () => 0,
  );
}
