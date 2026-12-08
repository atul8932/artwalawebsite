import { describe, expect, it } from 'vitest';
import { formatINR, perClassINR, rupeesToPaise } from '@/utils/money';
import { maskEmail, maskPhone, normalizeIndianMobile } from '@/utils/phone';
import {
  formatCountdown,
  formatShortDateIST,
  istDayKey,
  mondayAfterClose,
  nextSundayCloseUtc,
} from '@/utils/time';

describe('money (integer paise)', () => {
  it('formats rupees with Indian grouping', () => {
    expect(formatINR(149_900)).toBe('₹1,499');
    expect(formatINR(399_900)).toBe('₹3,999');
    expect(formatINR(1_00_00_000)).toBe('₹1,00,000');
    expect(formatINR(99_950)).toBe('₹999.50');
  });
  it('per-class price matches the original copy (₹1,499 / 45 = ₹33)', () => {
    expect(perClassINR(149_900, 45)).toBe('₹33');
  });
  it('converts rupees to paise without float drift', () => {
    expect(rupeesToPaise(1499)).toBe(149_900);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(() => rupeesToPaise(Number.NaN)).toThrow();
  });
});

describe('phone validation (same rule as the prototype: 10 digits, 6-9 start)', () => {
  it.each([
    ['9876543210', '9876543210'],
    ['+91 98765 43210', '9876543210'],
    ['09876543210', '9876543210'],
    ['919876543210', '9876543210'],
    ['98765-43210', '9876543210'],
  ])('accepts %s', (input, out) => expect(normalizeIndianMobile(input)).toBe(out));
  it.each(['5876543210', '987654321', '98765432100', 'abcdefghij', '', '+1 9876543210'])(
    'rejects %s',
    (input) => expect(normalizeIndianMobile(input)).toBeNull(),
  );
  it('masks personal data for display', () => {
    expect(maskPhone('9876543210')).toBe('98******10');
    expect(maskEmail('pooja@example.com')).toBe('po***@example.com');
  });
});

describe('IST batch dates & countdown', () => {
  it('closes on the coming Sunday 23:59 IST', () => {
    // Tue 8 Dec 2026, 11:30 IST
    const close = nextSundayCloseUtc(new Date('2026-12-08T06:00:00Z'));
    expect(close.toISOString()).toBe('2026-12-13T18:29:00.000Z'); // = Sun 13 Dec 23:59 IST
    expect(formatShortDateIST(mondayAfterClose(close))).toBe('14 Dec');
  });
  it('on Sunday before 23:59 IST it is the same day; after, next week', () => {
    expect(nextSundayCloseUtc(new Date('2026-12-13T18:00:00Z')).toISOString()).toBe(
      '2026-12-13T18:29:00.000Z',
    );
    expect(nextSundayCloseUtc(new Date('2026-12-13T18:30:00Z')).toISOString()).toBe(
      '2026-12-20T18:29:00.000Z',
    );
  });
  it('handles the UTC/IST day boundary (Sunday 22:00 UTC is already Monday in IST)', () => {
    expect(nextSundayCloseUtc(new Date('2026-12-13T22:00:00Z')).toISOString()).toBe(
      '2026-12-20T18:29:00.000Z',
    );
  });
  it('formats the countdown exactly like the prototype', () => {
    expect(formatCountdown(5 * 864e5 + 12 * 36e5 + 29 * 6e4)).toBe('5d 12h 29m 00s');
    expect(formatCountdown(3661_000)).toBe('01h 01m 01s');
    expect(formatCountdown(-5)).toBe('00h 00m 00s');
  });
  it('groups days by IST date', () => {
    expect(istDayKey(new Date('2026-12-08T19:00:00Z'))).toBe('2026-12-09');
  });
});
