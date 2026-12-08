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
