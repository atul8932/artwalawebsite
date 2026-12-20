# Admin guide

URL: `/admin`. Every page and API checks the session, role and MFA on the server.

## Roles

| Role | Can do |
|---|---|
| VIEWER | Dashboard numbers and batch list only (no personal data) |
| SUPPORT | + students, leads, payments; resend confirmations; mark course access given |
| ADMIN | + CSV exports, batch management, content editing, payment reconciliation |
| OWNER | + refunds, "Enroll anyway" for payments in review |

Create users with `npm run admin:create -- --email … --name … --role SUPPORT` (also resets a password).
OWNER/ADMIN must enable MFA (authenticator app) in production — *Security* page.
Security features: scrypt password hashing, 5 wrong passwords → 15-minute lock, rate limits, 12-hour
sessions with 2-hour idle timeout, `HttpOnly` `SameSite=Strict` `__Host-` cookie, audit log of logins,
exports, refunds, content and batch changes.

## Daily routine (5 minutes)

1. **Dashboard** — check the red cards: *Payments needing review*, *Failed notifications*,
   *Failed webhooks*, *Course access pending*.
2. **Course access pending** → *Students*: add each new student in the Artwala app, then click
   **Mark access given**. (Automatic if the app's provisioning API is configured — see below.)
3. **Payments needing review** → *Payments*, filter `NEEDS_REVIEW`; decide: **Enroll anyway** or **Refund**.
4. **Failed notifications** → *Students* → **Resend**; check the email/WhatsApp settings if many fail.

## Batches

*Admin → Batches → Create a new batch* is pre-filled with the usual rule (enrollment closes Sunday
11:59 PM IST, batch starts Monday). Set seats, Pro seats, prices (launch/regular/optional founding with
a seat limit), access days and the seat-hold time. Set **Status = OPEN** to put it on the website — the
site shows the earliest OPEN batch whose enrollment hasn't closed. Capacities can't be reduced below
paid enrollments. Price changes never affect orders already created.

## Content

*Admin → Content*: business & contact details, tax settings, public numbers (keep them true!), social
links, app links, FAQ and policy texts. Changes appear on the site within about a minute, no redeploy.

## Photos & videos

*Admin → Photos & videos* lists **every** image and video on the public page, in the same order as the
page, and each section says **where it appears** on the website and the **best size**:

| # | Section | What you can change |
|---|---------|--------------------|
| 1 | Hero | Intro video + its cover image |
| 2 | Before → After | Pairs of photos (Class 1 drawing → final portrait), name, age, city — up to 6 shown |
| 3 | Free demo class | Demo video + cover image |
| 4 | Video testimonials | Vertical videos + optional cover, name, caption — up to 12 shown |
| 5 | Masterpieces gallery | Artwork photos, name, batch — up to 40 shown |
| 7 | Proof of credibility | Nose-reel and sketching-class videos + covers |
| 8 | Mentors | Photo, photo description, name, degrees, bio |

For every slot: **⬆ Upload** (from the computer, with a progress bar), **📁 Library se chuno** (reuse a
file uploaded earlier), **🔗 Link paste karo** (YouTube or any `https://` link) or **✕ Hatao** (back to
the original placeholder box). Press **Save this section** for the single slots.

Lists (2, 4, 5, 8) have **+ Add more**, **↑ / ↓** to change the order (top = shown first), **Edit**,
**Delete**, a **Published** switch, and — for student work — the **permission** checkbox, which is
required before publishing. Masterpieces also has **📚 Ek saath kai photos upload karo**: select many
photos at once, check the names (pre-filled from file names), set the batch, and every photo becomes
its own gallery card.

*Photos & videos → library* shows all uploaded files with size, dimensions, **Used in** (exact places on
the site), alt-text editing, copy link and delete. A file that is still used on the site cannot be
deleted — remove it from that section first.

## Course delivery (the Artwala app)

The existing app's API isn't documented, so by default access is **manual** (above). If the app team
provides an endpoint, set `COURSE_PROVISIONING_URL` and `COURSE_PROVISIONING_SECRET`; each confirmed
enrollment is then POSTed as JSON with header `X-Artwala-Signature: sha256=<HMAC of body>` and
`Idempotency-Key: <enrollment ID>`. Adjust `buildPayload` in `src/features/course-delivery/provider.ts`
to the app's real contract. Nothing on the site claims access was given unless this succeeds or staff
mark it.

## Exports

CSV exports (ADMIN+) are logged in the audit log and guard against spreadsheet formula injection.
Treat exported files as confidential personal data; delete them when done.

## Authenticator-app step (MFA) on/off

*Admin → Settings → Login security* (OWNER only) turns the authenticator code step at login ON or OFF. OFF skips
the code (email + password are still required); enrolled authenticators are kept, so turning it back ON needs no
new setup. Every change is written to the audit log.

If you are locked out and cannot reach the panel, run from a computer that has `DATABASE_URL` in `.env`:

```bash
npm run admin:mfa -- off     # then log in with email + password, fix things, and turn it back on in Settings
npm run admin:mfa -- on
```

If the code is rejected because the authenticator was set up under a different `AUTH_SECRET`, reset that
user's authenticator with `npm run admin:create -- --email … --reset-mfa` and enrol again under Security.
