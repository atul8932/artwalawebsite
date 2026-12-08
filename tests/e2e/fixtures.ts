import { test as base, expect, type Page } from '@playwright/test';

/**
 * Replaces https://checkout.razorpay.com/v1/checkout.js with a tiny fake (MOCKED gateway UI).
 * mode 'success' → "pays" via the mock API and calls the success handler with a real HMAC signature;
 * 'cancel' → closes the window; 'fail' → emits payment.failed then closes.
 */
export async function mockRazorpayCheckout(page: Page, mode: 'success' | 'cancel' | 'fail' = 'success') {
  await page.route('https://checkout.razorpay.com/v1/checkout.js', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `window.__rzpOpened = 0;
      window.Razorpay = function (opts) {
        var failCb = null;
        return {
          on: function (ev, cb) { if (ev === 'payment.failed') failCb = cb; },
          open: function () {
            window.__rzpOpened++;
            window.__rzpLastOptions = { key: opts.key, order_id: opts.order_id, amount: opts.amount, prefill: opts.prefill };
            var mode = ${JSON.stringify(mode)};
            if (mode === 'cancel') return setTimeout(function () { opts.modal.ondismiss(); }, 50);
            if (mode === 'fail') return setTimeout(function () { failCb && failCb({ error: { code: 'BAD_REQUEST_ERROR' } }); opts.modal.ondismiss(); }, 50);
            fetch('/__e2e/pay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ order_id: opts.order_id }) })
              .then(function (r) { return r.json(); })
              .then(function (r) { opts.handler(r); });
          }
        };
      };`,
    }),
  );
  // Same-origin shim (keeps the CSP intact) → forwards to the mock Razorpay API server.
  await page.route('**/__e2e/pay', async (route) => {
    const res = await fetch('http://localhost:4010/__pay', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: route.request().postData() ?? '{}',
    });
    await route.fulfill({ status: res.status, contentType: 'application/json', body: await res.text() });
  });
}

let phoneSeq = Math.floor(Math.random() * 1_000_000);
export const uniquePhone = () => '9' + String(100_000_000 + (++phoneSeq % 899_999_999)).slice(-9);

export async function fillEnrollment(
  page: Page,
  opts: { name?: string; phone?: string; email?: string; terms?: boolean } = {},
) {
  await page.fill('#f-name', opts.name ?? 'Pooja Sharma');
  await page.fill('#f-phone', opts.phone ?? uniquePhone());
  await page.fill('#f-email', opts.email ?? 'pooja.e2e@example.com');
  if (opts.terms ?? true) await page.check('#f-terms');
}

export const test = base;
export { expect };
