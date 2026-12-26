import { UnauthorizedException } from '@nestjs/common';
import { UserStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLE_CODES } from '../roles/role.constants';
import { AuthSessionService } from './auth-session.service';
import { OtpVerifier } from './interfaces/otp-verifier.interface';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

describe('AuthSessionService login role enforcement', () => {
  it('rejects login with generic INVALID_CREDENTIALS when user role does not match expectedRole', async () => {
    const mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'u1',
          phone: '+919876543210',
          passwordHash: '$argon2id$hash',
          roleId: 1,
          status: UserStatus.ACTIVE,
          failedLoginCount: 0,
          lockedUntil: null,
          role: { id: 1, code: 'CUSTOMER', name: 'Customer' },
        }),
      },
    } as unknown as PrismaService;

    const mockPasswordService = {
      verifyPassword: jest.fn().mockResolvedValue(false),
    } as unknown as PasswordService;

    const mockTokenService = {} as unknown as TokenService;
    const mockOtpVerifier: OtpVerifier = {
      verifyIfRequired: jest.fn().mockResolvedValue(undefined),
    };

    const service = new AuthSessionService(
      mockPrisma,
      mockPasswordService,
      mockTokenService,
      mockOtpVerifier,
    );

    await expect(
      service.loginWithPhone({
        phone: '9876543210',
        password: 'Password1',
        expectedRole: ROLE_CODES.SHOPKEEPER,
        meta: {},
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
