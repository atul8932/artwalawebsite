/** Shared by CLI scripts: fail with a clear message instead of a cryptic driver error. */
export function requireDatabaseUrl(): string {
  const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
  if (!url) {
    console.error(
      '\n✗ DATABASE_URL is not set.\n' +
        '  1. Create your settings file:   cp .env.example .env\n' +
        '  2. Start the database:          docker compose up -d\n' +
        '  3. Run this command again.\n',
    );
    process.exit(1);
  }
  return url;
}

export function friendlyDbError(e: unknown): string {
  const m = e instanceof Error ? e.message : String(e);
  if (/ECONNREFUSED|Can't reach database server/.test(m))
    return 'Cannot reach the database. Is it running?  →  docker compose up -d   (and check the port in .env)';
  if (/password authentication failed|P1000|Authentication failed|credentials .* are not valid/i.test(m))
    return 'The database at the address in .env rejected the login. Usually a DIFFERENT PostgreSQL is using that port, or the Docker database is not running. Check:  docker compose ps';
  if (/does not exist/.test(m) && /database/.test(m))
    return 'The database in DATABASE_URL does not exist yet. With Docker it is created automatically on first start.';
  if (/relation .* does not exist|P2021/.test(m))
    return 'Tables are missing. Run:  npx prisma migrate deploy';
  return m;
}
