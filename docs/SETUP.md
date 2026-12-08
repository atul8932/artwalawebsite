# Local setup (step by step)

This guide assumes no prior full-stack experience.

## 1. Install the tools (once)

1. **Node.js 22 LTS** — https://nodejs.org → "LTS". Check: `node -v` shows `v22.x`.
2. **Docker Desktop** — https://www.docker.com/products/docker-desktop (runs PostgreSQL and Redis for you).
   *Alternative without Docker:* install PostgreSQL 16 and Redis 7 yourself, or use free cloud databases
   (Neon for Postgres, Upstash for Redis) and paste their URLs into `.env`.
3. **Git** and a code editor (VS Code).

## 2. Install the project

```bash
cd "artwala-academy"
npm install            # downloads libraries and generates the database client
cp .env.example .env   # your private settings file — never share or commit it
```

Open `.env` and set `AUTH_SECRET` to a long random value: run `openssl rand -base64 48`
(or use any password generator with 48+ characters).

## 3. Start the database and Redis

```bash
npm run db:up           # starts (waits until the database is ready) postgres (port 55432), redis (56379), and an Upstash-compatible API (58079)
```

In `.env` the defaults already point to these:

```
DATABASE_URL=postgresql://artwala:artwala@127.0.0.1:55432/artwala_dev
DIRECT_DATABASE_URL=postgresql://artwala:artwala@127.0.0.1:55432/artwala_dev
REDIS_URL=redis://127.0.0.1:56379
```

## 4. Create tables and starter data

```bash
npx prisma migrate deploy   # creates all tables
npm run db:seed             # course, Basic/Pro plans, one OPEN batch (closes next Sunday 23:59 IST), mentors
```

The seed never creates fake students, payments or reviews.

## 5. Create your admin login

```bash
npm run admin:create -- --email you@example.com --name "Megha Sharma" --role OWNER
```

You'll be asked for a password (12+ characters).

## 6. Run it

```bash
npm run dev
```

* Website: http://localhost:3000
* Admin: http://localhost:3000/admin  → log in → **Security** to set up the authenticator app.

## 7. Turn on test payments

Create a free Razorpay account and copy the **Test Mode** keys into `.env` — see [RAZORPAY.md](RAZORPAY.md).
Webhooks can't reach your laptop directly; for local testing either rely on the browser verification
(works without webhooks) or expose your machine with a tunnel (e.g. `ngrok http 3000`) and use that URL
in the Razorpay test webhook.

## 8. Run the tests

```bash
npm test                          # unit + integration (uses the artwala_test database created by docker compose)
npx playwright install chromium   # once
npm run build && npm run test:e2e # browser tests (Razorpay is mocked)
```

## Changing the database structure

1. Edit `prisma/schema.prisma`.
2. `npm run db:migrate -- --name what_changed` (creates a migration file in `prisma/migrations`).
3. Commit the migration file. Deployments apply it with `prisma migrate deploy`.

## Useful tools

* `npx prisma studio` — browse/edit the local database in your browser (don't use on production).
* `docker compose down` — stop the containers (data is kept); `docker compose down -v` deletes it.
