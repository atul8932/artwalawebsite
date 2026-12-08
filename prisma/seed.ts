/**
 * Development / first-deploy seed. Creates the course, its two plans, and ONE batch using the
 * prototype's rule (enrollment closes Sunday 23:59 IST, starts Monday) and prices.
 *
 * It deliberately creates NO students, enrollments, payments, testimonials or reviews: nothing
 * fabricated is ever shown on the site. Safe to run repeatedly (idempotent upserts).
 *   npm run db:seed
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { friendlyDbError, requireDatabaseUrl } from '../scripts/lib/require-db';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: requireDatabaseUrl() }) });
const IST = 330 * 60_000;

function nextSundayCloseUtc(now = new Date()) {
  const ist = new Date(now.getTime() + IST);
  const d = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), 23, 59, 0));
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  if (d.getTime() <= ist.getTime()) d.setUTCDate(d.getUTCDate() + 7);
  return new Date(d.getTime() - IST);
}

async function main() {
  const course = await prisma.course.upsert({
    where: { slug: 'zero-se-realistic-portrait' },
    create: {
      slug: 'zero-se-realistic-portrait',
      title: 'Zero se Realistic Portrait',
      totalClasses: 45,
      accessDays: 90,
    },
    update: {},
  });
  for (const [code, name, sortOrder] of [
    ['BASIC', 'Basic', 1],
    ['PRO', 'Pro', 2],
  ] as const) {
    await prisma.coursePlan.upsert({
      where: { courseId_code: { courseId: course.id, code } },
      create: { courseId: course.id, code, name, sortOrder },
      update: {},
    });
  }

  const existingOpen = await prisma.batch.findFirst({
    where: { courseId: course.id, status: 'OPEN', enrollmentClosesAt: { gt: new Date() } },
  });
  if (existingOpen) {
    console.log('An open batch already exists — leaving batches untouched:', existingOpen.id);
  } else {
    const close = nextSundayCloseUtc();
    const last = await prisma.batch.findFirst({
      where: { courseId: course.id },
      orderBy: { number: 'desc' },
    });
    const batch = await prisma.batch.create({
      data: {
        courseId: course.id,
        number: (last?.number ?? 0) + 1,
        showNumber: false, // public label stays "Next Batch" like the prototype
        status: 'OPEN',
        enrollmentOpensAt: new Date(),
        enrollmentClosesAt: close,
        startsAt: new Date(close.getTime() + 60_000),
        totalCapacity: 200,
        proCapacity: 25,
        accessDays: 90,
      },
    });
    await prisma.pricingRule.createMany({
      data: [
        {
          batchId: batch.id,
          plan: 'BASIC',
          tier: 'LAUNCH',
          amountPaise: 149_900,
          compareAtPaise: 199_900,
          endsAt: close,
          priority: 1,
        },
        { batchId: batch.id, plan: 'BASIC', tier: 'REGULAR', amountPaise: 199_900, priority: 2 },
        { batchId: batch.id, plan: 'PRO', tier: 'REGULAR', amountPaise: 399_900, priority: 2 },
        // Founding ₹999 is NOT created: add it in /admin/batches only if it genuinely applies.
      ],
    });
    console.log('Created open batch', batch.number, 'closing', close.toISOString());
  }

  for (const m of [
    {
      slug: 'harsh',
      name: 'Harsh Vardhan Tengauria',
      degrees: 'B.F.A. · M.F.A. · CO-FOUNDER',
      bio: 'Visual artist. Portrait aur realistic drawing expert.',
      sortOrder: 1,
    },
    {
      slug: 'megha',
      name: 'Megha Sharma',
      degrees: 'B.F.A. · M.F.A. · CO-FOUNDER',
      bio: 'Visual artist aur graphic designer. Painting aur fundamentals expert.',
      sortOrder: 2,
    },
  ]) {
    await prisma.mentor.upsert({ where: { slug: m.slug }, create: m, update: {} });
  }
  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error('\n✗ Seed failed: ' + friendlyDbError(e) + '\n');
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
