import {
  isFutureDateInIndia,
  isValidFssaiNumber,
  isValidShopActLicence,
  maskLicenceNumber,
} from './licence.validator';

describe('Licence & FSSAI validators', () => {
  describe('isValidShopActLicence', () => {
    it('accepts 5-30 chars with letters, digits, /, -, space', () => {
      expect(isValidShopActLicence('KA/BLR/2026/12345')).toBe(true);
      expect(isValidShopActLicence('MH-PUNE-9988')).toBe(true);
    });

    it('rejects too short or invalid characters', () => {
      expect(isValidShopActLicence('1234')).toBe(false);
      expect(isValidShopActLicence('KA@BLR#123')).toBe(false);
    });
  });

  describe('isValidFssaiNumber', () => {
    it('accepts exactly 14 digits', () => {
      expect(isValidFssaiNumber('11223344556677')).toBe(true);
    });

    it('rejects non-14-digit strings', () => {
      expect(isValidFssaiNumber('1122334455667')).toBe(false);
      expect(isValidFssaiNumber('1122334455667A')).toBe(false);
    });
  });

  describe('isFutureDateInIndia', () => {
    it('accepts future YYYY-MM-DD dates and rejects today, past, or invalid calendar dates', () => {
      expect(isFutureDateInIndia('2027-01-01', '2026-12-15')).toBe(true);
      expect(isFutureDateInIndia('2026-12-15', '2026-12-15')).toBe(false);
      expect(isFutureDateInIndia('2026-12-14', '2026-12-15')).toBe(false);
      expect(isFutureDateInIndia('2027-02-30', '2026-12-15')).toBe(false);
    });
  });

  describe('maskLicenceNumber', () => {
    it('masks all but the last 4 characters', () => {
      expect(maskLicenceNumber('11223344556677')).toBe('**********6677');
      expect(maskLicenceNumber('123')).toBe('****');
    });
  });
});
