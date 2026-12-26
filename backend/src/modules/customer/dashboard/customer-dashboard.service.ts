import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';

export interface CustomerDashboardResult {
  greeting: string;
  customer: {
    fullName: string;
  };
  summary: {
    activeOrders: number;
    totalOrders: number;
  };
  nearbyShops: unknown[];
  recentOrders: unknown[];
  notices: unknown[];
}

@Injectable()
export class CustomerDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(userId: string): Promise<CustomerDashboardResult> {
    const profile = await this.prisma.customerProfile.findUnique({
      where: { userId },
      select: { fullName: true },
    });

    if (!profile) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'Customer profile not found',
      });
    }

    const firstName = profile.fullName.trim().split(/\s+/)[0] || profile.fullName;

    return {
      greeting: `Hello, ${firstName}`,
      customer: {
        fullName: profile.fullName,
      },
      summary: {
        activeOrders: 0,
        totalOrders: 0,
      },
      nearbyShops: [],
      recentOrders: [],
      notices: [],
    };
  }
}
