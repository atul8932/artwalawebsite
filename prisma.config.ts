import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Migrations use the direct (non-pooled) connection; the app uses the pooled DATABASE_URL.
// `prisma generate` works without a database; `prisma migrate` needs DIRECT_DATABASE_URL or DATABASE_URL in .env.
const url = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!url && process.argv.some((a) => a === 'migrate' || a === 'db' || a === 'studio')) {
  console.error('\n✗ DATABASE_URL is not set. Create the .env file first:  cp .env.example .env\n');
  process.exit(1);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  ...(url ? { datasource: { url } } : {}),
});
