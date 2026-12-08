import { route } from '@/lib/http';
import { publicJson } from '@/lib/public-cache';
import { getSiteContent } from '@/features/content/service';

export const GET = route(async () => {
  const c = await getSiteContent();
  // policies' long text and tax internals are not needed by clients
  const { policies: _p, tax: _t, ...publicContent } = c;
  return publicJson(publicContent, 120);
});
