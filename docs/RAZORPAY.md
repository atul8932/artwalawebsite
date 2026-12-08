# Razorpay setup

The integration uses **Razorpay Standard Checkout** with server-side orders, server-side signature
verification, payment fetch/capture verification, webhooks and scheduled reconciliation.
No card, UPI PIN or bank data ever touches our servers.

## 1. Test mode (do this first)

1. Sign up at https://dashboard.razorpay.com and switch the dashboard to **Test Mode**.
2. *Account & Settings → API Keys → Generate Test Key*. Put them in `.env` (local) or Vercel *Preview* env:
   ```
   RAZORPAY_KEY_ID=rzp_test_...
   RAZORPAY_KEY_SECRET=...
   ```
3. *Account & Settings → Webhooks → Add New Webhook*
   * URL: `https://<your-staging-domain>/api/webhooks/razorpay`
   * Secret: generate a random string (different from the key secret) → `RAZORPAY_WEBHOOK_SECRET`
   * Events: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`,
     `refund.created`, `refund.processed`, `refund.failed`
4. *Account & Settings → Payment Capture*: keep **automatic capture** on (the app also captures
   authorized payments itself as a fallback, only for the exact expected amount).
5. Pay on the site with Razorpay's official test instruments (see Razorpay docs → "Test card details" /
   "Test UPI"); try success, failure and closing the popup.
6. Optional CI check against real Test Mode: add repository secrets `RAZORPAY_TEST_KEY_ID` /
   `RAZORPAY_TEST_KEY_SECRET` → `tests/integration/razorpay.live.test.ts` runs automatically.

## 2. Live mode (go-live)

1. Complete Razorpay KYC/activation. Razorpay reviews the website: the policy pages
   (`/privacy-policy`, `/terms-and-conditions`, `/refund-policy`, `/contact`) must show your **real**
   business name, address, phone and grievance contact — fill them in *Admin → Content → Business* and
   get the policy text legally reviewed first.
2. Generate **Live** keys and a **separate live webhook** (same URL on the production domain, new
   secret). Put them only in Vercel's *Production* environment.
3. Never use live keys in local/staging, and never put the key secret in any `NEXT_PUBLIC_` variable.
4. Do one real ₹1 test? Razorpay doesn't allow arbitrary amounts here — instead create a temporary
   batch in admin with a small price, pay with your own UPI, check email/WhatsApp/receipt, then refund it
   from *Admin → Payments* and delete/close the batch.

## 3. How verification works (for reviewers)

1. `POST /api/payments/create-order` computes the amount from the database, holds a seat, creates the
   Razorpay order and stores `razorpayOrderId` + `amountPaise`.
2. After checkout, `POST /api/payments/verify` recomputes
   `HMAC_SHA256(storedOrderId + "|" + paymentId, KEY_SECRET)` and compares in constant time, then fetches
   the payment from Razorpay and checks order id, amount, currency and `captured` status.
3. `POST /api/webhooks/razorpay` verifies `X-Razorpay-Signature = HMAC_SHA256(rawBody, WEBHOOK_SECRET)`
   on the raw text, de-duplicates by `X-Razorpay-Event-Id`, and runs the same idempotent finalizer.
4. `GET /api/cron/reconcile` (every 5 min) fetches payments for unpaid recent orders and finalizes any
   captured ones — this recovers students who closed the browser.

## 4. Operations

* **Payments needing review** (dashboard card): open *Admin → Payments*, filter `NEEDS_REVIEW`.
  Reasons: `NO_SEAT_LATE_PAYMENT`, `AMOUNT_MISMATCH`, `ALREADY_ENROLLED_IN_BATCH`, `DUPLICATE_PAYMENT`.
  Resolve with **Enroll anyway** (OWNER, type `ENROLL`) or **Refund** (OWNER, type `REFUND`).
* **Refunds** are created through the API with an idempotency key, recorded in `Refund`, audited, and
  kept in sync by refund webhooks (refunds made in the Razorpay dashboard are imported too).
* Razorpay charges per successful transaction (currently 2% + GST on standard domestic methods; check
  your account's rate card).
