import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { maskPhone } from '../../../common/utils/phone.util';
import { PrismaService } from '../../../prisma/prisma.service';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';

export interface AdminCustomerListItem {
  id: string;
  name: string;
  phone: string;
  createdAt: Date;
}

export interface AdminCustomerListResult {
  items: AdminCustomerListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

@Injectable()
export class AdminCustomersService {
  constructor(private readonly prisma: PrismaService) {}

  async listCustomers(query: ListCustomersQueryDto): Promise<AdminCustomerListResult> {
    const where: Prisma.CustomerProfileWhereInput = {};

    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { user: { phone: { contains: query.search } } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [total, profiles] = await Promise.all([
      this.prisma.customerProfile.count({ where }),
      this.prisma.customerProfile.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
        select: {
          userId: true,
          fullName: true,
          createdAt: true,
          user: {
            select: {
              phone: true,
            },
          },
        },
      }),
    ]);

    return {
      items: profiles.map((profile) => ({
        id: profile.userId,
        name: profile.fullName,
        phone: maskPhone(profile.user.phone),
        createdAt: profile.createdAt,
      })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }
}
