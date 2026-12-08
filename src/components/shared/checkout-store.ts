'use client';
import { useSyncExternalStore } from 'react';
import type { PlanCode } from '@/types/domain';

/** Minimal global store so any "Join" button (anywhere in the server-rendered page) can open checkout. */
type State = { open: boolean; plan: PlanCode | null; nonce: number; returnFocus: HTMLElement | null };
let state: State = { open: false, plan: null, nonce: 0, returnFocus: null };
const listeners = new Set<() => void>();
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  listeners.forEach((l) => l());
};

export const checkoutStore = {
  open(plan: PlanCode | null, from?: HTMLElement | null) {
    set({
      open: true,
      plan,
      nonce: state.nonce + 1,
      returnFocus: from ?? (document.activeElement as HTMLElement | null),
    });
  },
  close() {
    const f = state.returnFocus;
    set({ open: false });
    f?.focus?.();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => state,
};

const server: State = { open: false, plan: null, nonce: 0, returnFocus: null };
export function useCheckoutState() {
  return useSyncExternalStore(checkoutStore.subscribe, checkoutStore.get, () => server);
}
