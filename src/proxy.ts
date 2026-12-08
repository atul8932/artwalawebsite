import { NextResponse, type NextRequest } from 'next/server';

/**
 * Edge gate in front of the app:
 *  - attaches a request correlation id;
 *  - bounces /admin pages without a session cookie to the login page (UX only — every admin page
 *    and API still validates the session, role and MFA on the server).
 */
export function proxy(req: NextRequest) {
  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const headers = new Headers(req.headers);
  headers.set('x-request-id', requestId);

  const { pathname } = req.nextUrl;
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
  matcher: ['/admin/:path*', '/api/:path*'],
};
