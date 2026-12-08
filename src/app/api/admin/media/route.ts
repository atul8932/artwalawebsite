import { z } from 'zod';
import { ok, Errors } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { listMedia, recordAsset } from '@/features/media/service';
import { maxBytes, saveLocal, storageProvider, UploadRejected } from '@/lib/media/storage';

const listQuery = z.object({
  kind: z.enum(['IMAGE', 'VIDEO']).optional(),
  page: z.coerce.number().int().min(1).max(1000).optional(),
});

export const GET = adminRoute('content:manage', async (req) => {
  const q = listQuery.parse(Object.fromEntries([...req.nextUrl.searchParams].filter(([, v]) => v)));
  return ok(await listMedia(q));
});

/** Local-storage upload (multipart/form-data: file, kind=image|video, alt?). Cloudinary uses /register. */
export const POST = adminRoute(
  'content:manage',
  async (req, { admin }) => {
    if (storageProvider() !== 'local')
      throw Errors.validation('Use the Cloudinary upload flow (GET /api/admin/media/upload-config).');
    const declared = Number(req.headers.get('content-length') ?? 0);
    if (declared > maxBytes('VIDEO') + 1024 * 1024) throw Errors.validation('File bahut badi hai.');
    const form = await req.formData();
    const file = form.get('file');
    const kind = form.get('kind') === 'video' ? 'VIDEO' : 'IMAGE';
    if (!(file instanceof File) || file.size === 0) throw Errors.validation('Koi file select nahi hui.');
    if (file.size > maxBytes(kind))
      throw Errors.validation(`File bahut badi hai (max ${Math.round(maxBytes(kind) / 1024 / 1024)} MB).`);
    try {
      const stored = await saveLocal(new Uint8Array(await file.arrayBuffer()), kind);
      const alt = typeof form.get('alt') === 'string' ? (form.get('alt') as string) : null;
      return ok(await recordAsset(stored, file.name, admin, alt), { status: 201 });
    } catch (e) {
      if (e instanceof UploadRejected) throw Errors.validation(e.message);
      throw e;
    }
  },
  { mutating: true },
);
