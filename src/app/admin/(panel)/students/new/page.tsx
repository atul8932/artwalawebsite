import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { db } from '@/lib/database/prisma';
import { batchLabel, rulesOf, type BatchWithRules } from '@/features/batches/service';
import { ManualEnrollmentForm } from '@/components/admin/ManualEnrollmentForm';

export const metadata = { title: 'Manual enrollment' };

export default async function ManualEnrollmentPage() {
  await requireAdminPage('enrollments:manual');
  const batches = await db().batch.findMany({
    where: { status: { in: ['OPEN', 'CLOSED', 'DRAFT'] } },
    orderBy: { startsAt: 'desc' },
    take: 20,
    include: { pricingRules: true },
  });
  const options = batches.map((b) => {
    const regular = (plan: 'BASIC' | 'PRO') =>
      rulesOf(b as BatchWithRules)
        .filter((r) => r.plan === plan && r.isActive)
        .sort((a, c) => a.priority - c.priority)[0]?.amountPaise;
    const basic = regular('BASIC');
    const pro = regular('PRO');
    return {
      id: b.id,
      label: `${batchLabel(b)} (${b.status})`,
      basicRupees: basic != null ? basic / 100 : null,
      proRupees: pro != null ? pro / 100 : null,
    };
  });
  return (
    <>
      <h1>Manual enrollment</h1>
      <p className="muted">
        Use this when a student paid you directly (cash, UPI or bank transfer) or gets a free seat. It creates
        the student, a receipt and (optionally) the WhatsApp confirmation, and uses one seat from the batch.
        Manual payments can&apos;t be refunded through Razorpay.{' '}
        <Link href="/admin/students">← Back to students</Link>
      </p>
      <div className="panel">
        <ManualEnrollmentForm batches={options} />
      </div>
    </>
  );
}
