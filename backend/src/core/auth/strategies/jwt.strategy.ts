import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AppEnv } from '../../../config/env.schema';
import { REQUIRED_ROLE_CODES, RoleCode } from '../../roles/role.constants';
import { AuthenticatedUser } from '../decorators/current-user.decorator';

export interface AccessTokenPayload {
  sub: string;
  role: RoleCode;
  roleId?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService<AppEnv, true>) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('JWT_ACCESS_SECRET', { infer: true }),
    });
  }

  validate(payload: AccessTokenPayload): AuthenticatedUser {
    if (!payload.sub || !payload.role || !REQUIRED_ROLE_CODES.includes(payload.role)) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'Invalid access token payload',
      });
    }

    return {
      userId: payload.sub,
      role: payload.role,
      ...(payload.roleId !== undefined ? { roleId: payload.roleId } : {}),
    };
  }
}
