import { requireAdminPage } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { listPayments, parseListQuery } from '@/features/admin/queries';
import { Badge, dt, Filters, inr, Pager } from '@/components/admin/ui';
import { ActionButton } from '@/components/admin/ActionButton';
import { RefundButton } from '@/components/admin/RefundButton';

export const metadata = { title: 'Payments' };

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const admin = await requireAdminPage('payments:view');
  const sp = await searchParams;
  const q = parseListQuery({ ...sp, format: 'json' });
  const r = await listPayments(q);
  const csv = hasPermission(admin.role, 'data:export')
    ? `/api/admin/payments?${new URLSearchParams({ ...sp, format: 'csv' })}`
    : undefined;
  return (
    <>
      <h1>Payments</h1>
      <Filters
        action="/admin/payments"
        csvHref={csv}
        fields={[
          { name: 'q', label: 'order_ / pay_ / name / phone', value: q.q },
          {
            name: 'status',
            label: 'Order status',
            options: ['CREATED', 'ATTEMPTED', 'PAID', 'NEEDS_REVIEW', 'FAILED', 'EXPIRED'],
            value: q.status,
          },
          { name: 'plan', label: 'Plan', options: ['BASIC', 'PRO'], value: q.plan },
        ]}
      />
      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>Created</th>
              <th>Customer</th>
              <th>Plan</th>
              <th>Amount</th>
              <th>Order</th>
              <th>Payments</th>
              <th>Enrollment</th>
              <th>Reconciled</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((o) => {
              const captured = o.payments.find(
                (p) => p.status === 'CAPTURED' || p.status === 'PARTIALLY_REFUNDED',
              );
              const refunded = o.payments
                .flatMap((p) => p.refunds)
                .filter((x) => x.status !== 'FAILED')
                .reduce((s, x) => s + x.amountPaise, 0);
              return (
                <tr key={o.id}>
                  <td>{dt(o.createdAt)}</td>
                  <td className="wrap">{o.checkoutSession.lead.name}</td>
                  <td>{o.plan}</td>
                  <td>{inr(o.amountPaise)}</td>
                  <td>
                    <span className="muted">{o.razorpayOrderId}</span>
                    <br />
                    <Badge v={o.status} /> {o.reviewReason && <span className="muted">{o.reviewReason}</span>}
                  </td>
                  <td>
                    {o.payments.map((p) => (
                      <div key={p.id}>
                        <span className="muted">{p.razorpayPaymentId}</span> <Badge v={p.status} />{' '}
                        {p.method ?? ''} {p.verifiedAt ? '· verified' : ''}
                        {p.refunds.map((x) => (
                          <div key={x.id} className="muted">
                            ↩ {inr(x.amountPaise)} {x.status}
                          </div>
                        ))}
                      </div>
                    ))}
                  </td>
                  <td>{o.enrollment ? o.enrollment.enrollmentCode : '—'}</td>
                  <td>{dt(o.lastReconciledAt)}</td>
                  <td>
                    <div className="row-actions">
                      {o.status !== 'PAID' && hasPermission(admin.role, 'payments:reconcile') && (
                        <ActionButton url={`/api/admin/payments/${o.id}/reconcile`} label="Reconcile" />
                      )}
                      {o.status === 'NEEDS_REVIEW' &&
                        hasPermission(admin.role, 'payments:resolve-review') && (
                          <ActionButton
                            url={`/api/admin/payments/${o.id}/resolve`}
                            label="Enroll anyway"
                            typed="ENROLL"
                            body={{ confirm: 'ENROLL' }}
                            confirmText="Confirm the seat for this paid student (adds them even if capacity was reached)."
                          />
                        )}
                      {captured &&
                        hasPermission(admin.role, 'refunds:create') &&
                        !captured.razorpayPaymentId.startsWith('manual_') &&
                        captured.amountPaise - refunded > 0 && (
                          <RefundButton paymentId={captured.id} maxPaise={captured.amountPaise - refunded} />
                        )}
                      {o.enrollment?.invoice && (
                        <a
                          className="btn btn-line btn-sm"
                          href={`/api/invoices/download?number=${encodeURIComponent(o.enrollment.invoice.number)}`}
                        >
                          Invoice
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!r.rows.length && <p className="muted">No payments found.</p>}
      </div>
      <Pager base="/admin/payments" page={r.page} pageSize={r.pageSize} total={r.total} params={sp} />
    </>
  );
}
