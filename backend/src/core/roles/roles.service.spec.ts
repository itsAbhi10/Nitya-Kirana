import { PrismaService } from '../../prisma/prisma.service';
import { ROLE_CODES } from './role.constants';
import { RolesService } from './roles.service';

describe('RolesService', () => {
  it('loads all required roles on init and returns records/ids by code', async () => {
    const mockPrisma = {
      role: {
        findMany: jest.fn().mockResolvedValue([
          { id: 1, code: 'CUSTOMER', name: 'Customer', description: null },
          { id: 2, code: 'SHOPKEEPER', name: 'Shop owner', description: null },
          { id: 3, code: 'ADMIN', name: 'Super admin', description: null },
        ]),
      },
    } as unknown as PrismaService;

    const service = new RolesService(mockPrisma);
    await service.onModuleInit();

    expect(service.getIdByCode(ROLE_CODES.CUSTOMER)).toBe(1);
    expect(service.getIdByCode(ROLE_CODES.SHOPKEEPER)).toBe(2);
    expect(service.getIdByCode(ROLE_CODES.ADMIN)).toBe(3);
    expect(service.getByCode(ROLE_CODES.SHOPKEEPER).name).toBe('Shop owner');
  });

  it('throws on startup if any required role is missing', async () => {
    const mockPrisma = {
      role: {
        findMany: jest.fn().mockResolvedValue([
          { id: 1, code: 'CUSTOMER', name: 'Customer', description: null },
          { id: 2, code: 'SHOPKEEPER', name: 'Shop owner', description: null },
        ]),
      },
    } as unknown as PrismaService;

    const service = new RolesService(mockPrisma);

    await expect(service.onModuleInit()).rejects.toThrow(/ADMIN/);
  });
});
