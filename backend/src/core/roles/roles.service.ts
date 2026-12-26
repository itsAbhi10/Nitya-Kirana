import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { REQUIRED_ROLE_CODES, RoleCode } from './role.constants';

export interface RoleRecord {
  id: number;
  code: string;
  name: string;
  description: string | null;
}

@Injectable()
export class RolesService implements OnModuleInit {
  private rolesByCode = new Map<string, RoleRecord>();

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    await this.loadRoles();
  }

  async loadRoles(): Promise<void> {
    const rows = await this.prisma.role.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        description: true,
      },
    });

    const nextMap = new Map<string, RoleRecord>();
    for (const row of rows) {
      nextMap.set(row.code, row);
    }

    const missing = REQUIRED_ROLE_CODES.filter((code) => !nextMap.has(code));
    if (missing.length > 0) {
      throw new Error(`Required role(s) missing in database "roles" table: ${missing.join(', ')}`);
    }

    this.rolesByCode = nextMap;
  }

  getByCode(code: RoleCode): RoleRecord {
    const role = this.rolesByCode.get(code);
    if (!role) {
      throw new Error(`Role "${code}" is not loaded`);
    }
    return role;
  }

  getIdByCode(code: RoleCode): number {
    return this.getByCode(code).id;
  }
}
