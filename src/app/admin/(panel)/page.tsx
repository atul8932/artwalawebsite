import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { dashboardStats } from '@/features/admin/queries';
import { inr } from '@/components/admin/ui';
import { razorpayMode } from '@/lib/razorpay/client';
import { integrations } from '@/config/env';
import { provisioningMode } from '@/features/course-delivery/provider';

export const metadata = { title: 'Dashboard' };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireAdminPage('dashboard:view');
  const sp = await searchParams;
  const s = await dashboardStats();
  const maxDaily = Math.max(1, ...s.daily.map((d) => d.enrollments));
  const card = (k: string, v: string | number, warn = false) => (
    <div className={'card' + (warn ? ' warn' : '')}>
      <span className="k">{k}</span>
      <span className="v">{v}</span>
    </div>
  );
  return (
    <>
      <h1>Dashboard</h1>
      {sp.denied && <p className="notice">You don&apos;t have permission for that page.</p>}
      <p className="muted">
        Razorpay: <b>{razorpayMode()}</b> mode · Email: {integrations.email() ? 'on' : 'off'} · WhatsApp:{' '}
        {integrations.whatsapp() ? 'on' : 'off'} · Course access: {provisioningMode()}
      </p>
      <div className="cards">
        {card('Net revenue', inr(s.netRevenuePaise))}
        {card('Gross revenue', inr(s.grossRevenuePaise))}
        {card('Refunds', `${s.refundCount} · ${inr(s.refundedPaise)}`)}
        {card('Successful payments', s.payments.successful)}
        {card('Failed payments', s.payments.failed)}
        {card('Pending payments', s.payments.pending)}
        {card('Enrollments', s.enrollments.total)}
        {card('Basic / Pro', `${s.enrollments.basic} / ${s.enrollments.pro}`)}
        {card('Leads', s.leads.total)}
        {card('Conversion', (s.leads.conversionRate * 100).toFixed(1) + '%')}
      </div>
      <div className="cards">
        {card('Payments needing review', s.alerts.reviewCount, s.alerts.reviewCount > 0)}
        {card('Failed notifications', s.alerts.deadNotifications, s.alerts.deadNotifications > 0)}
        {card('Failed webhooks', s.alerts.failedWebhooks, s.alerts.failedWebhooks > 0)}
        {card('Course access pending', s.alerts.pendingProvisioning, s.alerts.pendingProvisioning > 0)}
      </div>
      <div className="panel">
        <h2>Batches</h2>
        <table className="t">
          <thead>
            <tr>
              <th>Batch</th>
              <th>Status</th>
              <th>Enrollments</th>
              <th>Revenue</th>
              <th>Seats left</th>
              <th>Pro left</th>
              <th>Held in checkout</th>
            </tr>
          </thead>
          <tbody>
            {s.batches.map((b) => (
              <tr key={b.batchId}>
                <td>
                  <Link href={`/admin/students?batchId=${b.batchId}`}>{b.label}</Link>
                </td>
                <td>{b.status}</td>
                <td>{b.enrollments}</td>
                <td>{inr(b.revenuePaise)}</td>
                <td>{b.remaining}</td>
                <td>{b.proRemaining}</td>
                <td>{b.reserved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>Enrollments — last 30 days (IST)</h2>
        <div className="bars" role="img" aria-label="Daily enrollments, last 30 days">
          {s.daily.map((d) => (
            <div
              key={d.day}
              style={{ height: `${(d.enrollments / maxDaily) * 100}%` }}
              title={`${d.day}: ${d.enrollments} · ${inr(d.revenuePaise)}`}
            />
          ))}
        </div>
        <p className="muted">
          {s.daily[0]?.day} → {s.daily.at(-1)?.day}
        </p>
        <h2 style={{ marginTop: 12 }}>Monthly</h2>
        <table className="t">
          <thead>
            <tr>
              <th>Month</th>
              <th>Enrollments</th>
              <th>Revenue</th>
            </tr>
          </thead>
          <tbody>
            {s.monthly.map((m) => (
              <tr key={m.month}>
                <td>{m.month}</td>
                <td>{m.enrollments}</td>
                <td>{inr(m.revenuePaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
