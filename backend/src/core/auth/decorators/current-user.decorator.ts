import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RoleCode } from '../../roles/role.constants';

export interface AuthenticatedUser {
  userId: string;
  role: RoleCode;
  roleId?: number;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest<{ user: AuthenticatedUser }>();
    return request.user;
  },
);
