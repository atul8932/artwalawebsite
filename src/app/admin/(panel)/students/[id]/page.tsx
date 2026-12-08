import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/lib/auth/session';
import { studentDetail } from '@/features/admin/queries';
import { Badge, dt, inr } from '@/components/admin/ui';

export const metadata = { title: 'Student' };

export default async function StudentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage('students:view');
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const s = await studentDetail(id);
  if (!s) notFound();
  return (
    <>
      <h1>{s.name}</h1>
      <p>
        +91 {s.phone} · {s.email}
      </p>
      <div className="panel">
        <h2>Enrollments & payments</h2>
        <table className="t">
          <thead>
            <tr>
              <th>ID</th>
              <th>Plan</th>
              <th>Batch start</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Payment</th>
              <th>Refunds</th>
              <th>Invoice</th>
            </tr>
          </thead>
          <tbody>
            {s.enrollments.map((e) => (
              <tr key={e.id}>
                <td>{e.enrollmentCode}</td>
                <td>{e.plan}</td>
                <td>{dt(e.batch.startsAt)}</td>
                <td>{inr(e.amountPaise)}</td>
                <td>
                  <Badge v={e.status} />
                </td>
                <td>
                  {e.payment.razorpayPaymentId} <Badge v={e.payment.status} />
                </td>
                <td>{e.payment.refunds.map((r) => `${inr(r.amountPaise)} ${r.status}`).join(', ') || '—'}</td>
                <td>{e.invoice?.number ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>Consent history</h2>
        <table className="t">
          <tbody>
            {s.consents.map((c) => (
              <tr key={c.id}>
                <td>{dt(c.createdAt)}</td>
                <td>{c.type}</td>
                <td>{c.granted ? 'granted' : 'declined'}</td>
                <td className="wrap muted">{c.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
