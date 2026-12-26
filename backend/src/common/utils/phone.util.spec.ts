import { maskPhone, normalizeIndianPhone } from './phone.util';

describe('Indian phone utilities', () => {
  describe('normalizeIndianPhone', () => {
    it('normalizes 10-digit numbers starting with 6-9', () => {
      expect(normalizeIndianPhone('9876543210')).toBe('+919876543210');
      expect(normalizeIndianPhone('6000000001')).toBe('+916000000001');
      expect(normalizeIndianPhone('  7123456789  ')).toBe('+917123456789');
    });

    it('normalizes numbers with 91 or +91 prefix', () => {
      expect(normalizeIndianPhone('919876543210')).toBe('+919876543210');
      expect(normalizeIndianPhone('+919876543210')).toBe('+919876543210');
    });

    it('rejects invalid numbers', () => {
      expect(normalizeIndianPhone('5876543210')).toBeNull();
      expect(normalizeIndianPhone('987654321')).toBeNull();
      expect(normalizeIndianPhone('98765432101')).toBeNull();
      expect(normalizeIndianPhone('+19876543210')).toBeNull();
      expect(normalizeIndianPhone('911234567890')).toBeNull();
      expect(normalizeIndianPhone('98765-43210')).toBeNull();
      expect(normalizeIndianPhone('abcdefghij')).toBeNull();
    });
  });

  describe('maskPhone', () => {
    it('masks phone numbers as +91XXXXXX1234', () => {
      expect(maskPhone('+919876543210')).toBe('+91XXXXXX3210');
      expect(maskPhone('9876543210')).toBe('+91XXXXXX3210');
    });

    it('returns *** for invalid phone inputs', () => {
      expect(maskPhone('invalid')).toBe('***');
    });
  });
});
