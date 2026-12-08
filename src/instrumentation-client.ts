/**
 * Browser-side setup. Sentry is loaded lazily (separate chunk) and only if NEXT_PUBLIC_SENTRY_DSN is
 * set, so it never adds to the initial JavaScript. Also registers the service worker in production.
 */
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  const start = () =>
    import('@sentry/nextjs').then((Sentry) =>
      Sentry.init({
        dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
        tracesSampleRate: 0.05,
        // Collect no personal data: no user info, cookies, request bodies or query strings.
        dataCollection: {
          userInfo: false,
          cookies: false,
          httpBodies: [],
          urlQueryParams: false,
          httpHeaders: {
            request: { deny: ['authorization', 'cookie', 'x-checkout-token', 'x-razorpay-signature'] },
            response: false,
          },
        },
        beforeSend(event) {
          delete event.user;
          if (event.request?.url) event.request.url = event.request.url.split('#')[0]; // checkout tokens live in the hash
          return event;
        },
      }),
    );
  if (document.readyState === 'complete') void start();
  else window.addEventListener('load', () => void start(), { once: true });
}

if (
  process.env.NODE_ENV === 'production' &&
  'serviceWorker' in navigator &&
  !location.pathname.startsWith('/admin')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  });
}
