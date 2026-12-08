import 'server-only';
import { Secret, TOTP } from 'otpauth';

export function newTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

export function totpFor(secretBase32: string, label: string) {
  return new TOTP({
    issuer: 'Artwala Academy Admin',
    label,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  });
}

export function verifyTotp(secretBase32: string, code: string, label = 'admin'): boolean {
  if (!/^\d{6}$/.test(code)) return false;
  return totpFor(secretBase32, label).validate({ token: code, window: 1 }) !== null;
}
