import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { cloudinaryRegisterSchema, registerCloudinary } from '@/features/media/service';

export const POST = adminRoute(
  'content:manage',
  async (req, { admin }) =>
    ok(await registerCloudinary(await parseJson(req, cloudinaryRegisterSchema), admin), { status: 201 }),
  { mutating: true },
);
