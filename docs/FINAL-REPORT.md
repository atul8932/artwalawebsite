# Final report

Date: 8 December 2026 · Stack: Next.js 16.5 (App Router, React 19.3, TypeScript strict), PostgreSQL 16 +
Prisma 7.10, Redis (Upstash / node-redis), Razorpay Standard Checkout, Resend, WhatsApp Cloud API,
Cloudinary, Sentry, GA4/Meta Pixel, Vitest 5, Playwright 1.65, GitHub Actions, Vercel.

**Verdict: code complete and verified locally — NOT yet production-ready.** Going live needs the external
accounts, business details and legal review listed at the end. `npm run check:readiness` enforces them.

## 1. Completed features

| Area | Delivered |
|---|---|
| Design preservation | Original CSS reused verbatim; one React component per original section; visual regression vs. the original HTML at 13 widths (≤0.031 % pixels differ, identical page heights). 20 intentional changes documented in DESIGN-CHANGES.md |
| Components | AnnouncementBar, Navbar, HeroSection, SocialProof, BeforeAfterSection, DemoVideo, TestimonialCarousel, MasterpieceMarquee, CourseEligibility, HybridLearningSection, CredibilitySection, MentorSection/MissionSection, CareerSection, PricingSection (Basic/Pro cards, SeatAvailability, Countdown), FAQSection, FinalCTA, Footer, StickyEnrollmentBar, DemoNotificationToast, CheckoutModal, EnrollmentForm, PaymentSummary, PaymentSuccess |
| Rendering | Server Components by default; small client islands; one shared countdown ticker (no app-wide re-render); no `innerHTML`; timers/observers cleaned up |
| Payments | Server-priced Razorpay orders (paise), idempotency keys, seat holds, lazy Razorpay script, signature + amount + capture verification, pending/failed/cancelled/review states, webhooks (raw-body HMAC, de-duplication, out-of-order safe), reconciliation cron, on-demand reconciliation, recovery page |
| Seats & batches | Admin-managed batches, launch/regular/founding pricing with seat limits, server-authoritative countdown, row-locked allocation (tested: 12 concurrent buyers for 5 seats → exactly 5), reservation expiry, late-payment review flow |
| Database | 24 normalised tables, UUIDs, FKs, unique constraints, indexes, CHECK constraints, explicit state machines, migration + idempotent seed (no fabricated data) |
| Caching | CDN/ISR (30 s + on-demand revalidation), immutable static assets, Redis cache-aside with stampede protection and graceful fallback, `no-store` on sensitive routes |
| Admin | `/admin` with scrypt passwords, TOTP MFA, 4 roles, lockout, audit log; dashboard, students, leads (consent/UTM filters), payments (reconcile, enroll-anyway, refunds), batches, content & media management, CSV exports |
| Notifications | Persistent jobs, immediate send via `after()` + cron safety net, exponential backoff, de-duplication, delivery tracking (WhatsApp webhook), Resend idempotency keys |
| Invoices | FY-based gap-free numbering, immutable snapshots, PDF receipts; GST tax invoices only when GST is configured |
| Course delivery | Signed HTTP provisioning adapter + manual "Mark access given" workflow |
| SEO | Metadata, canonical, OG image, robots, sitemap, Organization/Course/Offer/FAQPage/BreadcrumbList JSON-LD (no ratings), `lang="hi-Latn"`, staging/preview noindex |
| Analytics | GA4 + Meta Pixel behind consent, required events, de-duplicated purchase, UTM capture, no PII |
| Accessibility | Focus trap/restore, Escape, labels, error association, sr-only context, reduced motion, accessible carousel/progress bar |
| PWA | Manifest, icons, conservative service worker (static assets + offline page only; never API/admin/payments) |
| Legal pages | Privacy, Terms, Refund, Contact with configurable business details and template-language warnings |
| Ops | Health endpoint, structured logs with request ids and redaction, Sentry (PII-scrubbed), alerts guidance, readiness checker, CI, cron fallback, Docker Compose, backups/rollback docs |

## 2. Files

247 files, ~15,800 lines of TypeScript/CSS/SQL (excluding docs). Main locations:
`src/app` (pages + 38 API routes), `src/components` (landing 24, checkout 7, admin 9, shared 10),
`src/features` (batches, payments, enrollments, invoices, notifications, content, admin, course-delivery),
`src/lib` (database, redis, cache, razorpay, auth, security, media, analytics, http, logger),
`prisma/` (schema, migration, seed), `tests/` (unit, integration, e2e, visual baselines),
`docs/` (12 documents), `.github/workflows/` (CI, cron fallback), `design/original-prototype.html`.
Nothing existed before (new project), so all files are new.

## 3. Tests executed (actual results, 8 Dec 2026)

| Suite | Result |
|---|---|
| ESLint (next/core-web-vitals + typescript) | 0 problems |
| TypeScript strict (`tsc --noEmit`) | 0 errors |
| Prettier | all files formatted |
| Unit (Vitest) — money, phone, IST/countdown, pricing, availability, state machines, signatures, invoices, validation, cache/stampede/Redis-down, rate limit fallback, CSV injection, permissions, components (RTL) | 57 passed |
| Integration (real PostgreSQL; Razorpay **mocked**) — lead capture & consent, CSRF, closed enrollment, server pricing & amount tampering, idempotent orders, concurrency/overselling, founding limits, signature forgery, order swapping, amount mismatch, pending state, webhook forgery/duplicates/races/out-of-order, reconciliation, on-demand recovery, cancelled checkout, late payments, availability privacy; admin auth, lockout, session revocation, MFA enforcement, RBAC, CSV audit, refunds, notifications retry/idempotency, content cache invalidation, mass assignment, batch validation | 38 passed |
| Real Redis | 1 passed (local Redis 7) |
| Real Razorpay Test Mode | 1 **skipped** — needs `RAZORPAY_TEST_KEY_ID/SECRET` |
| Playwright functional (Chrome; Razorpay **mocked** via fake checkout.js + mock API) — SEO/JSON-LD, no overflow at 13 widths, countdown persistence, FAQ keyboard, carousel, legal pages, security headers, modal focus trap/Escape, plan preselection, Hinglish validation, success, double-click, cancel, failure, recovery page, admin login/RBAC, admin content edit → live site | 29 passed |
| Playwright visual regression vs. original HTML (13 widths) | 13 passed |
| `npm audit` | 0 vulnerabilities |
| Production build | success (static `/`, ISR 30 s) |

Bugs found and fixed by the tests during development: (1) a cancelled Razorpay window could briefly show
"verifying" — status now reports "not paid yet" (regression test added); (2) env-cache issue in tests;
(3) duplicate gateway order ids are refused safely (seat released).

## 4. Performance (see PERFORMANCE.md)

Mobile Lighthouse (3 runs, prod build, local): Performance 88/94/89, Accessibility 96, Best Practices 100,
SEO 100, LCP 1.3 s, CLS ≤ 0.027, TBT 290–450 ms. Desktop: Performance 99, LCP 0.3 s.
Initial JS ~189 KB gz (≈157 KB framework, ≈32 KB app); checkout 49 KB gz loaded on interaction.
Mobile performance misses the 95 target mainly because of the original design's continuous CSS
animations (measured: ~140 ms TBT and ~1.4 s style/layout even with JavaScript blocked).

## 5. Security improvements (see SECURITY.md)

Server-side pricing and verification, HMAC signatures (checkout + webhook), idempotency and row locks,
forward-only state machines, CSRF origin checks, `__Host-` SameSite=Strict cookies, scrypt + TOTP MFA,
RBAC on every API, rate limiting with fallback, CSP/HSTS/headers, signed uploads, PII redaction in logs
and Sentry, hashed IPs, consent-gated analytics, `no-store` for sensitive data, CSV injection guard.

## 6. Remaining limitations

1. Real Razorpay payments were not executed here (sandbox has no internet access to Razorpay); flows were
   tested against a faithful mock + unit-tested signatures. Run the Test Mode checklist in RAZORPAY.md.
2. Email/WhatsApp providers were not contacted (no credentials); code paths are tested with mocks.
3. The Artwala app's API is unknown → manual provisioning by default; adapt `buildPayload` when documented.
4. Mobile Lighthouse performance 88–94 (target 95) — see the design-level options in PERFORMANCE.md.
5. Policy pages contain template language that must be reviewed by a lawyer/CA.
6. Placeholder media (videos, student artwork, mentor photos) remain until real assets and consents are provided.
7. Lighthouse/PageSpeed field data (INP, real TTFB from India) can only be measured after deployment.
8. Migration SQL was generated with Prisma's official schema engine (WASM build) because the sandbox
   couldn't download the native binary; `prisma migrate deploy` applies it normally on your machine/CI.

## 7. Required credentials / accounts

| Item | Where | Env vars |
|---|---|---|
| Razorpay (test + live keys, 2 webhooks) | dashboard.razorpay.com | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` |
| PostgreSQL ×2 (staging, prod) | Neon / Supabase | `DATABASE_URL`, `DIRECT_DATABASE_URL` |
| Redis ×2 | Upstash | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` |
| Secrets | generate | `AUTH_SECRET`, `CRON_SECRET` |
| Hosting + domain | Vercel Pro, your registrar | `NEXT_PUBLIC_APP_URL`, `APP_ENV` |
| Email | Resend + verified domain | `RESEND_API_KEY`, `EMAIL_FROM` |
| WhatsApp | Meta Business, approved template | `WHATSAPP_*` |
| Media (optional) | Cloudinary | `CLOUDINARY_*` |
| Monitoring | Sentry | `SENTRY_*`, `NEXT_PUBLIC_SENTRY_DSN` |
| Analytics (optional) | GA4, Meta, Search Console | `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_META_PIXEL_ID`, `GOOGLE_SITE_VERIFICATION` |

## 8. Deployment steps (summary — details in DEPLOYMENT.md)

1. Push to a private GitHub repo → CI must pass. 2. Create DBs/Redis. 3. Import into Vercel, set env per
environment. 4. Deploy (migrations run automatically). 5. Seed + create OWNER admin, enable MFA.
6. Fill business/tax/policy content, upload media. 7. Configure Razorpay webhooks, Resend, WhatsApp.
8. Domain + HTTPS. 9. `npm run check:readiness` → 0 blocking. 10. Test Mode end-to-end on staging,
then switch production to live keys and do one small real payment + refund.

## 9. Production readiness checklist

- [ ] All required env vars set per environment (test keys only in staging)
- [ ] Business legal name, registered address, phone, grievance officer entered
- [ ] Policies legally reviewed and marked reviewed
- [ ] GST decision confirmed with CA (receipt vs. tax invoice; rate; SAC)
- [ ] OWNER/ADMIN MFA enabled
- [ ] Razorpay live activation complete; live webhook configured and delivering 200s
- [ ] Resend domain verified; WhatsApp template approved; test messages received
- [ ] Cron jobs running (check `RECONCILIATION_RUN` in audit log every 5 min)
- [ ] Sentry receiving events; uptime monitor on `/api/health`
- [ ] Backups/PITR enabled; one restore rehearsed
- [ ] Real videos/artwork uploaded with student consent; public numbers re-verified
- [ ] Staging end-to-end test with Razorpay Test Mode: success, failure, cancel, refund, late payment
- [ ] Search Console verified; sitemap submitted
- [ ] `npm run check:readiness` reports 0 blocking items
