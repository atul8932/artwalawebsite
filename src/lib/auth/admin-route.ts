import 'server-only';
import type { NextRequest } from 'next/server';
import { route } from '@/lib/http';
import { RATE_LIMITS } from '@/lib/security/rate-limit';
import { requireAdmin, type AdminContext } from './session';
import type { Permission } from './permissions';

type AdminHandler<P> = (
  req: NextRequest,
  ctx: { admin: AdminContext; params: P; requestId: string; ip: string },
) => Promise<Response>;

/** Server-side guard for every admin API: session + MFA + role permission (+ same-origin for writes). */
export function adminRoute<P = Record<string, never>>(
  perm: Permission,
  handler: AdminHandler<P>,
  opts: { mutating?: boolean } = {},
) {
  return route<P>(
    async (req, c) => {
      const admin = await requireAdmin(perm);
      return handler(req, { ...c, admin });
    },
    { sameOrigin: opts.mutating ?? false, rateLimit: RATE_LIMITS.adminApi },
  );
}

export function csvResponse(filename: string, csv: string) {
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
