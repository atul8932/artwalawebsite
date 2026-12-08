import { z } from 'zod';
import { ok, parseJson, Errors } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { signUpload } from '@/lib/media/cloudinary';

const schema = z.object({ kind: z.enum(['image', 'video']) });
export const POST = adminRoute(
  'content:manage',
  async (req) => {
    const { kind } = await parseJson(req, schema);
    const signed = signUpload(kind);
    if (!signed)
      throw Errors.unavailable('Cloudinary is not configured. Paste a hosted https:// URL instead.');
    return ok(signed);
  },
  { mutating: true },
);
