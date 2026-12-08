'use client';
import { useNow } from '@/hooks/useNow';
import { formatCountdown } from '@/utils/time';

/** Leaf countdown text. `target` is the server-stored deadline, so refreshing never resets it. */
export function Countdown({ target, className }: { target: string; className?: string }) {
  const now = useNow();
  const ms = Date.parse(target);
  const text = now && Number.isFinite(ms) ? formatCountdown(ms - now) : '–';
  return <span className={className}>{text}</span>;
}
