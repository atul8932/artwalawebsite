import { ok, Errors } from '@/lib/http';
import { adminRoute, csvResponse } from '@/lib/auth/admin-route';
import { listLeads, parseListQuery, toCsv } from '@/features/admin/queries';
import { hasPermission } from '@/lib/auth/permissions';
import { db } from '@/lib/database/prisma';

export const GET = adminRoute('leads:view', async (req, { admin }) => {
  const q = parseListQuery(req.nextUrl.searchParams);
  if (q.format === 'csv' && !hasPermission(admin.role, 'data:export')) throw Errors.forbidden();
  const r = await listLeads(q);
  if (q.format === 'csv') {
    await db().auditLog.create({
      data: {
        actorType: 'ADMIN',
        actorId: admin.adminId,
        action: 'EXPORT_LEADS',
        entityType: 'Lead',
        metadata: { count: r.rows.length, consentFilter: q.consent ?? null },
      },
    });
    return csvResponse(
      'leads.csv',
      toCsv(
        [
          'Name',
          'Phone',
          'Email',
          'Plan',
          'Status',
          'Marketing consent',
          'Source',
          'UTM source',
          'UTM medium',
          'UTM campaign',
          'UTM content',
          'UTM term',
          'Created',
          'Last activity',
        ],
        r.rows.map((l) => [
          l.name,
          l.phone,
          l.email,
          l.plan,
          l.status,
          l.marketingConsent ? 'yes' : 'no',
          l.source,
          l.utmSource,
          l.utmMedium,
          l.utmCampaign,
          l.utmContent,
          l.utmTerm,
          l.createdAt.toISOString(),
          l.lastActivityAt.toISOString(),
        ]),
      ),
    );
  }
  return ok(r);
});
