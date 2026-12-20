/** Indian mobile numbers: 10 digits starting 6-9 (same rule as the prototype). */
export const INDIAN_MOBILE_RE = /^[6-9]\d{9}$/;

/** Accepts "98765 43210", "+91 98765-43210", "09876543210" → "9876543210" or null. */
export function normalizeIndianMobile(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return INDIAN_MOBILE_RE.test(digits) ? digits : null;
}

/** WhatsApp Cloud API wants country code without "+". */
export function toWhatsAppNumber(tenDigit: string): string {
  return '91' + tenDigit;
}

export function maskPhone(tenDigit: string): string {
  return tenDigit.length === 10 ? tenDigit.slice(0, 2) + '******' + tenDigit.slice(8) : '**********';
}

export function maskEmail(email: string): string {
  const [user = '', domain = ''] = email.split('@');
  return (user.slice(0, 2) || '*') + '***@' + domain;
}

/** Digits for a dialable/WhatsApp number: Indian mobiles get +91; other numbers keep their own country code. */
export function dialDigits(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const mobile = normalizeIndianMobile(raw);
  if (mobile) return '91' + mobile;
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** `tel:` link — opens the phone dialer on mobile. */
export function telHref(raw: string | null | undefined): string | null {
  const d = dialDigits(raw);
  return d ? `tel:+${d}` : null;
}

/** `wa.me` link — opens WhatsApp (app on phone, WhatsApp Web on desktop). */
export function whatsappHref(raw: string | null | undefined, text?: string): string | null {
  const d = dialDigits(raw);
  if (!d) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
