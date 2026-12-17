import { ok, parseJson } from '@/lib/http';
import { adminRoute } from '@/lib/auth/admin-route';
import { createManualEnrollment, manualEnrollmentSchema } from '@/features/admin/manual-enrollment';

/** OWNER only; requires typing ENROLL; records an offline payment + enrolls the student; fully audited. */
export const POST = adminRoute(
  'enrollments:manual',
  async (req, { admin }) =>
    ok(await createManualEnrollment(await parseJson(req, manualEnrollmentSchema), admin), { status: 201 }),
  { mutating: true },
);
