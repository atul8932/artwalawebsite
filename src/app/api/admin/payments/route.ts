import { ok, Errors } from '@/lib/http';
import { adminRoute, csvResponse } from '@/lib/auth/admin-route';
import { listPayments, parseListQuery, toCsv } from '@/features/admin/queries';
import { hasPermission } from '@/lib/auth/permissions';

export const GET = adminRoute('payments:view', async (req, { admin }) => {
  const q = parseListQuery(req.nextUrl.searchParams);
  if (q.format === 'csv' && !hasPermission(admin.role, 'data:export')) throw Errors.forbidden();
  const r = await listPayments(q);
  if (q.format === 'csv') {
    return csvResponse(
      'payments.csv',
      toCsv(
        [
          'Created',
          'Razorpay order',
          'Razorpay payment',
          'Name',
          'Plan',
          'Amount (INR)',
          'Order status',
          'Payment status',
          'Method',
          'Refunded (INR)',
          'Enrollment',
          'Invoice',
        ],
        r.rows.map((o) => {
          const p = o.payments[0];
          const refunded = o.payments
            .flatMap((x) => x.refunds)
            .filter((x) => x.status === 'PROCESSED')
            .reduce((s, x) => s + x.amountPaise, 0);
          return [
            o.createdAt.toISOString(),
            o.razorpayOrderId,
            p?.razorpayPaymentId,
            o.checkoutSession.lead.name,
            o.plan,
            o.amountPaise / 100,
            o.status,
            p?.status,
            p?.method,
            refunded / 100,
            o.enrollment?.enrollmentCode,
            o.enrollment?.invoice?.number,
          ];
        }),
      ),
    );
  }
  return ok(r);
});
