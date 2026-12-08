'use client';
import { useEffect } from 'react';
import Link from 'next/link';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN)
      void import('@sentry/nextjs').then((S) => S.captureException(error));
  }, [error]);
  return (
    <main className="doc" id="top">
      <div className="in">
        <h1>Kuch gadbad ho gayi 😕</h1>
        <p>Page load karte waqt error aaya. Dobara try karo — agar payment kiya tha to woh safe hai.</p>
        {error.digest && <p className="meta">Error ref: {error.digest}</p>}
        <p style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-main" onClick={reset}>
            Dobara try karo
          </button>
          <Link className="btn btn-line" style={{ color: 'var(--purple)' }} href="/">
            Home
          </Link>
        </p>
      </div>
    </main>
  );
}
