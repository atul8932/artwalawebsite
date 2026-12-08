/** Server-side error monitoring (Sentry) — enabled only when SENTRY_DSN is set. PII is scrubbed. */
export async function register() {
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.APP_ENV ?? process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE ?? 0.1),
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
      if (event.request) {
        delete event.request.cookies;
        delete event.request.data;
        if (event.request.headers) {
          for (const h of Object.keys(event.request.headers))
            if (/cookie|authorization|token|signature/i.test(h)) delete event.request.headers[h];
        }
        if (event.request.query_string) event.request.query_string = '[redacted]';
      }
      delete event.user;
      return event;
    },
  });
}

export async function onRequestError(...args: unknown[]) {
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import('@sentry/nextjs');
  (Sentry.captureRequestError as (...a: unknown[]) => void)(...args);
}
