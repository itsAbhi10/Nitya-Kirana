import { Injectable } from '@nestjs/common';
import { maskPhone } from '../../../common/utils/phone.util';
import { AuthSessionService, LoginMeta } from '../../../core/auth/auth-session.service';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { LoginAdminDto } from './dto/login-admin.dto';

export interface AdminSessionResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  admin: {
    id: string;
    phone: string;
    role: {
      code: string;
      name: string;
    };
  };
}

@Injectable()
export class AdminAuthService {
  constructor(private readonly authSessionService: AuthSessionService) {}

  async login(dto: LoginAdminDto, meta: LoginMeta): Promise<AdminSessionResult> {
    const issued = await this.authSessionService.loginWithPhone({
      phone: dto.phone,
      password: dto.password,
      expectedRole: ROLE_CODES.ADMIN,
      meta,
    });

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresIn: issued.expiresIn,
      admin: {
        id: issued.user.id,
        phone: maskPhone(issued.user.phone),
        role: {
          code: issued.user.role.code,
          name: issued.user.role.name,
        },
      },
    };
  }

  async refresh(refreshToken: string, meta: LoginMeta): Promise<AdminSessionResult> {
    const issued = await this.authSessionService.refreshSession({
      refreshToken,
      expectedRole: ROLE_CODES.ADMIN,
      meta,
    });

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresIn: issued.expiresIn,
      admin: {
        id: issued.user.id,
        phone: maskPhone(issued.user.phone),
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
