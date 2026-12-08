import { requireAdminPage } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { listLeads, parseListQuery } from '@/features/admin/queries';
import { Badge, dt, Filters, Pager } from '@/components/admin/ui';
import { maskPhone } from '@/utils/phone';

export const metadata = { title: 'Leads' };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const admin = await requireAdminPage('leads:view');
  const sp = await searchParams;
  const q = parseListQuery({ ...sp, format: 'json' });
  const r = await listLeads(q);
  const csv = hasPermission(admin.role, 'data:export')
    ? `/api/admin/leads?${new URLSearchParams({ ...sp, format: 'csv' })}`
    : undefined;
  return (
    <>
      <h1>Leads</h1>
      <p className="muted">
        {Object.entries(r.byStatus)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' · ')}
      </p>
      <p className="notice">
        Marketing follow-up only for leads with marketing consent = yes. Use the “Consent” filter before
        exporting a campaign list.
      </p>
      <Filters
        action="/admin/leads"
        csvHref={csv}
        fields={[
          { name: 'q', label: 'Name / phone / email / campaign', value: q.q },
          {
            name: 'status',
            label: 'Status',
            options: ['NEW', 'CHECKOUT_STARTED', 'PAYMENT_PENDING', 'CONVERTED', 'ABANDONED'],
            value: q.status,
          },
          { name: 'plan', label: 'Plan', options: ['BASIC', 'PRO'], value: q.plan },
          { name: 'consent', label: 'Consent', options: ['yes', 'no'], value: q.consent },
        ]}
      />
      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>Lead</th>
              <th>Plan</th>
              <th>Status</th>
              <th>Marketing consent</th>
              <th>Source / UTM</th>
              <th>Created</th>
              <th>Last activity</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((l) => (
              <tr key={l.id}>
                <td className="wrap">
                  {l.name}
                  <br />
                  <span className="muted">
                    {maskPhone(l.phone)} · {l.email}
                  </span>
                </td>
                <td>{l.plan}</td>
                <td>
                  <Badge v={l.status} />
                </td>
                <td>{l.marketingConsent ? 'yes' : 'no'}</td>
                <td className="wrap muted">
                  {[l.source, l.utmSource, l.utmMedium, l.utmCampaign, l.utmContent, l.utmTerm]
                    .filter(Boolean)
                    .join(' / ') || '—'}
                </td>
                <td>{dt(l.createdAt)}</td>
                <td>{dt(l.lastActivityAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!r.rows.length && <p className="muted">No leads found.</p>}
      </div>
      <Pager base="/admin/leads" page={r.page} pageSize={r.pageSize} total={r.total} params={sp} />
    </>
  );
}
