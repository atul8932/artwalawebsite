import 'server-only';
import { db } from '@/lib/database/prisma';
import { env, integrations } from '@/config/env';
import { hmacSha256Hex } from '@/lib/security/crypto';
import { logger } from '@/lib/logger';

/**
 * Integration layer between confirmed enrollments and the existing Artwala Academy app.
 *
 * The app's API is not documented here, so two modes exist:
 *  - "http": if COURSE_PROVISIONING_URL + COURSE_PROVISIONING_SECRET are set, each confirmed enrollment
 *    is POSTed as JSON with an `X-Artwala-Signature: sha256=<hmac(body)>` header. The receiving app must
 *    verify the signature and respond 2xx (idempotent on enrollmentCode). Adapt `buildPayload` to the
 *    app's real contract once its documentation is available.
 *  - "manual" (default): enrollments stay PENDING and appear in /admin/students → "Access pending", where
 *    staff add the student in the app and click "Mark access given".
 * Nothing in the UI claims access is provisioned unless one of these actually happened.
 */
export function provisioningMode(): 'http' | 'manual' {
  return integrations.provisioning() ? 'http' : 'manual';
}

function buildPayload(e: {
  enrollmentCode: string;
  plan: string;
  accessEndsAt: Date | null;
  student: { name: string; phone: string; email: string };
  batch: { id: string; number: number | null; startsAt: Date };
}) {
  return {
    event: 'enrollment.confirmed',
    enrollmentCode: e.enrollmentCode,
    plan: e.plan,
    student: { name: e.student.name, phone: '+91' + e.student.phone, email: e.student.email },
    batch: { id: e.batch.id, number: e.batch.number, startsAt: e.batch.startsAt.toISOString() },
    accessEndsAt: e.accessEndsAt?.toISOString() ?? null,
  };
}

export async function processPendingProvisioning(limit = 20) {
  if (provisioningMode() === 'manual')
    return { mode: 'manual' as const, attempted: 0, provisioned: 0, failed: 0 };
  const pending = await db().enrollment.findMany({
    where: {
      status: 'CONFIRMED',
      provisioningStatus: { in: ['PENDING', 'FAILED'] },
      createdAt: { gt: new Date(Date.now() - 14 * 86_400_000) },
    },
    include: { student: true, batch: true },
    take: limit,
    orderBy: { createdAt: 'asc' },
  });
  const summary = { mode: 'http' as const, attempted: pending.length, provisioned: 0, failed: 0 };
  for (const e of pending) {
    const body = JSON.stringify(buildPayload(e));
    try {
      const res = await fetch(env().COURSE_PROVISIONING_URL!, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Artwala-Signature': 'sha256=' + hmacSha256Hex(env().COURSE_PROVISIONING_SECRET!, body),
          'Idempotency-Key': e.enrollmentCode,
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await db().enrollment.update({
        where: { id: e.id },
        data: { provisioningStatus: 'PROVISIONED', provisionedAt: new Date(), provisioningError: null },
      });
      summary.provisioned++;
    } catch (err) {
      summary.failed++;
      await db().enrollment.update({
        where: { id: e.id },
        data: {
          provisioningStatus: 'FAILED',
          provisioningError: err instanceof Error ? err.message.slice(0, 300) : 'error',
        },
      });
      logger.warn('provisioning failed', { enrollmentId: e.id, error: err });
    }
  }
  return summary;
}
