import { db } from '@/lib/database/prisma';
import { verifyToken } from '@/lib/security/signed-token';
import { renderInvoicePdf } from '@/features/invoices/pdf';
import { getAdminContext } from '@/lib/auth/session';
import { hasPermission } from '@/lib/auth/permissions';
import type { InvoiceSnapshot } from '@/features/invoices/snapshot';

export const dynamic = 'force-dynamic';

/** Signed link (from the confirmation email / success screen) or an authorised admin session. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  let number: string | null = null;
  const t = u.searchParams.get('t');
  if (t && t.length < 400) number = verifyToken('invoice', t);
  if (!number) {
    const n = u.searchParams.get('number');
    const admin = n ? await getAdminContext() : null;
    if (admin && !admin.needsMfa && hasPermission(admin.role, 'payments:view')) number = n;
  }
  if (!number)
    return new Response('Link expired ya invalid hai.', {
      status: 403,
      headers: { 'Cache-Control': 'no-store' },
    });
  const inv = await db().invoice.findUnique({ where: { number } });
  if (!inv) return new Response('Not found', { status: 404 });
  const pdf = await renderInvoicePdf(inv.snapshot as unknown as InvoiceSnapshot);
  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${inv.number.replace(/[^\w-]/g, '_')}.pdf"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
