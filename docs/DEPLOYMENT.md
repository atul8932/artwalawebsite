# Deployment (staging + production)

## Services

| Service | Needed? | Suggested provider | Notes |
|---|---|---|---|
| Hosting | **Required** | Vercel **Pro** | Vercel's free Hobby plan is for non-commercial use only and its cron jobs run at most once a day. Pro is billed per developer seat (currently $20/seat/month). |
| PostgreSQL | **Required** | Neon or Supabase (Mumbai/Singapore region) | Use the *pooled* URL as `DATABASE_URL`, the direct URL as `DIRECT_DATABASE_URL`. Enable point-in-time restore/backups. |
| Payments | **Required** | Razorpay | 2% + GST per successful domestic payment on the standard plan; no setup fee. |
| Redis | Recommended | Upstash Redis (REST) | Free tier is usually enough at launch. Without it caching/rate limits are per-instance. |
| Email | Recommended | Resend | Free tier covers early volumes; needs a verified domain. |
| WhatsApp | Optional | Meta WhatsApp Cloud API | Per-conversation charges by Meta for utility templates. |
| Media CDN | Optional | Cloudinary | Free tier for images/videos; or host videos on YouTube (unlisted) and paste links. |
| Monitoring | Recommended | Sentry | Free developer tier. |
| Analytics | Optional | GA4, Meta Pixel, Search Console | Free. |

Always check each provider's current pricing page before committing; plans change.

## First deployment

1. **Push the code to GitHub** (private repository). `.env` is git-ignored — keep it that way.
2. **Create the database** (Neon/Supabase) — one for staging, one for production.
3. **Create Upstash Redis** — one per environment.
4. **Import the repo in Vercel** → Framework: Next.js. Region is pinned to Mumbai (`bom1`) in `vercel.json`.
5. **Environment variables** (Vercel → Settings → Environment Variables). Copy names from `.env.example`.
   *Production* gets live Razorpay keys + production DB; *Preview* gets test keys + staging DB and
   `APP_ENV=staging`. Required: `DATABASE_URL`, `DIRECT_DATABASE_URL`, `AUTH_SECRET`, `CRON_SECRET`,
   `NEXT_PUBLIC_APP_URL`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `APP_ENV`.
6. **Deploy.** The build command in `vercel.json` runs `prisma migrate deploy` first, so the schema is
   always migrated before new code goes live. A failing migration fails the deploy (old version keeps running).
7. **Seed once** (from your computer, pointing at the production DB):
   `DATABASE_URL=… DIRECT_DATABASE_URL=… npm run db:seed` then
   `… npm run admin:create -- --email owner@… --role OWNER`.
8. **Domain:** Vercel → Domains → add `artwalaacademy.com` (example) → follow DNS instructions. HTTPS is automatic.
   Set `NEXT_PUBLIC_APP_URL=https://yourdomain` and redeploy.
9. **Razorpay webhook** → production URL (see RAZORPAY.md).
10. **Crons:** `vercel.json` schedules `/api/cron/reconcile` every 5 min and `/api/cron/jobs` every 2 min
    (Vercel sends `Authorization: Bearer $CRON_SECRET`). On a plan without sub-daily crons, enable the
    GitHub fallback: repo variable `ENABLE_CRON_FALLBACK=true`, secrets `APP_URL`, `CRON_SECRET`
    (`.github/workflows/cron-fallback.yml`).
11. Log in to `/admin` → **Security** → set up MFA. Fill **Content → Business/Tax/Policies**.
12. Run `npm run check:readiness` with production env vars — fix every BLOCKING item.
13. **Search Console:** add the domain property (DNS verification, or set `GOOGLE_SITE_VERIFICATION`),
    submit `https://yourdomain/sitemap.xml`.

## CI/CD

`.github/workflows/ci.yml` runs on every push/PR: install → `npm audit` (high, prod deps) → lint →
format check → typecheck → migrations on a fresh Postgres → unit + integration tests (real Postgres and
Redis) → production build → Playwright e2e + visual regression against the original design → CodeQL.
Protect the `main` branch in GitHub (require the CI check) so a failing build can't be merged; Vercel
deploys `main` to production and every PR to a preview (staging) URL.

## Health checks & monitoring

* `GET /api/health` → `{status, checks:{database, cache}}` (200 or 503, no internal details). Point an
  uptime monitor (Better Stack, UptimeRobot, Vercel checks) at it every minute.
* Sentry: set `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN`
  (source maps are uploaded and then deleted from the deployment). Personal data is stripped.
* Logs are structured JSON with request ids (`x-request-id`). In Vercel → Logs, create alerts for:
  `"level":"error"` spikes, `razorpay webhook signature verification failed`, `ALERT notification backlog`,
  `database unavailable`, `slow api`.
* Admin dashboard shows: payments needing review, failed notifications, failed webhooks, pending course access.

## Backups and restore

* Enable automated backups / point-in-time recovery in Neon or Supabase (daily + PITR window ≥ 7 days).
* Extra weekly logical backup (keep encrypted, off-site):
  `pg_dump "$DIRECT_DATABASE_URL" --format=custom --no-owner -f artwala-$(date +%F).dump`
* **Restore** into a new database: `pg_restore --no-owner --dbname "$NEW_DIRECT_URL" artwala-YYYY-MM-DD.dump`,
  then point `DATABASE_URL`/`DIRECT_DATABASE_URL` at it and redeploy. Test a restore once a quarter.
* Razorpay remains the system of record for money: after any restore run the reconciliation cron and
  compare the Razorpay dashboard settlement report with *Admin → Payments → Export CSV*.

## Rollback

* **Code:** Vercel → Deployments → previous deployment → *Promote to Production* (instant).
* **Database:** migrations are additive by convention. If a release needs a destructive change, ship it in
  two steps (expand → migrate data → contract) so the previous deployment keeps working during rollback.

## Scaling notes

* Landing page is static at the edge (ISR) — launch-day traffic mostly never reaches the database.
* Keep `DATABASE_POOL_MAX` small (3–5) per instance and use the provider's pooler.
* Seat allocation serialises only per batch row; it comfortably handles hundreds of checkouts per minute.

## Hosting on Render (+ Cloudflare) — notes

* **Crons:** `vercel.json` is ignored on Render. Use a free external scheduler (e.g. cron-job.org) with
  `GET https://<domain>/api/cron/reconcile` every 5 min and `GET https://<domain>/api/cron/jobs` every 2 min,
  sending the header `Authorization: Bearer <CRON_SECRET>` (set `CRON_SECRET` in Render's environment).
* **Cloudflare proxy (your own account):** set `BEHIND_CLOUDFLARE=true` in the environment so rate limits use the
  real visitor IP (`CF-Connecting-IP`). Leave it unset when the site is not proxied through Cloudflare.
  SSL/TLS mode must be *Full (strict)*; add a WAF skip rule for `/api/webhooks/razorpay`.
