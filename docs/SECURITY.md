# Security audit report

Scope: the Next.js application in this repository (public site, checkout, webhooks, cron, admin).
Method: design review against OWASP Top 10 (2021) and OWASP ASVS L2-relevant controls, plus automated
tests (`tests/integration/*`, `tests/e2e/*`) that exercise the controls marked ✅ below.
Status: **no open high-severity findings in code**. Residual risks and operator duties are listed at the end.

## Controls by threat

| Threat | Control | Tested |
|---|---|---|
| Payment tampering | Amount computed only on the server from PricingRules (integer paise); client-sent amounts are stripped by Zod; Razorpay order amount re-checked; captured amount/currency/order re-checked before enrollment; mismatches → NEEDS_REVIEW | ✅ |
| Forged payment success | HMAC-SHA256 signature over **stored** order id + payment id, constant-time compare; payment fetched from Razorpay API; welcome screen only after server confirmation | ✅ |
| Order swapping / IDOR | Checkout token (256-bit random, only SHA-256 stored) must own the order; status endpoint takes the token in a header; lead token HMAC-signed with expiry; admin ids validated as UUIDs and permission-checked | ✅ |
| Webhook forgery | HMAC-SHA256 over the exact raw body with a separate webhook secret; invalid → 400 + error log | ✅ |
| Replay / duplicate events | `WebhookEvent(provider,eventId)` unique; idempotent finalizer with row lock; unique `Enrollment.orderId`/`paymentId`; forward-only state machines | ✅ |
| Overselling (race conditions) | Seat allocation inside a transaction with `SELECT … FOR UPDATE` on the batch row; reservations with expiry; CHECK constraints | ✅ (12 concurrent checkouts for 5 seats) |
| Double charges from double clicks | Client button lock + server idempotency key + reuse of the open order/reservation | ✅ |
| Broken access control | Server-side `requireAdmin(permission)` on every admin API and page; least-privilege roles; edge proxy only for UX | ✅ |
| Authentication attacks | scrypt (N=2¹⁵) hashes; constant-time compare; dummy hash for unknown users (no user enumeration); per-IP and per-email rate limits; DB lockout after 5 failures (works even without Redis); TOTP MFA (secret AES-256-GCM encrypted at rest); session tokens hashed in DB; 12 h absolute / 2 h idle expiry; logout revokes server-side | ✅ |
| Session hijacking / CSRF | `__Host-` cookie, `HttpOnly`, `Secure`, `SameSite=Strict`; Origin check on every state-changing endpoint | ✅ |
| XSS | React escaping everywhere; no `innerHTML` (the prototype's `innerHTML` rendering was replaced); only raw HTML is JSON-LD, serialised with `<` escaped; email templates HTML-escape all values; CSP | unit |
| SQL injection | Prisma parameterised queries; the few raw queries use tagged templates (parameterised) | — |
| Mass assignment | `.strict()` Zod schemas for admin inputs; explicit field mapping in services | ✅ |
| Open redirects | No user-controlled redirects (redirect targets are constants) | — |
| Unsafe uploads | Admin-only (`content:manage`, MFA, same-origin). Type detected from file **content** (no SVG/HTML), size limits, random file names, path-traversal-safe serving with `nosniff`; Cloudinary uploads are **signed** (folder + formats pinned) and re-verified on register; media URLs must be `https://` or this site's `/media/…` | — |
| CSV/formula injection | Cells starting with `= + - @` are prefixed | ✅ |
| Secret leakage | Secrets only in server env (`server-only` imports); env validated with Zod; logger redacts secrets/PII keys; Sentry drops user, cookies, bodies, query strings; `.env*` git-ignored; nothing secret in `NEXT_PUBLIC_*` | ✅ (response checked for key secret) |
| DoS / API abuse | Redis rate limits per route (memory fallback); request size limits; timeouts on all outbound calls; static landing page at the edge | ✅ |
| Sensitive caching | `private, no-store` on payments/admin/enroll; service worker never caches API/admin/enroll or cross-origin; no PII in shared caches | ✅ (headers) |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` | ✅ |
| Transport | HSTS (2 years, preload) in production; `upgrade-insecure-requests` | ✅ |
| Privacy | Raw IPs never stored (HMAC-hashed); marketing consent opt-in, recorded with text version; analytics only after consent; no PII sent to analytics | ✅ |

## Security headers (all responses)

`Content-Security-Policy` (Razorpay, YouTube-nocookie, Cloudinary, GA/Meta, Sentry allow-listed),
`Strict-Transport-Security` (prod), `X-Content-Type-Options: nosniff`, `Referrer-Policy:
strict-origin-when-cross-origin`, `X-Frame-Options: DENY`, `Permissions-Policy` (camera/mic/geo off;
payment only for self + Razorpay), `Cross-Origin-Opener-Policy: same-origin-allow-popups` (needed for
UPI/3-D Secure popups). `X-Powered-By` removed. No CORS headers are sent (same-origin only).

## Residual risks / accepted trade-offs

1. **CSP allows `'unsafe-inline'` scripts.** Nonce-based CSP would force every page to render
   dynamically and lose static edge caching. Mitigated by React escaping, no user HTML rendering, and the
   other CSP directives. Revisit if user-generated HTML is ever added.
2. **Rate limits fall back to per-instance memory** if Redis is down (weaker during an outage). Admin login
   keeps its database lockout regardless.
3. **Checkout token in `sessionStorage`/URL fragment** (needed for refresh recovery). It only reveals that
   checkout's status and first name, never contact details or payment data, and expires with the session.
4. **MFA is optional for SUPPORT/VIEWER** roles (enforced for OWNER/ADMIN in production). Consider enforcing
   for all staff.
5. **Dependency audit:** `npm audit` reports 0 vulnerabilities at build time (an `effect` override pins a
   patched version for the Prisma CLI). Dependabot + CI audit keep watching.
6. **Client IP for rate limiting** is read from `X-Forwarded-For`. Vercel overwrites this header, so it
   can't be spoofed there; if you self-host behind another proxy, make sure the proxy sets it.
7. **Template legal text** — not a code risk, but a compliance one until reviewed.

## Operator checklist

- [ ] Unique, 32+ char `AUTH_SECRET`, `CRON_SECRET`, `RAZORPAY_WEBHOOK_SECRET` per environment
- [ ] Live Razorpay keys only in Vercel *Production*; test keys elsewhere
- [ ] MFA enabled for every OWNER/ADMIN; remove staff accounts when people leave
- [ ] Database user for the app has only the needed privileges (no superuser); separate migration user if your provider supports it
- [ ] Branch protection on `main` requiring CI
- [ ] Backups + quarterly restore test
- [ ] Sentry + uptime alerts configured
- [ ] Review the audit log monthly (`AuditLog` table / exports)
