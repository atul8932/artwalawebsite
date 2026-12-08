'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/** When enrollment closes while the page is open, fetch fresh server data once (next batch / closed state). */
export function BatchRefresher({ closesAt }: { closesAt: string }) {
  const router = useRouter();
  useEffect(() => {
    const ms = Date.parse(closesAt) - Date.now();
    if (!Number.isFinite(ms) || ms <= 0 || ms > 7 * 86_400_000) return;
    const t = setTimeout(() => router.refresh(), ms + 2000);
    return () => clearTimeout(t);
  }, [closesAt, router]);
  return null;
}
