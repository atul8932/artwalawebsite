import { afterEach, describe, expect, it } from 'vitest';
import { __resetEnvCache } from '@/config/env';
import { clientIp } from '@/lib/http';

const reqWith = (h: Record<string, string>) => new Request('https://x.test/', { headers: h });

describe('clientIp', () => {
  afterEach(() => {
    delete process.env.BEHIND_CLOUDFLARE;
    __resetEnvCache();
  });

  it('uses the first X-Forwarded-For entry by default and ignores CF-Connecting-IP (spoofable)', () => {
    __resetEnvCache();
    expect(clientIp(reqWith({ 'x-forwarded-for': '1.1.1.1, 9.9.9.9', 'cf-connecting-ip': '6.6.6.6' }))).toBe(
      '1.1.1.1',
    );
  });

  it('uses CF-Connecting-IP only when BEHIND_CLOUDFLARE=true', () => {
    process.env.BEHIND_CLOUDFLARE = 'true';
    __resetEnvCache();
    expect(clientIp(reqWith({ 'x-forwarded-for': '172.70.0.1', 'cf-connecting-ip': '203.0.113.7' }))).toBe(
      '203.0.113.7',
    );
    expect(clientIp(reqWith({ 'x-forwarded-for': '172.70.0.1' }))).toBe('172.70.0.1');
  });
});
