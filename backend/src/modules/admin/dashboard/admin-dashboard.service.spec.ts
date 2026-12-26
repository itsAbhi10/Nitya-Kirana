import { ShopStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AdminDashboardService } from './admin-dashboard.service';

describe('AdminDashboardService', () => {
  it('aggregates grouped shop status counts, customer counts, and oldest pending shop', async () => {
    const oldestDate = new Date('2026-12-10T10:00:00.000Z');
    const mockPrisma = {
      shop: {
        groupBy: jest.fn().mockResolvedValue([
          { status: ShopStatus.PENDING_REVIEW, _count: { _all: 3 } },
          { status: ShopStatus.APPROVED, _count: { _all: 5 } },
          { status: ShopStatus.SUSPENDED, _count: { _all: 1 } },
        ]),
        findFirst: jest.fn().mockResolvedValue({
          id: 'shop-oldest',
          name: 'Oldest Kirana',
          submittedAt: oldestDate,
        }),
      },
      customerProfile: {
        count: jest.fn().mockResolvedValueOnce(12).mockResolvedValueOnce(4),
      },
    } as unknown as PrismaService;

    const service = new AdminDashboardService(mockPrisma);
    const result = await service.getSummary();

    expect(result).toEqual({
      shops: {
        PENDING_DOCUMENTS: 0,
        PENDING_REVIEW: 3,
        APPROVED: 5,
        REJECTED: 0,
        SUSPENDED: 1,
        total: 9,
      },
      customers: {
        total: 12,
        last7Days: 4,
      },
      oldestPendingReview: {
        shopId: 'shop-oldest',
        shopName: 'Oldest Kirana',
        submittedAt: oldestDate,
      },
    });
  });

  it('returns zeroed counts and null oldestPendingReview when empty', async () => {
    const mockPrisma = {
      shop: {
        groupBy: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      customerProfile: {
        count: jest.fn().mockResolvedValue(0),
      },
    } as unknown as PrismaService;

    const service = new AdminDashboardService(mockPrisma);
    const result = await service.getSummary();

    expect(result.shops.total).toBe(0);
    expect(result.customers).toEqual({ total: 0, last7Days: 0 });
    expect(result.oldestPendingReview).toBeNull();
  });
});
