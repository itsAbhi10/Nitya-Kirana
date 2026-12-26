import { loginSchema, registerSchema } from '@/features/auth/schemas/auth.schema';

describe('auth.schema', () => {
  describe('loginSchema', () => {
    it('accepts a valid 10-digit Indian mobile number and password', () => {
      const result = loginSchema.safeParse({
        phone: '9876543210',
        password: 'Password1',
      });
      expect(result.success).toBe(true);
    });

    it('rejects a phone number not starting with 6-9', () => {
      const result = loginSchema.safeParse({
        phone: '5876543210',
        password: 'Password1',
      });
      expect(result.success).toBe(false);
    });

    it('rejects a phone number shorter than 10 digits', () => {
      const result = loginSchema.safeParse({
        phone: '987654321',
        password: 'Password1',
      });
      expect(result.success).toBe(false);
    });

    it('rejects an empty password', () => {
      const result = loginSchema.safeParse({
        phone: '9876543210',
        password: '',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('registerSchema', () => {
    const validInput = {
      fullName: 'Aarav Sharma',
      phone: '9876543210',
      password: 'Password1',
      confirmPassword: 'Password1',
      email: 'aarav@example.com',
    };

    it('accepts valid registration data with optional email omitted', () => {
      const result = registerSchema.safeParse({
        ...validInput,
        email: '',
      });
      expect(result.success).toBe(true);
    });

    it('rejects fullName shorter than 2 characters', () => {
      const result = registerSchema.safeParse({
        ...validInput,
        fullName: 'A',
      });
      expect(result.success).toBe(false);
    });

    it('rejects password without a number', () => {
      const result = registerSchema.safeParse({
        ...validInput,
        password: 'PasswordOnly',
        confirmPassword: 'PasswordOnly',
      });
      expect(result.success).toBe(false);
    });

    it('rejects password without a letter', () => {
      const result = registerSchema.safeParse({
        ...validInput,
        password: '12345678',
        confirmPassword: '12345678',
      });
      expect(result.success).toBe(false);
    });

    it('rejects mismatched confirmPassword', () => {
      const result = registerSchema.safeParse({
        ...validInput,
        confirmPassword: 'Password2',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        const paths = result.error.issues.map((issue) => issue.path.join('.'));
        expect(paths).toContain('confirmPassword');
      }
    });

    it('rejects invalid email when provided', () => {
      const result = registerSchema.safeParse({
        ...validInput,
        email: 'not-an-email',
      });
      expect(result.success).toBe(false);
    });
  });
});
