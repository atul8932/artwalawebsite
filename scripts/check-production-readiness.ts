/**
 * Lists everything that must be resolved before calling the site production-ready:
 *   npx tsx scripts/check-production-readiness.ts
 * Exits with code 1 if any blocking item is found.
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { siteContentSchema } from '../src/features/content/schema';

const blocking: string[] = [];
const warnings: string[] = [];
const env = process.env;

const need = (k: string, why: string) => {
  if (!env[k]) blocking.push(`${k} is not set — ${why}`);
};
need('DATABASE_URL', 'database');
need('AUTH_SECRET', 'admin sessions/encryption (32+ chars)');
need('RAZORPAY_KEY_ID', 'payments');
need('RAZORPAY_KEY_SECRET', 'payments');
need('RAZORPAY_WEBHOOK_SECRET', 'webhook verification');
need('CRON_SECRET', 'reconciliation + notification jobs');
need('NEXT_PUBLIC_APP_URL', 'canonical URLs, emails');
if (env.RAZORPAY_KEY_ID && !env.RAZORPAY_KEY_ID.startsWith('rzp_live_'))
  warnings.push('Razorpay is in TEST mode (rzp_test_…). Use live keys in production.');
if (!env.UPSTASH_REDIS_REST_URL && !env.REDIS_URL)
  warnings.push('No Redis: rate limits/caching are per-instance only.');
if (!env.RESEND_API_KEY || !env.EMAIL_FROM)
  warnings.push('Email (Resend) not configured: confirmation emails will not be sent.');
if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_TEMPLATE_ENROLLMENT)
  warnings.push('WhatsApp not configured: WhatsApp confirmations will not be sent.');
if (!env.SENTRY_DSN) warnings.push('Sentry not configured: no error monitoring.');
if (!env.COURSE_PROVISIONING_URL)
  warnings.push(
    'Course-app provisioning API not configured: staff must add students to the app manually (admin → Students → "Mark access given").',
  );
if (env.NEXT_PUBLIC_APP_URL?.startsWith('http://'))
  blocking.push('NEXT_PUBLIC_APP_URL must be https:// in production');

async function main() {
  if (!env.DATABASE_URL) return;
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  try {
    const row = await prisma.siteSetting.findUnique({ where: { key: 'site-content' } });
    const c = siteContentSchema.parse(row?.value ?? {});
    if (!c.business.legalName) blocking.push('Business legal name missing (admin → Content → Business)');
    if (!c.business.registeredAddress)
      blocking.push('Registered address missing (needed for policies, invoices, Razorpay KYC)');
    if (!c.business.phone && !c.business.whatsappSupport) blocking.push('Support phone missing');
    if (!c.business.grievanceOfficerName || !c.business.grievanceOfficerEmail)
      blocking.push('Grievance officer name/email missing (DPDP Act / consumer rules)');
    if (!c.policies.legallyReviewed)
      blocking.push(
        'Policies are still TEMPLATE text — get them legally reviewed, then tick "legallyReviewed"',
      );
    if (c.tax.gstRegistered && (!c.business.gstin || c.tax.gstRatePercent == null || !c.tax.sacCode))
      blocking.push('GST registered but GSTIN/rate/SAC incomplete');
    if (c.stats.googleRating == null)
      warnings.push('Google rating not set — the rating line is hidden in production.');
    if (!c.media.heroVideoUrl) warnings.push('Hero video not set — placeholder box is shown.');
    if (!c.media.demoVideoUrl) warnings.push('Free demo video not set — placeholder box is shown.');
    if (!c.apps.androidUrl && !c.apps.iosUrl && !c.apps.webUrl)
      warnings.push('No app download link configured.');
    if (!c.stats.lastVerifiedOn)
      warnings.push('Public social numbers have no "lastVerifiedOn" date — re-check them.');
    const [openBatch, testimonials, artworks, admins, ownersNoMfa] = await Promise.all([
      prisma.batch.findFirst({ where: { status: 'OPEN', enrollmentClosesAt: { gt: new Date() } } }),
      prisma.testimonial.count({ where: { isPublished: true } }),
      prisma.studentArtwork.count({ where: { isPublished: true, consentConfirmed: true } }),
      prisma.adminUser.count({ where: { isActive: true } }),
      prisma.adminUser.count({
        where: { isActive: true, role: { in: ['OWNER', 'ADMIN'] }, mfaEnabled: false },
      }),
    ]);
    if (!openBatch) blocking.push('No OPEN batch with a future closing date (admin → Batches)');
    if (!testimonials) warnings.push('No published testimonials — placeholder boxes are shown.');
    if (!artworks)
      warnings.push('No published student artworks — placeholder boxes ("[Student naam]") are shown.');
    if (!admins) blocking.push('No admin user — run npm run admin:create');
    if (ownersNoMfa) blocking.push(`${ownersNoMfa} OWNER/ADMIN account(s) without MFA`);
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((e) => blocking.push('Could not check database: ' + e.message))
  .finally(() => {
    console.log('\nBLOCKING (' + blocking.length + ')');
    blocking.forEach((b) => console.log('  ✗ ' + b));
    console.log('\nWARNINGS (' + warnings.length + ')');
    warnings.forEach((w) => console.log('  ! ' + w));
    process.exit(blocking.length ? 1 : 0);
  });
