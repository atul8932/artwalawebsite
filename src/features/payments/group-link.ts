import 'server-only';

/**
 * The students' WhatsApp group invites, one per plan:
 *   WHATSAPP_GROUP_URL_BASIC  (₹1,499 plan)
 *   WHATSAPP_GROUP_URL_PRO    (₹3,999 plan)
 * WHATSAPP_GROUP_URL is an optional fallback used for a plan that has no link of its own.
 * Only ever returned to someone whose payment is confirmed, never placed in the public page.
 * Anything that is not an https WhatsApp link is ignored.
 */
export function safeWhatsappLink(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    // Tolerate quotes / stray spaces pasted along with the link into an env-var field.
    const u = new URL(
      raw
        .trim()
        .replace(/^["']+|["']+$/g, '')
        .trim(),
    );
    const host = u.hostname.toLowerCase();
    const ok = u.protocol === 'https:' && (host === 'wa.me' || host.endsWith('whatsapp.com'));
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}

export function whatsappGroupLink(
  plan: 'BASIC' | 'PRO',
  vars: Record<string, string | undefined> = process.env,
): string | null {
  const own = vars[plan === 'PRO' ? 'WHATSAPP_GROUP_URL_PRO' : 'WHATSAPP_GROUP_URL_BASIC'];
  return safeWhatsappLink(own) ?? safeWhatsappLink(vars.WHATSAPP_GROUP_URL);
}
