import { describe, expect, it } from 'vitest';
import { safeWhatsappLink, whatsappGroupLink } from '@/features/payments/group-link';

const BASIC = 'https://chat.whatsapp.com/HKh3wBayRjHCzy1ovdNBnE?s=cl&p=i&iam=2';
const PRO = 'https://chat.whatsapp.com/If0umSEmSHB5uv2VG4dXj9?s=cl&p=i&iam=2';

describe('safeWhatsappLink', () => {
  it('accepts a link pasted with quotes or spaces', () => {
    expect(safeWhatsappLink(` "${BASIC}" `)).toBe(BASIC);
    expect(safeWhatsappLink(`'${BASIC}'`)).toBe(BASIC);
  });

  it('accepts WhatsApp group and channel invite links', () => {
    expect(safeWhatsappLink(BASIC)).toBe(BASIC);
    expect(safeWhatsappLink('  https://whatsapp.com/channel/0029VaXyz  ')).toBe(
      'https://whatsapp.com/channel/0029VaXyz',
    );
  });
  it('returns null when unset or empty', () => {
    expect(safeWhatsappLink(undefined)).toBeNull();
    expect(safeWhatsappLink('')).toBeNull();
  });
  it('ignores anything that is not an https WhatsApp link', () => {
    expect(safeWhatsappLink('http://chat.whatsapp.com/abc')).toBeNull();
    expect(safeWhatsappLink('https://evil.example.com/chat.whatsapp.com/abc')).toBeNull();
    expect(safeWhatsappLink('https://notwhatsapp.com.evil.io/x')).toBeNull();
    expect(safeWhatsappLink('javascript:alert(1)')).toBeNull();
    expect(safeWhatsappLink('not a url')).toBeNull();
  });
});

describe('whatsappGroupLink (per plan)', () => {
  const vars = { WHATSAPP_GROUP_URL_BASIC: BASIC, WHATSAPP_GROUP_URL_PRO: PRO };
  it('gives each plan its own group', () => {
    expect(whatsappGroupLink('BASIC', vars)).toBe(BASIC);
    expect(whatsappGroupLink('PRO', vars)).toBe(PRO);
  });
  it('falls back to the shared link only when the plan has none', () => {
    const fb = 'https://chat.whatsapp.com/Shared123';
    expect(whatsappGroupLink('PRO', { WHATSAPP_GROUP_URL: fb })).toBe(fb);
    expect(whatsappGroupLink('PRO', { WHATSAPP_GROUP_URL: fb, WHATSAPP_GROUP_URL_PRO: PRO })).toBe(PRO);
  });
  it('shows nothing when nothing valid is set, and never mixes plans up', () => {
    expect(whatsappGroupLink('BASIC', {})).toBeNull();
    expect(whatsappGroupLink('BASIC', { WHATSAPP_GROUP_URL_PRO: PRO })).toBeNull();
    expect(whatsappGroupLink('PRO', { WHATSAPP_GROUP_URL_PRO: 'http://evil.example.com' })).toBeNull();
  });
});
