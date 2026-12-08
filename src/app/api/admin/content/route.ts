import { revalidatePath } from 'next/cache';
import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { loadSiteContentFresh, updateSiteContent } from '@/features/content/service';
import { siteContentPatchSchema } from '@/features/content/schema';

export const GET = adminRoute('content:manage', async () => ok(await loadSiteContentFresh()));

export const PATCH = adminRoute(
  'content:manage',
  async (req, { admin }) => {
    const patch = await parseJson(req, siteContentPatchSchema, 64_000);
    const next = await updateSiteContent(patch, admin.adminId);
    revalidatePath('/', 'layout'); // landing + policy pages pick up the change without a redeploy
    return ok(next);
  },
  { mutating: true },
);
