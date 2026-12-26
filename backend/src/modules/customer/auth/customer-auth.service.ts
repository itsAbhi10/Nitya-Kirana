import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserStatus } from '@prisma/client';
import { maskPhone, normalizeIndianPhone } from '../../../common/utils/phone.util';
import { AuthSessionService, LoginMeta } from '../../../core/auth/auth-session.service';
import { OTP_VERIFIER, OtpVerifier } from '../../../core/auth/interfaces/otp-verifier.interface';
import { PasswordService } from '../../../core/auth/password.service';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { RolesService } from '../../../core/roles/roles.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { LoginCustomerDto } from './dto/login.dto';
import { RegisterCustomerDto } from './dto/register.dto';

export type { LoginMeta };

export interface RegisterResult {
  id: string;
  fullName: string;
  phone: string;
  message: string;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  customer: {
    id: string;
    fullName: string;
    phone: string;
    email: string | null;
    role: {
      code: string;
      name: string;
    };
  };
}

@Injectable()
export class CustomerAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly authSessionService: AuthSessionService,
    private readonly rolesService: RolesService,
    @Inject(OTP_VERIFIER) private readonly otpVerifier: OtpVerifier,
  ) {}

  async register(dto: RegisterCustomerDto): Promise<RegisterResult> {
    const normalizedPhone = normalizeIndianPhone(dto.phone);
    if (!normalizedPhone) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid Indian mobile number',
      });
    }

    await this.otpVerifier.verifyIfRequired({ phone: normalizedPhone, purpose: 'register' });

    const existing = await this.prisma.user.findUnique({
      where: { phone: normalizedPhone },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException({
        code: 'PHONE_ALREADY_REGISTERED',
        message: 'Phone number is already registered',
      });
    }

    const passwordHash = await this.passwordService.hashPassword(dto.password);
    const customerRoleId = this.rolesService.getIdByCode(ROLE_CODES.CUSTOMER);

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            phone: normalizedPhone,
            passwordHash,
            roleId: customerRoleId,
            status: UserStatus.ACTIVE,
          },
        });

        const profile = await tx.customerProfile.create({
          data: {
            userId: user.id,
            roleId: customerRoleId,
            fullName: dto.fullName,
            email: dto.email ?? null,
          },
        });

        return { user, profile };
      });

      return {
        id: created.user.id,
        fullName: created.profile.fullName,
        phone: maskPhone(created.user.phone),
        message: 'Registered. Please log in.',
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(',') : '';
        if (target.includes('email')) {
          throw new ConflictException({
            code: 'EMAIL_ALREADY_IN_USE',
            message: 'Email address is already in use',
          });
        }
        throw new ConflictException({
          code: 'PHONE_ALREADY_REGISTERED',
          message: 'Phone number is already registered',
        });
      }
      throw error;
    }
  }

  async login(dto: LoginCustomerDto, meta: LoginMeta): Promise<AuthSessionResult> {
    const issued = await this.authSessionService.loginWithPhone({
      phone: dto.phone,
      password: dto.password,
      expectedRole: ROLE_CODES.CUSTOMER,
      meta,
    });

    const profile = await this.prisma.customerProfile.findUnique({
      where: { userId: issued.user.id },
    });

    if (!profile) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'Customer profile not found',
      });
    }

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresIn: issued.expiresIn,
      customer: {
        id: issued.user.id,
        fullName: profile.fullName,
        phone: maskPhone(issued.user.phone),
        email: profile.email,
        role: {
          code: issued.user.role.code,
          name: issued.user.role.name,
        },
      },
    };
  }

  async refresh(refreshToken: string, meta: LoginMeta): Promise<AuthSessionResult> {
    const issued = await this.authSessionService.refreshSession({
      refreshToken,
      expectedRole: ROLE_CODES.CUSTOMER,
      meta,
    });

    const profile = await this.prisma.customerProfile.findUnique({
      where: { userId: issued.user.id },
    });

    if (!profile) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'Customer profile not found',
      });
    }

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresIn: issued.expiresIn,
      customer: {
        id: issued.user.id,
        fullName: profile.fullName,
        phone: maskPhone(issued.user.phone),
        email: profile.email,
        role: {
          code: issued.user.role.code,
          name: issued.user.role.name,
        },
      },
    };
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    await this.authSessionService.logoutSession(userId, refreshToken);
  }
}
