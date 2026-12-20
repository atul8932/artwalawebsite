import 'server-only';

/**
 * The students' WhatsApp group invite (WHATSAPP_GROUP_URL). Only ever returned to someone whose payment
 * is confirmed, never placed in the public page. Anything that is not an https WhatsApp link is ignored.
 */
export function whatsappGroupLink(raw: string | undefined = process.env.WHATSAPP_GROUP_URL): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    const host = u.hostname.toLowerCase();
    const ok = u.protocol === 'https:' && (host === 'wa.me' || host.endsWith('whatsapp.com'));
    return ok ? u.toString() : null;
  } catch {
    return null;
  }
}
