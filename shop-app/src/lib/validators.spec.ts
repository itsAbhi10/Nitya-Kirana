import { isFileWithinSizeLimit, MAX_FILE_SIZE_BYTES } from './files';
import { getRouteForShopStatus } from './status-route';
import {
  isFutureDateInIndia,
  isValidFssaiNumber,
  isValidPincode,
  isValidShopActLicence,
  normalizeIndianPhone,
} from './validators';

describe('Validators, file size, and status routing helpers', () => {
  it('normalizes valid Indian mobile numbers and rejects invalid ones', () => {
    expect(normalizeIndianPhone('9876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('919876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('+919876543210')).toBe('+919876543210');
    expect(normalizeIndianPhone('5876543210')).toBeNull();
    expect(normalizeIndianPhone('12345')).toBeNull();
  });

  it('validates FSSAI, pincode, Shop Act, and future dates in Asia/Kolkata', () => {
    expect(isValidFssaiNumber('11223344556677')).toBe(true);
    expect(isValidFssaiNumber('112233')).toBe(false);
    expect(isValidPincode('560038')).toBe(true);
    expect(isValidPincode('56003')).toBe(false);
    expect(isValidShopActLicence('KA/BLR/2026/12345')).toBe(true);
    expect(isValidShopActLicence('123')).toBe(false);
    expect(isFutureDateInIndia('2027-01-01', '2026-12-17')).toBe(true);
    expect(isFutureDateInIndia('2026-12-17', '2026-12-17')).toBe(false);
  });

  it('checks 5 MB file size limit', () => {
    expect(isFileWithinSizeLimit(1024)).toBe(true);
    expect(isFileWithinSizeLimit(MAX_FILE_SIZE_BYTES)).toBe(true);
    expect(isFileWithinSizeLimit(MAX_FILE_SIZE_BYTES + 1)).toBe(false);
    expect(isFileWithinSizeLimit(0)).toBe(false);
  });

  it('maps every ShopStatus to the exact route', () => {
    expect(getRouteForShopStatus('PENDING_DOCUMENTS')).toBe('/(onboarding)/documents');
    expect(getRouteForShopStatus('PENDING_REVIEW')).toBe('/(onboarding)/pending-review');
    expect(getRouteForShopStatus('REJECTED')).toBe('/(onboarding)/rejected');
    expect(getRouteForShopStatus('APPROVED')).toBe('/(shop)/home');
    expect(getRouteForShopStatus('SUSPENDED')).toBe('/(onboarding)/suspended');
  });
});
