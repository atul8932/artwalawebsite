import 'server-only';
import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { authSecret } from '@/config/env';

/** Short-lived HMAC-signed tokens (payload.expiry.sig) for handing an id to the browser without IDOR risk. */
function key(purpose: string) {
  return Buffer.from(hkdfSync('sha256', authSecret(), 'artwala-signed-token', purpose, 32));
}

export function signToken(purpose: string, subject: string, ttlSeconds: number): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const body = `${Buffer.from(subject).toString('base64url')}.${exp}`;
  const sig = createHmac('sha256', key(purpose)).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken(purpose: string, token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [subj, exp, sig] = parts as [string, string, string];
  const expected = createHmac('sha256', key(purpose)).update(`${subj}.${exp}`).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return null;
  return Buffer.from(subj, 'base64url').toString('utf8');
}
