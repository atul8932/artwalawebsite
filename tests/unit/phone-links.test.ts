import { describe, expect, it } from 'vitest';
import { telHref, whatsappHref } from '@/utils/phone';

describe('telHref / whatsappHref', () => {
  it('builds dialer and WhatsApp links from common Indian formats', () => {
    expect(telHref('98765 43210')).toBe('tel:+919876543210');
    expect(telHref('+91 98765-43210')).toBe('tel:+919876543210');
    expect(whatsappHref('09876543210')).toBe('https://wa.me/919876543210');
  });
  it('encodes an optional prefilled message', () => {
    expect(whatsappHref('9876543210', 'Hi there')).toBe('https://wa.me/919876543210?text=Hi%20there');
  });
  it('keeps other country codes and rejects junk or empty values', () => {
    expect(telHref('+1 415 555 0100')).toBe('tel:+14155550100');
    expect(telHref('abc')).toBeNull();
    expect(whatsappHref(null)).toBeNull();
    expect(whatsappHref('')).toBeNull();
  });
});
