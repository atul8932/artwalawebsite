import 'server-only';
import { env, integrations } from '@/config/env';
import { toWhatsAppNumber } from '@/utils/phone';

export class ProviderNotConfigured extends Error {
  override name = 'ProviderNotConfigured';
}
export class PermanentProviderError extends Error {
  override name = 'PermanentProviderError';
}

/** Resend — https://resend.com/docs/api-reference/emails/send-email. Idempotency-Key prevents duplicate sends on retry. */
export async function sendEmail(p: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
}) {
  if (!integrations.email()) throw new ProviderNotConfigured('Email provider (Resend) not configured');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env().RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': p.idempotencyKey.slice(0, 256),
    },
    body: JSON.stringify({
      from: env().EMAIL_FROM,
      to: [p.to],
      subject: p.subject,
      html: p.html,
      text: p.text,
      ...(env().EMAIL_REPLY_TO ? { reply_to: env().EMAIL_REPLY_TO } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok) {
    const msg = `Resend ${res.status}: ${json.message ?? 'error'}`;
    if (res.status === 422 || res.status === 403) throw new PermanentProviderError(msg);
    throw new Error(msg);
  }
  return { providerMessageId: json.id ?? null };
}

/** WhatsApp Cloud API template message — https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-message-templates */
export async function sendWhatsAppTemplate(p: { toTenDigit: string; params: string[] }) {
  if (!integrations.whatsapp()) throw new ProviderNotConfigured('WhatsApp Business API not configured');
  const e = env();
  const res = await fetch(
    `https://graph.facebook.com/${e.WHATSAPP_GRAPH_VERSION}/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${e.WHATSAPP_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toWhatsAppNumber(p.toTenDigit),
        type: 'template',
        template: {
          name: e.WHATSAPP_TEMPLATE_ENROLLMENT,
          language: { code: e.WHATSAPP_TEMPLATE_LANGUAGE },
          components: [
            {
              type: 'body',
              parameters: p.params.map((text) => ({ type: 'text', text: text.slice(0, 200) })),
            },
          ],
        },
      }),
      signal: AbortSignal.timeout(10_000),
    },
  );
  const json = (await res.json().catch(() => ({}))) as {
    messages?: { id: string }[];
    error?: { message?: string; code?: number };
  };
  if (!res.ok) {
    const msg = `WhatsApp ${res.status}: ${json.error?.message ?? 'error'}`;
    if (res.status === 400) throw new PermanentProviderError(msg); // bad template/number — retrying won't help
    throw new Error(msg);
  }
  return { providerMessageId: json.messages?.[0]?.id ?? null };
}
