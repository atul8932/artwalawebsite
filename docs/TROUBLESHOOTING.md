# Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `sh: next: not found` | Libraries not installed yet | `npm install` |
| `docker compose up` → "address already in use" | Another PostgreSQL/Redis on your computer uses that port | Docker uses 55432/56379; if still busy, change the left-hand port in `docker-compose.yml` and the same number in `.env` |
| "DATABASE_URL is not set" / Prisma says `placeholder` / "client password must be a string" | `.env` missing or empty | `cp .env.example .env`, then set `AUTH_SECRET` |
| "Can't reach database server" | Database container not running | `docker compose up -d`, then `docker compose ps` should show postgres "healthy" |
| `npm install` fails at `prisma generate` | No internet / proxy blocks binaries.prisma.sh | Retry on a normal connection; Prisma downloads its engine once |
| Site shows the page but "Join" says enrollment is closed | No **OPEN** batch with a future closing date | *Admin → Batches* → create/open one (or `npm run db:seed` locally) |
| "Payments abhi setup ho rahe hain" | Razorpay keys missing | Set `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` |
| Paid but student sees "verify ho raha hai" for long | Webhook not configured or failing; capture delayed | Check Razorpay → Webhooks → delivery logs; check `/api/cron/reconcile` is scheduled; *Admin → Payments → Reconcile* |
| Webhook returns 400 | Wrong `RAZORPAY_WEBHOOK_SECRET` (it is not the key secret) | Copy the secret from the webhook settings exactly |
| Webhook returns 503 | Webhook secret not set in this environment | Add it and redeploy |
| Order in `NEEDS_REVIEW` | Late payment with no seat / amount mismatch / duplicate | See RAZORPAY.md → Operations |
| Emails not arriving | Resend not configured or domain not verified | *Admin → Students* shows EMAIL status + error; fix settings, click **Resend** |
| WhatsApp `DEAD` with "template" error | Template name/language/variable count mismatch | Template must have exactly 5 body variables; check `WHATSAPP_TEMPLATE_*` |
| Admin login: "Account temporarily locked" | 5 wrong passwords | Wait 15 minutes or reset with `npm run admin:create` |
| Admin redirects to Security | MFA required for OWNER/ADMIN | Set up the authenticator app |
| Lost authenticator phone | — | `npm run admin:create -- --email … --role OWNER --reset-mfa` (resets password + MFA, signs out all sessions); re-enrol on next login |
| Content change not visible | CDN cache | Changes revalidate immediately; hard-refresh. Redis TTL ≤ 10 min for settings if revalidation failed |
| `/api/health` 503 | Database unreachable | Check DB provider status, connection string, pool limits |
| Many "slow api" logs | DB in a far region / pool exhausted | Put DB in Mumbai/Singapore; use pooled URL; keep `DATABASE_POOL_MAX` small |
| Visual tests fail in CI after a font/browser update | Rendering differences | CI re-captures the original baseline each run; locally run `npm run test:visual:baseline` |
| `Unique constraint failed … razorpayOrderId` in logs | Gateway returned an id we already store (only seen with mock servers) | The order is safely failed and the seat released; nothing to do in production |
