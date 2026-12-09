# Artwala Academy — Portrait Course Website

Production-grade Next.js application converted from the original single-file HTML prototype
(`design/original-prototype.html`). The public page looks the same as the prototype (verified by
automated screenshot comparison at 13 screen widths) while everything behind it is real: Razorpay
payments, seat management, database, admin panel, emails/WhatsApp, invoices, SEO, analytics and security.

> **Status:** code complete and tested locally. **Not production-ready yet** — see
> [docs/FINAL-REPORT.md](docs/FINAL-REPORT.md) → "Before going live" for the external accounts,
> business details and legal review still needed. Run `npm run check:readiness` to see what's missing.

## What's inside (plain language)

| Part | What it does |
|---|---|
| Landing page (`/`) | The original design, now fed by the database: real prices, real batch dates, real seat counts. |
| Checkout | Same 3-step popup. Step 1 saves the student's details; step 2 opens official Razorpay; step 3 (welcome) appears **only after the server has verified the money arrived**. |
| Seat system | Seats are held for 20 minutes during payment so a batch can never be oversold, even if many people pay at the same moment. |
| Admin (`/admin`) | Dashboard, students, leads, payments, refunds, batches and content editing. Password + authenticator-app (MFA) login with roles. |
| Notifications | Confirmation email (Resend) and WhatsApp (Meta Business API), retried automatically if they fail. |
| Receipts | PDF receipt (or GST tax invoice once you configure GST) for every enrollment. |
| Policies | `/privacy-policy`, `/terms-and-conditions`, `/refund-policy`, `/contact` (template text — needs legal review). |

## Quick start (local computer)

You need **Node.js 22** and **Docker Desktop** (for the database). Then, in a terminal inside this folder:

```bash
npm install                      # 1. install libraries (also generates the Prisma client)
cp .env.example .env             # 2. create your settings file (works as-is for local dev)
docker compose up -d             # 3. start PostgreSQL + Redis
npx prisma migrate deploy        # 4. create the database tables
npm run db:seed                  # 5. create the course + the next batch (no fake students)
npm run admin:create -- --email you@example.com --name "Your Name" --role OWNER
npm run dev                      # 6. open http://localhost:3000  (admin: /admin)
```

Payments need Razorpay **test** keys in `.env` — see [docs/RAZORPAY.md](docs/RAZORPAY.md).

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` / `npm start` | Production build / run it |
| `npm run lint` · `npm run typecheck` · `npm run format` | Code quality |
| `npm test` | Unit + integration tests (needs the Docker database) |
| `npm run test:e2e` | Browser tests incl. checkout (Razorpay mocked) and visual comparison with the original |
| `npm run test:visual:baseline` | Re-capture reference screenshots from the original HTML |
| `npm run db:migrate` | Create a new migration after editing `prisma/schema.prisma` |
| `npm run check:readiness` | Lists everything still missing before go-live |
## Testing

 Works only on local Environment
## Documentation

- [docs/SETUP.md](docs/SETUP.md) — local setup, step by step (beginner friendly)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — how the pieces fit, payment flow, data model, caching
- [docs/RAZORPAY.md](docs/RAZORPAY.md) — test/live mode, webhooks, testing payments, reconciliation
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel, database, Redis, domain, crons, backups, rollback, costs
- [docs/NOTIFICATIONS.md](docs/NOTIFICATIONS.md) — Resend email, WhatsApp template, delivery tracking
- [docs/ADMIN.md](docs/ADMIN.md) — admin accounts, roles, MFA, daily operations, refunds, course-app access
- [docs/MEDIA-AND-ANALYTICS.md](docs/MEDIA-AND-ANALYTICS.md) — Cloudinary uploads, videos, GA4, Meta Pixel, Search Console
- [docs/SECURITY.md](docs/SECURITY.md) — security audit report and checklist
- [docs/PERFORMANCE.md](docs/PERFORMANCE.md) — measured Lighthouse results and bundle analysis
- [docs/DESIGN-CHANGES.md](docs/DESIGN-CHANGES.md) — every intentional difference from the original HTML
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) — common problems and fixes
- [docs/openapi.yaml](docs/openapi.yaml) — API reference
- [docs/FINAL-REPORT.md](docs/FINAL-REPORT.md) — what was built, test results, remaining work

## Folder structure

```text
src/
  app/(public)/        landing page, policy pages, payment status page
  app/admin/           admin panel (login, dashboard, students, leads, payments, batches, content)
  app/api/             REST endpoints (public, checkout, webhooks, cron, admin)
  components/landing/  one component per original section (HeroSection, PricingSection, …)
  components/checkout/ CheckoutModal, EnrollmentForm, PaymentSummary, PaymentSuccess
  components/admin/    admin UI pieces
  features/            business logic: batches (pricing, seats), payments, enrollments, notifications, invoices, content, admin
  lib/                 database, redis, razorpay client, auth, security, cache, logging
  validations/         Zod schemas shared by browser and server
prisma/                schema.prisma, migrations, seed.ts
tests/                 unit, integration (real Postgres), e2e + visual (Playwright)
design/                the original HTML prototype (source of truth for the design)
docs/                  documentation
```
