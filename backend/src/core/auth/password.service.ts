import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Password policy: 8-64 characters with at least one letter and one number.
 */
export const PASSWORD_POLICY_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export function isPasswordPolicySatisfied(password: string): boolean {
  return PASSWORD_POLICY_REGEX.test(password);
}

@Injectable()
export class PasswordService {
  async hashPassword(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, {
      type: argon2.argon2id,
      memoryCost: 65536,
      timeCost: 3,
      parallelism: 1,
    });
  }

  async verifyPassword(passwordHash: string, plainPassword: string): Promise<boolean> {
    try {
      return await argon2.verify(passwordHash, plainPassword);
    } catch {
      return false;
    }
  }
}
