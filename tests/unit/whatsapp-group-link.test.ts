import { describe, expect, it } from 'vitest';
import { whatsappGroupLink } from '@/features/payments/group-link';

describe('whatsappGroupLink', () => {
  it('accepts WhatsApp group and channel invite links', () => {
    expect(whatsappGroupLink('https://chat.whatsapp.com/AbCdEf123456')).toBe(
      'https://chat.whatsapp.com/AbCdEf123456',
    );
    expect(whatsappGroupLink('  https://whatsapp.com/channel/0029VaXyz  ')).toBe(
      'https://whatsapp.com/channel/0029VaXyz',
    );
  });
  it('returns null when unset or empty', () => {
    expect(whatsappGroupLink(undefined)).toBeNull();
    expect(whatsappGroupLink('')).toBeNull();
  });
  it('ignores anything that is not an https WhatsApp link', () => {
    expect(whatsappGroupLink('http://chat.whatsapp.com/abc')).toBeNull();
    expect(whatsappGroupLink('https://evil.example.com/chat.whatsapp.com/abc')).toBeNull();
    expect(whatsappGroupLink('https://notwhatsapp.com.evil.io/x')).toBeNull();
    expect(whatsappGroupLink('javascript:alert(1)')).toBeNull();
    expect(whatsappGroupLink('not a url')).toBeNull();
  });
});
