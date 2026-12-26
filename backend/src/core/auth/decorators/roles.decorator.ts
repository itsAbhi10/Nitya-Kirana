import { SetMetadata } from '@nestjs/common';
import { RoleCode } from '../../roles/role.constants';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleCode[]): MethodDecorator & ClassDecorator =>
  SetMetadata(ROLES_KEY, roles);
