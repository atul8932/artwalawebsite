# Architecture

## Overview

```mermaid
flowchart LR
  subgraph Browser
    LP[Landing page<br/>static HTML + small client islands]
    CO[Checkout modal<br/>lazy-loaded]
    RZ[Razorpay Checkout<br/>official script, loaded on Pay]
    AD[Admin panel]
  end
  subgraph Vercel["Next.js on Vercel (stateless)"]
    RSC[Server Components<br/>ISR, revalidate 30 s]
    API[Route handlers /api/*]
    CRON[Cron routes<br/>reconcile · jobs]
  end
  PG[(PostgreSQL<br/>source of truth)]
  RD[(Redis / Upstash<br/>cache + rate limits)]
  RP[Razorpay API]
  RS[Resend email]
  WA[WhatsApp Cloud API]
  CL[Cloudinary CDN]
  APP[Artwala course app<br/>optional provisioning API]

  LP --> RSC
  CO --> API
  RZ <--> RP
  CO --> RZ
  AD --> API
  RSC --> RD --> PG
  API --> PG
  API --> RD
  API --> RP
  RP -- webhooks --> API
  CRON --> RP
  CRON --> RS
  CRON --> WA
  CRON --> APP
  LP --> CL
```

* **PostgreSQL is the only source of truth** for prices, seats, orders, payments and enrollments.
* **Redis is only a cache and a rate-limit counter.** If it disappears, the site keeps working
  (public data falls back to the database; rate limits fall back to per-server memory).
* Every server instance is stateless, so Vercel can scale horizontally during a launch spike.

## Payment flow

```mermaid
sequenceDiagram
  participant S as Student (browser)
  participant A as Next.js API
  participant D as PostgreSQL
  participant R as Razorpay
  S->>A: POST /api/leads (name, phone, email, plan, consent)
  A->>D: upsert Lead + ConsentRecords
  A-->>S: leadToken (signed, 2 h)
  S->>A: POST /api/checkout/session
  A->>D: price from PricingRules, availability check
  A-->>S: checkoutToken (random, only its SHA-256 is stored) + server price summary
  S->>A: POST /api/payments/create-order (idempotency key)
  A->>D: BEGIN; lock session; lock batch row; count seats; create SeatReservation (20 min) + Order(CREATING); COMMIT
  A->>R: create order (amount from DB, in paise)
  A->>D: Order.razorpayOrderId, status CREATED
  A-->>S: key_id, order_id, amount (no secrets)
  S->>R: pays in official Razorpay Checkout
  R-->>S: payment_id, order_id, signature
  S->>A: POST /api/payments/verify
  A->>A: HMAC(stored order_id | payment_id, key_secret) == signature?
  A->>R: GET payment (amount, currency, order, status); capture if authorized
  A->>D: finalize (one transaction, order row locked): Payment, Student, Enrollment, Invoice, NotificationJobs, AuditLog
  A-->>S: CONFIRMED → welcome screen (or PENDING / REVIEW — never a fake success)
  R-->>A: webhook payment.captured / order.paid (also finalizes; idempotent)
```

Safety nets when something goes wrong:

| Situation | What happens |
|---|---|
| Browser closed after paying | Webhook finalizes; `/api/cron/reconcile` (every 5 min) asks Razorpay about recent unpaid orders; the status page reconciles on demand. |
| Same webhook delivered twice / out of order | `WebhookEvent (provider, eventId)` is unique; state machines are forward-only (CAPTURED never goes back to FAILED); `Enrollment.orderId` and `Enrollment.paymentId` are UNIQUE. |
| Many students paying for the last seats | Seat checks run inside a transaction holding a `SELECT … FOR UPDATE` lock on the batch row, so they are serialised across all servers. |
| Payment arrives after the 20-minute hold expired | If a seat is still free it is honoured. If not, the order becomes `NEEDS_REVIEW` (owner can "Enroll anyway" or refund) — a student is never silently moved to another batch. |
| Amount/currency mismatch | `NEEDS_REVIEW`, no enrollment. |
| Student pays twice | Second payment is flagged `NEEDS_REVIEW` (`ALREADY_ENROLLED_IN_BATCH` / `DUPLICATE_PAYMENT`) for refund. |
| Razorpay down while creating the order | Order marked FAILED, seat released, friendly retry message. |
| Email/WhatsApp down | Jobs retry with exponential backoff (1 min → 6 h, 6 attempts); the enrollment is never undone. |

## State machines (`src/features/enrollments/state.ts`)

* **Order:** CREATING → CREATED → ATTEMPTED → PAID (terminal); FAILED/EXPIRED can still become PAID (late success); NEEDS_REVIEW → PAID (admin).
* **Payment:** CREATED → AUTHORIZED → CAPTURED → (PARTIALLY_)REFUNDED; FAILED → CAPTURED allowed (Razorpay sometimes recovers); CAPTURED → FAILED **never**.
* **SeatReservation:** ACTIVE → CONVERTED / EXPIRED / RELEASED; EXPIRED → CONVERTED (late payment that still fits).

## Seat arithmetic (`src/features/batches/availability.ts`)

`used = paid Basic + live Basic holds + (paid Pro + live Pro holds)` (Pro counts toward the total unless
configured otherwise). Pro additionally cannot exceed its own capacity. "Seats filled" on the website
shows **paid** enrollments only.

## Pricing (`src/features/batches/pricing.ts`)

Each batch has PricingRules per plan and tier (FOUNDING / LAUNCH / REGULAR) with optional start/end
times and seat limits. The first active rule (by priority) whose time window is open and whose seat
limit isn't used up wins. The founding tier only appears on the website once it is real (running or
sold out). Order amounts are frozen on the Order row; later price changes never affect existing orders.

## Data model

24 tables (see `prisma/schema.prisma`): Course, CoursePlan, Batch, PricingRule, Student, Lead,
ConsentRecord, CheckoutSession, SeatReservation, Order, Payment, Enrollment, Invoice, InvoiceCounter,
Refund, AdminUser, AdminSession, Testimonial, StudentArtwork, Mentor, SiteSetting, WebhookEvent,
NotificationJob, AuditLog.
All money is integer **paise**; all timestamps are UTC (`timestamptz`); dates are displayed in
Asia/Kolkata. UUID primary keys; foreign keys use `Restrict` for financial records; CHECK constraints
guard amounts and batch capacities/dates.

## Caching layers

| Layer | What | TTL |
|---|---|---|
| Browser/CDN | `/_next/static/*` (content-hashed) | 1 year, immutable |
| CDN (ISR) | Landing page HTML | regenerated in background every 30 s, and immediately after admin edits (`revalidatePath`) |
| CDN | `/api/availability` | 10 s (+30 s stale-while-revalidate) |
| Redis | site content 10 min · testimonials/artworks 15 min · course/mentors 30 min · current batch 30 s · availability 10 s | configurable via `CACHE_TTL_*` |
| Never cached | order creation, verification, seat allocation, refunds, admin auth, payment status | `private, no-store` |

Stampede protection: concurrent misses share one in-flight promise per instance and a 5-second Redis
`SET NX` lock across instances.

## Front-end structure

Server Components render every section to static HTML. Only these are client components: countdown
leaves (one shared 1-second ticker — the rest of the page never re-renders), Join buttons, the
testimonial dots, sticky bar, demo toast, seat bar, scroll-reveal controller, video players (click to
load), consent banner and the checkout modal (downloaded on first interaction).

## Background work

Serverless functions don't keep running after a response, so persistent work is stored in the database:
`NotificationJob` rows are processed right after the response via `after()` **and** by
`/api/cron/jobs` (every 2 min) as a safety net; `/api/cron/reconcile` (every 5 min) recovers payments,
expires seat holds, cleans stuck orders and marks abandoned leads.
