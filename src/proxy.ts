import { NextResponse, type NextRequest } from 'next/server';

/**
 * Edge gate in front of the app:
 *  - attaches a request correlation id;
 *  - MAINTENANCE_MODE=true: public pages show /maintenance (HTTP 503) and new checkouts are refused;
 *    admin, payment verification, webhooks, cron and receipts keep working so in-flight payments finish;
 *  - bounces /admin pages without a session cookie to the login page (UX only — every admin page
 *    and API still validates the session, role and MFA on the server).
 */
export function proxy(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const headers = new Headers(req.headers);
  headers.set('x-request-id', requestId);

  const { pathname } = req.nextUrl;

  if (process.env.MAINTENANCE_MODE === 'true') {
    const blockedApi = ['/api/leads', '/api/checkout', '/api/payments/create-order'];
    if (blockedApi.some((p) => pathname.startsWith(p)))
      return Response.json(
        {
          ok: false,
          error: { code: 'MAINTENANCE', message: 'Site maintenance chal raha hai. Thodi der baad try karo.' },
        },
        { status: 503, headers: { 'Retry-After': '600', 'Cache-Control': 'no-store' } },
      );
    const isPublicPage =
      !pathname.startsWith('/api') && !pathname.startsWith('/admin') && pathname !== '/maintenance';
    if (isPublicPage) {
      const url = req.nextUrl.clone();
      url.pathname = '/maintenance';
      url.search = '';
      const res = NextResponse.rewrite(url, { status: 503, request: { headers } });
      res.headers.set('Retry-After', '600');
      res.headers.set('Cache-Control', 'no-store');
      return res;
    }
  }
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const hasCookie = req.cookies.has('__Host-aw_admin') || req.cookies.has('aw_admin');
    if (!hasCookie) {
      const url = req.nextUrl.clone();
      url.pathname = '/admin/login';
      url.search = '';
      return NextResponse.redirect(url);
    }
  }
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('x-request-id', requestId);
  return res;
}

export const config = {
  // Pages too (for maintenance mode); skip Next internals and any file with an extension (images, manifest…).
  matcher: ['/((?!_next/static|_next/image|.*\\..*).*)'],
};
