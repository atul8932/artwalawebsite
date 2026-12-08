import { ok, Errors } from '@/lib/http';
import { adminRoute, csvResponse } from '@/lib/auth/admin-route';
import { listStudents, parseListQuery, toCsv } from '@/features/admin/queries';
import { hasPermission } from '@/lib/auth/permissions';
import { db } from '@/lib/database/prisma';

export const GET = adminRoute('students:view', async (req, { admin }) => {
  const q = parseListQuery(req.nextUrl.searchParams);
  if (q.format === 'csv' && !hasPermission(admin.role, 'data:export')) throw Errors.forbidden();
  const r = await listStudents(q);
  if (q.format === 'csv') {
    await db().auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: admin.adminId,
        action: 'EXPORT_STUDENTS',
        entityType: 'Enrollment',
        metadata: { count: r.rows.length },
      },
    });
    return csvResponse(
      'students.csv',
      toCsv(
        [
          'Enrollment ID',
          'Name',
          'Phone',
          'Email',
          'Plan',
          'Amount (INR)',
          'Status',
          'Access',
          'Batch start',
          'Enrolled at',
          'Invoice',
        ],
        r.rows.map((e) => [
          e.enrollmentCode,
          e.student.name,
          e.student.phone,
          e.student.email,
          e.plan,
          e.amountPaise / 100,
          e.status,
          e.provisioningStatus,
          e.batch.startsAt.toISOString(),
          e.createdAt.toISOString(),
          e.invoice?.number,
        ]),
      ),
    );
  }
  return ok(r);
});
