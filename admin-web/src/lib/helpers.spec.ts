import { describe, expect, it } from 'vitest';
import { formatBytes, formatDateOnly } from './format';
import { isValidIndianPhone, maskPhoneDisplay } from './mask';
import { getWaitingBadgeInfo, isDateExpiredInIndia } from './shop-helpers';

describe('format, mask, and shop helper utilities', () => {
  it('formats byte sizes and dates cleanly', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
    expect(formatDateOnly('2029-12-31')).toBe('31 Dec 2029');
    expect(formatDateOnly(null)).toBe('—');
  });

  it('validates and masks Indian phone numbers', () => {
    expect(isValidIndianPhone('9876543210')).toBe(true);
    expect(isValidIndianPhone('+919876543210')).toBe(true);
    expect(isValidIndianPhone('1234567890')).toBe(false);
    expect(maskPhoneDisplay('+919876543210')).toBe('+91XXXXXX3210');
    expect(maskPhoneDisplay('+91XXXXXX3210')).toBe('+91XXXXXX3210');
  });

  it('checks expiry dates in Asia/Kolkata', () => {
    expect(isDateExpiredInIndia('2026-12-16', '2026-12-17')).toBe(true);
    expect(isDateExpiredInIndia('2026-12-17', '2026-12-17')).toBe(false);
    expect(isDateExpiredInIndia('2026-12-18', '2026-12-17')).toBe(false);
    expect(isDateExpiredInIndia(null, '2026-12-17')).toBe(false);
  });

  it('computes waiting badge color (gray <24h, orange >=24h, red >=72h)', () => {
    const now = new Date('2026-12-17T12:00:00.000Z').getTime();

    const twoHoursAgo = new Date(now - 2 * 3600 * 1000).toISOString();
    expect(getWaitingBadgeInfo(twoHoursAgo, now)).toMatchObject({ color: 'gray', label: '2h' });

    const thirtyHoursAgo = new Date(now - 30 * 3600 * 1000).toISOString();
    expect(getWaitingBadgeInfo(thirtyHoursAgo, now)).toMatchObject({
      color: 'orange',
      label: '1d 6h',
    });

    const eightyHoursAgo = new Date(now - 80 * 3600 * 1000).toISOString();
    expect(getWaitingBadgeInfo(eightyHoursAgo, now)).toMatchObject({
      color: 'red',
      label: '3d 8h',
    });
  });
});
