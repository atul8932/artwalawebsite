import { z } from 'zod';
import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { mfaSwitchedOff, setMfaEnforced } from '@/lib/auth/mfa-policy';

const schema = z.object({ mfaEnforced: z.boolean() });

export const GET = adminRoute('security:manage', async () => ok({ mfaEnforced: !(await mfaSwitchedOff()) }));

/** OWNER only. Turning the authenticator step off or on is written to the audit log. */
export const POST = adminRoute(
  'security:manage',
  async (req, { admin }) => {
    const { mfaEnforced } = await parseJson(req, schema);
    await setMfaEnforced(mfaEnforced, admin.adminId);
    return ok({ mfaEnforced });
  },
  { mutating: true },
);
