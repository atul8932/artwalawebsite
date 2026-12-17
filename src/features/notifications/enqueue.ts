import 'server-only';
import type { Tx } from '@/lib/database/prisma';
import type { SiteContent } from '@/features/content/schema';
import type { PlanCode } from '@/types/domain';
import { formatINR } from '@/utils/money';
import { formatShortDateIST } from '@/utils/time';
import { signToken } from '@/lib/security/signed-token';
import { env } from '@/config/env';

export interface EnrollmentNotificationData {
  enrollmentId: string;
  enrollmentCode: string;
  name: string;
  email: string;
  phone: string;
  plan: PlanCode;
  amountPaise: number;
  batchStartsAt: Date;
  batchLabel: string;
  invoiceNumber: string;
  content: SiteContent;
}

export interface EnrollmentEmailPayload {
  name: string;
  enrollmentCode: string;
  planName: string;
  amountText: string;
  batchLabel: string;
  startDateText: string;
  invoiceUrl: string;
  appLinks: { android: string | null; ios: string | null; web: string | null };
  loginInstructions: string;
  supportEmail: string;
  supportPhone: string | null;
}

export const INVOICE_LINK_TTL = 180 * 24 * 3600;

export function invoiceDownloadUrl(invoiceNumber: string) {
  return `${env().NEXT_PUBLIC_APP_URL}/api/invoices/download?t=${encodeURIComponent(signToken('invoice', invoiceNumber, INVOICE_LINK_TTL))}`;
}

/** Creates the persistent jobs inside the enrollment transaction (dedupe key = one per channel per enrollment). */
export async function enqueueEnrollmentNotifications(
  tx: Tx,
  d: EnrollmentNotificationData,
): Promise<string[]> {
  const payload: EnrollmentEmailPayload = {
    name: d.name,
    enrollmentCode: d.enrollmentCode,
    planName: d.plan === 'PRO' ? 'Pro' : 'Basic',
    amountText: formatINR(d.amountPaise),
    batchLabel: d.batchLabel,
    startDateText: formatShortDateIST(d.batchStartsAt),
    invoiceUrl: invoiceDownloadUrl(d.invoiceNumber),
    appLinks: { android: d.content.apps.androidUrl, ios: d.content.apps.iosUrl, web: d.content.apps.webUrl },
    loginInstructions: d.content.apps.loginInstructions,
    supportEmail: d.content.business.supportEmail,
    supportPhone: d.content.business.whatsappSupport ?? d.content.business.phone,
  };
  // Email sending is intentionally disabled: students get the WhatsApp message and can download the
  // receipt from the success page. (No EMAIL job is created.)
  const jobs = [{ channel: 'WHATSAPP' as const, recipient: d.phone, template: 'enrollment_confirmation' }];
  const ids: string[] = [];
  for (const j of jobs) {
    const job = await tx.notificationJob.upsert({
      where: { dedupeKey: `enrollment:${d.enrollmentId}:${j.channel}:${j.template}` },
      create: {
        dedupeKey: `enrollment:${d.enrollmentId}:${j.channel}:${j.template}`,
        channel: j.channel,
        recipient: j.recipient,
        template: j.template,
        payload: payload as object,
        enrollmentId: d.enrollmentId,
      },
      update: {},
    });
    ids.push(job.id);
  }
  return ids;
}
