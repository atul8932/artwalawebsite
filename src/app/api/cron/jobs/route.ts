import { isAuthorizedCron } from '@/lib/security/cron';
import { processNotificationJobs } from '@/features/notifications/process';
import { processPendingProvisioning } from '@/features/course-delivery/provider';
import { db } from '@/lib/database/prisma';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Every few minutes: send/retry notifications and provision course access. */
export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) return new Response('unauthorized', { status: 401 });
  const notifications = await processNotificationJobs({ limit: 40 });
  const provisioning = await processPendingProvisioning();
  const backlog = await db().notificationJob.count({
    where: { status: { in: ['PENDING', 'FAILED'] }, createdAt: { lt: new Date(Date.now() - 30 * 60_000) } },
  });
  if (backlog > 20) logger.error('ALERT notification backlog', { backlog });
  logger.info('jobs run', { notifications, provisioning, backlog });
  return Response.json(
    { ok: true, notifications, provisioning, backlog },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
