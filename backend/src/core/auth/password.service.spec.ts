import { isPasswordPolicySatisfied, PasswordService } from './password.service';

describe('Password policy and PasswordService', () => {
  describe('isPasswordPolicySatisfied', () => {
    it('accepts valid passwords (8-64 chars, at least one letter and one number)', () => {
      expect(isPasswordPolicySatisfied('Kirana123')).toBe(true);
      expect(isPasswordPolicySatisfied('a1b2c3d4')).toBe(true);
    });

    it('rejects passwords that violate length or character rules', () => {
      expect(isPasswordPolicySatisfied('Short1')).toBe(false);
      expect(isPasswordPolicySatisfied('OnlyLettersHere')).toBe(false);
      expect(isPasswordPolicySatisfied('1234567890')).toBe(false);
      expect(isPasswordPolicySatisfied('a'.repeat(64) + '1')).toBe(false);
    });
  });

  describe('PasswordService (argon2id)', () => {
    const service = new PasswordService();

    it('hashes with argon2id and verifies matching passwords', async () => {
      const hash = await service.hashPassword('Kirana123');
      expect(hash.startsWith('$argon2id$')).toBe(true);
      expect(await service.verifyPassword(hash, 'Kirana123')).toBe(true);
      expect(await service.verifyPassword(hash, 'WrongPass1')).toBe(false);
    });

    it('returns false for malformed hashes', async () => {
      expect(await service.verifyPassword('not-a-hash', 'Kirana123')).toBe(false);
    });
  });
});
