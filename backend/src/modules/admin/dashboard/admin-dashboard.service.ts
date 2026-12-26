import { Injectable } from '@nestjs/common';
import { ShopStatus } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';

export interface AdminDashboardSummaryResult {
  shops: {
    PENDING_DOCUMENTS: number;
    PENDING_REVIEW: number;
    APPROVED: number;
    REJECTED: number;
    SUSPENDED: number;
    total: number;
  };
  customers: {
    total: number;
    last7Days: number;
  };
  oldestPendingReview: {
    shopId: string;
    shopName: string;
    submittedAt: Date | null;
  } | null;
}

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(): Promise<AdminDashboardSummaryResult> {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [shopGroups, totalCustomers, last7DaysCustomers, oldestPending] = await Promise.all([
      this.prisma.shop.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.customerProfile.count(),
      this.prisma.customerProfile.count({
        where: { createdAt: { gte: sevenDaysAgo } },
      }),
      this.prisma.shop.findFirst({
        where: { status: ShopStatus.PENDING_REVIEW },
        orderBy: [{ submittedAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
        select: {
          id: true,
          name: true,
          submittedAt: true,
        },
      }),
    ]);

    const shops: AdminDashboardSummaryResult['shops'] = {
      PENDING_DOCUMENTS: 0,
      PENDING_REVIEW: 0,
      APPROVED: 0,
      REJECTED: 0,
      SUSPENDED: 0,
      total: 0,
    };

    for (const group of shopGroups) {
      shops[group.status] = group._count._all;
      shops.total += group._count._all;
    }

    return {
      shops,
      customers: {
        total: totalCustomers,
        last7Days: last7DaysCustomers,
      },
      oldestPendingReview: oldestPending
        ? {
            shopId: oldestPending.id,
            shopName: oldestPending.name,
            submittedAt: oldestPending.submittedAt,
          }
        : null,
    };
  }
}
