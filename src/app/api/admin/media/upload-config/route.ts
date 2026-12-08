import { ok } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { uploadConfig } from '@/lib/media/storage';

/** Tells the admin browser how to upload (local multipart, or signed direct-to-Cloudinary). */
export const GET = adminRoute('content:manage', async (req) =>
  ok(uploadConfig(req.nextUrl.searchParams.get('kind') === 'video' ? 'video' : 'image')),
);
