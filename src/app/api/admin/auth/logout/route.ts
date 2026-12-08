import { ok, route } from '@/lib/http';
import { destroyAdminSession } from '@/lib/auth/session';

export const POST = route(
  async () => {
    await destroyAdminSession();
    return ok({ loggedOut: true });
  },
  { sameOrigin: true },
);
