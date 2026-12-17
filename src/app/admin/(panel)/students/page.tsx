import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import { listStudents, parseListQuery } from '@/features/admin/queries';
import { Badge, dt, Filters, inr, Pager } from '@/components/admin/ui';
import { ActionButton } from '@/components/admin/ActionButton';
import { maskPhone } from '@/utils/phone';

export const metadata = { title: 'Students' };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const admin = await requireAdminPage('students:view');
  const sp = await searchParams;
  const q = parseListQuery({ ...sp, format: 'json' });
  const r = await listStudents(q);
  const csv = hasPermission(admin.role, 'data:export')
    ? `/api/admin/students?${new URLSearchParams({ ...sp, format: 'csv' })}`
    : undefined;
  return (
    <>
      <h1>Students</h1>
      {hasPermission(admin.role, 'enrollments:manual') && (
        <p>
          <Link className="btn btn-main btn-sm" href="/admin/students/new">
            ＋ Manual enrollment
          </Link>
        </p>
      )}
      <Filters
        action="/admin/students"
        csvHref={csv}
        fields={[
          { name: 'q', label: 'Name / phone / email / ID', value: q.q },
          { name: 'plan', label: 'Plan', options: ['BASIC', 'PRO'], value: q.plan },
          {
            name: 'status',
            label: 'Status',
            options: ['CONFIRMED', 'REFUNDED', 'CANCELLED'],
            value: q.status,
          },
        ]}
      />
      <div className="panel">
        <table className="t">
          <thead>
            <tr>
              <th>Enrollment</th>
              <th>Student</th>
              <th>Plan</th>
              <th>Paid</th>
              <th>Status</th>
              <th>Course access</th>
              <th>Notifications</th>
              <th>Enrolled</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((e) => (
              <tr key={e.id}>
                <td>
                  <Link href={`/admin/students/${e.studentId}`}>{e.enrollmentCode}</Link>
                </td>
                <td className="wrap">
                  {e.student.name}
                  <br />
                  <span className="muted">
                    {maskPhone(e.student.phone)} · {e.student.email}
                  </span>
                </td>
                <td>{e.plan}</td>
                <td>{inr(e.amountPaise)}</td>
                <td>
                  <Badge v={e.status} />
                </td>
                <td>
                  <Badge v={e.provisioningStatus} />
                </td>
                <td>
                  {e.notifications.map((n) => (
                    <div key={n.id} title={n.lastError ?? ''}>
                      {n.channel}: <Badge v={n.status} />
                    </div>
                  ))}
                </td>
                <td>{dt(e.createdAt)}</td>
                <td>
                  <div className="row-actions">
                    {hasPermission(admin.role, 'notifications:resend') && (
                      <ActionButton
                        url={`/api/admin/enrollments/${e.id}/resend`}
                        label="Resend"
                        confirmText="Resend the WhatsApp confirmation?"
                      />
                    )}
                    {e.provisioningStatus !== 'PROVISIONED' &&
                      hasPermission(admin.role, 'enrollments:provision') && (
                        <ActionButton
                          url={`/api/admin/enrollments/${e.id}/provisioned`}
                          label="Mark access given"
                          confirmText="Confirm you have added this student in the Artwala app."
                        />
                      )}
                    {e.invoice && (
                      <a
                        className="btn btn-line btn-sm"
                        href={`/api/invoices/download?number=${encodeURIComponent(e.invoice.number)}`}
                      >
                        Receipt
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!r.rows.length && <p className="muted">No students found.</p>}
      </div>
      <Pager base="/admin/students" page={r.page} pageSize={r.pageSize} total={r.total} params={sp} />
    </>
  );
}
