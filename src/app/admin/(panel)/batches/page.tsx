import { requireAdminPage } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { db } from '@/lib/database/prisma';
import { availabilityFor, loadSeatUsage } from '@/features/batches/service';
import { Badge, dt, inr } from '@/components/admin/ui';
import { BatchForm, type BatchFormInitial } from '@/components/admin/BatchForm';
import { nextSundayCloseUtc, mondayAfterClose } from '@/utils/time';

export const metadata = { title: 'Batches' };

export default async function BatchesPage() {
  const admin = await requireAdminPage('batches:view');
  const canManage = hasPermission(admin.role, 'batches:manage');
  const batches = await db().batch.findMany({
    orderBy: { startsAt: 'desc' },
    take: 30,
    include: { pricingRules: true },
  });
  const now = new Date();
  const rows = await Promise.all(
    batches.map(async (b) => ({ b, usage: await loadSeatUsage(db(), b.id, now) })),
  );
  const last = batches[0];
  const close = nextSundayCloseUtc(now);
  const suggestion: BatchFormInitial = {
    number: (last?.number ?? 0) + 1,
    name: null,
    showNumber: false,
    status: 'DRAFT',
    enrollmentOpensAt: now.toISOString(),
    enrollmentClosesAt: close.toISOString(),
    startsAt: mondayAfterClose(close).toISOString(),
    endsAt: null,
    totalCapacity: last?.totalCapacity ?? 200,
    proCapacity: last?.proCapacity ?? 25,
    proCountsTowardTotal: true,
    priorBasicSold: 0,
    priorProSold: 0,
    basicActive: true,
    proActive: true,
    accessDays: last?.accessDays ?? 90,
    reservationMinutes: 20,
    pricing: {
      basicLaunch: 1499,
      basicRegular: 1999,
      basicFounding: null,
      foundingSeats: null,
      launchEndsAt: null,
      pro: 3999,
    },
  };
  const toInitial = (b: (typeof batches)[number]): BatchFormInitial => {
    const r = (plan: string, tier: string) => b.pricingRules.find((x) => x.plan === plan && x.tier === tier);
    const launch = r('BASIC', 'LAUNCH');
    const founding = r('BASIC', 'FOUNDING');
    return {
      number: b.number,
      name: b.name,
      showNumber: b.showNumber,
      status: b.status,
      enrollmentOpensAt: b.enrollmentOpensAt.toISOString(),
      enrollmentClosesAt: b.enrollmentClosesAt.toISOString(),
      startsAt: b.startsAt.toISOString(),
      endsAt: b.endsAt?.toISOString() ?? null,
      totalCapacity: b.totalCapacity,
      proCapacity: b.proCapacity,
      proCountsTowardTotal: b.proCountsTowardTotal,
      priorBasicSold: b.priorBasicSold,
      priorProSold: b.priorProSold,
      basicActive: b.basicActive,
      proActive: b.proActive,
      accessDays: b.accessDays,
      reservationMinutes: b.reservationMinutes,
      pricing: {
        basicLaunch: (launch?.amountPaise ?? 149_900) / 100,
        basicRegular: (r('BASIC', 'REGULAR')?.amountPaise ?? 199_900) / 100,
        basicFounding: founding ? founding.amountPaise / 100 : null,
        foundingSeats: founding?.seatLimit ?? null,
        launchEndsAt:
          launch?.endsAt && launch.endsAt.getTime() !== b.enrollmentClosesAt.getTime()
            ? launch.endsAt.toISOString()
            : null,
        pro: (r('PRO', 'REGULAR')?.amountPaise ?? 399_900) / 100,
      },
    };
  };
  return (
    <>
      <h1>Batches</h1>
      <p className="muted">
        The public site shows the earliest <b>OPEN</b> batch whose enrollment hasn&apos;t closed. Seats left =
        capacity − paid enrollments − live checkout holds. All times are IST.
      </p>
      {rows.map(({ b, usage }) => {
        const a = availabilityFor(b, usage);
        return (
          <details className="panel" key={b.id}>
            <summary style={{ fontSize: 15 }}>
              <span>
                Batch {b.number ?? '—'} {b.name ? `· ${b.name}` : ''} · <Badge v={b.status} /> · starts{' '}
                {dt(b.startsAt)} · closes {dt(b.enrollmentClosesAt)} · paid {usage.confirmed.BASIC}+
                {usage.confirmed.PRO} Pro · left {a.totalRemaining} (Pro {a.proRemaining}) · holds{' '}
                {usage.reserved.BASIC + usage.reserved.PRO}
              </span>
            </summary>
            <p className="muted">
              Prices:{' '}
              {b.pricingRules
                .map(
                  (p) =>
                    `${p.plan} ${p.tier} ${inr(p.amountPaise)}${p.seatLimit ? ` (first ${p.seatLimit})` : ''}`,
                )
                .join(' · ')}
            </p>
            {canManage && <BatchForm id={b.id} initial={toInitial(b)} />}
          </details>
        );
      })}
      {canManage && (
        <div className="panel">
          <h2>Create a new batch</h2>
          <p className="muted">
            Pre-filled with the usual rule: enrollment closes Sunday 11:59 PM IST, batch starts Monday.
          </p>
          <BatchForm initial={suggestion} />
        </div>
      )}
    </>
  );
}
