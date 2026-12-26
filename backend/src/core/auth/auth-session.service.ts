import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Role, User, UserStatus } from '@prisma/client';
import { normalizeIndianPhone } from '../../common/utils/phone.util';
import { PrismaService } from '../../prisma/prisma.service';
import { RoleCode } from '../roles/role.constants';
import { OTP_VERIFIER, OtpVerifier } from './interfaces/otp-verifier.interface';
import { PasswordService } from './password.service';
import { TokenService } from './token.service';

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
const DUMMY_ARGON2_HASH =
  '$argon2id$v=19$m=65536,t=3,p=1$c29tZXNhbHR2YWx1ZQ$aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';

export interface LoginMeta {
  userAgent?: string;
  ip?: string;
}

export type UserWithRole = User & { role: Role };

export interface IssuedSession {
  user: UserWithRole;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly tokenService: TokenService,
    @Inject(OTP_VERIFIER) private readonly otpVerifier: OtpVerifier,
  ) {}

  async loginWithPhone(params: {
    phone: string;
    password: string;
    expectedRole: RoleCode;
    meta: LoginMeta;
  }): Promise<IssuedSession> {
    const normalizedPhone = normalizeIndianPhone(params.phone);
    if (!normalizedPhone) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid phone number or password',
      });
    }

    await this.otpVerifier.verifyIfRequired({ phone: normalizedPhone, purpose: 'login' });

    const user = await this.prisma.user.findUnique({
      where: { phone: normalizedPhone },
      include: { role: true },
    });

    if (!user || user.role.code !== params.expectedRole) {
      await this.passwordService.verifyPassword(DUMMY_ARGON2_HASH, params.password);
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid phone number or password',
      });
    }

    if (user.status === UserStatus.BLOCKED) {
      throw new ForbiddenException({
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been blocked',
      });
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      throw new HttpException(
        {
          code: 'ACCOUNT_LOCKED',
          message: 'Account is temporarily locked due to multiple failed login attempts',
        },
        HttpStatus.LOCKED,
      );
    }

    const isPasswordValid = await this.passwordService.verifyPassword(
      user.passwordHash,
      params.password,
    );

    if (!isPasswordValid) {
      const nextFailedCount = user.failedLoginCount + 1;
      const shouldLock = nextFailedCount >= MAX_FAILED_LOGIN_ATTEMPTS;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: nextFailedCount,
          lockedUntil: shouldLock ? new Date(now.getTime() + LOCKOUT_DURATION_MS) : null,
        },
      });

      if (shouldLock) {
        throw new HttpException(
          {
            code: 'ACCOUNT_LOCKED',
            message: 'Account is temporarily locked due to multiple failed login attempts',
          },
          HttpStatus.LOCKED,
        );
      }

      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid phone number or password',
      });
    }

    const { accessToken, expiresIn } = await this.tokenService.signAccessToken(
      user.id,
      user.role.code,
      user.role.id,
    );
    const refresh = this.tokenService.generateRefreshToken();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: 0,
          lockedUntil: null,
          lastLoginAt: now,
        },
      });

      await tx.session.create({
        data: {
          userId: user.id,
          refreshTokenHash: refresh.tokenHash,
          expiresAt: refresh.expiresAt,
          userAgent: params.meta.userAgent?.slice(0, 512) ?? null,
          ip: params.meta.ip?.slice(0, 64) ?? null,
        },
      });
    });

    return {
      user,
      accessToken,
      refreshToken: refresh.token,
      expiresIn,
    };
  }

  async refreshSession(params: {
    refreshToken: string;
    expectedRole: RoleCode;
    meta: LoginMeta;
  }): Promise<IssuedSession> {
    const tokenHash = this.tokenService.hashRefreshToken(params.refreshToken);

    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: {
          include: { role: true },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
      });
    }

    if (session.revokedAt !== null) {
      await this.prisma.session.updateMany({
        where: {
          userId: session.userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token is invalid or has already been used',
      });
    }

    const now = new Date();
    if (session.expiresAt <= now) {
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: now },
      });

      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token has expired',
      });
    }

    if (session.user.status === UserStatus.BLOCKED) {
      throw new ForbiddenException({
        code: 'ACCOUNT_BLOCKED',
        message: 'Your account has been blocked',
      });
    }

    if (session.user.role.code !== params.expectedRole) {
      throw new UnauthorizedException({
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Invalid refresh token',
      });
    }

    const { accessToken, expiresIn } = await this.tokenService.signAccessToken(
      session.user.id,
      session.user.role.code,
      session.user.role.id,
    );
    const nextRefresh = this.tokenService.generateRefreshToken();

    await this.prisma.$transaction(async (tx) => {
      const nextSession = await tx.session.create({
        data: {
          userId: session.user.id,
          refreshTokenHash: nextRefresh.tokenHash,
          expiresAt: nextRefresh.expiresAt,
          userAgent: params.meta.userAgent?.slice(0, 512) ?? null,
          ip: params.meta.ip?.slice(0, 64) ?? null,
        },
      });

      await tx.session.update({
        where: { id: session.id },
        data: {
          revokedAt: now,
          replacedBySessionId: nextSession.id,
        },
      });
    });

    return {
      user: session.user,
      accessToken,
      refreshToken: nextRefresh.token,
      expiresIn,
    };
  }

  async logoutSession(userId: string, refreshToken: string): Promise<void> {
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);

    await this.prisma.session.updateMany({
      where: {
        userId,
        refreshTokenHash: tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }
}
