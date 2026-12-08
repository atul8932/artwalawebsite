import 'server-only';
import { after } from 'next/server';
import { db } from '@/lib/database/prisma';
import { logger } from '@/lib/logger';
import { enrollmentEmail, enrollmentWhatsAppParams } from './templates';
import { PermanentProviderError, ProviderNotConfigured, sendEmail, sendWhatsAppTemplate } from './providers';
import type { EnrollmentEmailPayload } from './enqueue';

type JobRow = {
  id: string;
  channel: 'EMAIL' | 'WHATSAPP';
  recipient: string;
  template: string;
  payload: unknown;
  attempts: number;
  maxAttempts: number;
  dedupeKey: string;
};

/** Exponential backoff with jitter: 1m, 2m, 4m, 8m ... capped at 6h. */
export function backoffMs(attempt: number): number {
  const base = Math.min(6 * 3600_000, 60_000 * 2 ** Math.max(0, attempt - 1));
  return Math.round(base * (0.8 + Math.random() * 0.4));
}

/** Atomically claims due jobs (FOR UPDATE SKIP LOCKED) so parallel workers never send the same job twice. */
async function claim(ids: string[] | null, limit: number): Promise<JobRow[]> {
  const idFilter = ids?.length ? ids : null;
  return db().$queryRaw<JobRow[]>`
    UPDATE "NotificationJob" SET "status" = 'PROCESSING', "lockedUntil" = now() + interval '2 minutes',
      "attempts" = "attempts" + 1, "updatedAt" = now()
    WHERE id IN (
      SELECT id FROM "NotificationJob"
      WHERE (("status" IN ('PENDING','FAILED') AND "nextAttemptAt" <= now())
          OR ("status" = 'PROCESSING' AND "lockedUntil" < now()))
        AND (${idFilter}::uuid[] IS NULL OR id = ANY(${idFilter}::uuid[]))
      ORDER BY "nextAttemptAt" ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED)
    RETURNING id, "channel", "recipient", "template", "payload", "attempts", "maxAttempts", "dedupeKey"`;
}

async function send(job: JobRow) {
  if (job.template !== 'enrollment_confirmation')
    throw new PermanentProviderError(`Unknown template ${job.template}`);
  const p = job.payload as EnrollmentEmailPayload;
  if (job.channel === 'EMAIL') {
    const m = enrollmentEmail(p);
    return sendEmail({ to: job.recipient, ...m, idempotencyKey: job.dedupeKey });
  }
  return sendWhatsAppTemplate({ toTenDigit: job.recipient, params: enrollmentWhatsAppParams(p) });
}

export async function processNotificationJobs(opts: { ids?: string[]; limit?: number } = {}) {
  const jobs = await claim(opts.ids ?? null, opts.limit ?? 25);
  const summary = { claimed: jobs.length, sent: 0, failed: 0, dead: 0 };
  for (const job of jobs) {
    try {
      const r = await send(job);
      await db().notificationJob.update({
        where: { id: job.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          providerMessageId: r.providerMessageId,
          lastError: null,
          lockedUntil: null,
        },
      });
      summary.sent++;
    } catch (err) {
      const message = err instanceof Error ? err.message.slice(0, 500) : 'unknown error';
      const permanent = err instanceof PermanentProviderError;
      const notConfigured = err instanceof ProviderNotConfigured;
      const dead = permanent || job.attempts >= job.maxAttempts;
      await db().notificationJob.update({
        where: { id: job.id },
        data: {
          status: dead ? 'DEAD' : 'FAILED',
          lastError: message,
          lockedUntil: null,
          nextAttemptAt: new Date(Date.now() + (notConfigured ? 3600_000 : backoffMs(job.attempts))),
        },
      });
      if (dead) summary.dead++;
      else summary.failed++;
      logger[dead ? 'error' : 'warn']('notification failed', {
        jobId: job.id,
        channel: job.channel,
        attempt: job.attempts,
        error: message,
      });
    }
  }
  return summary;
}

/**
 * Try to send right after the response is returned (Vercel keeps the function alive via `after`).
 * If this doesn't run (cold path, crash), the cron worker picks the jobs up — nothing is lost.
 */
export function scheduleNotificationProcessing(ids: string[]) {
  try {
    after(async () => {
      try {
        await processNotificationJobs({ ids });
      } catch (err) {
        logger.error('post-response notification processing failed', { error: err });
      }
    });
  } catch {
    // Not inside a request scope (tests / scripts): leave for the cron worker.
  }
}
