import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { UpdateCustomerProfileDto } from './dto/update-profile.dto';

export interface CustomerProfileResult {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  createdAt: Date;
}

@Injectable()
export class CustomerProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<CustomerProfileResult> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { customerProfile: true },
    });

    if (!user || !user.customerProfile) {
      throw new NotFoundException({
        code: 'PROFILE_NOT_FOUND',
        message: 'Customer profile not found',
      });
    }

    return {
      id: user.id,
      fullName: user.customerProfile.fullName,
      phone: user.phone,
      email: user.customerProfile.email,
      createdAt: user.customerProfile.createdAt,
    };
  }

  async updateMe(userId: string, dto: UpdateCustomerProfileDto): Promise<CustomerProfileResult> {
    try {
      const updated = await this.prisma.customerProfile.update({
        where: { userId },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName } : {}),
          ...(dto.email !== undefined ? { email: dto.email } : {}),
        },
        include: {
          user: {
            select: {
              id: true,
              phone: true,
            },
          },
        },
      });

      return {
        id: updated.user.id,
        fullName: updated.fullName,
        phone: updated.user.phone,
        email: updated.email,
        createdAt: updated.createdAt,
      };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2025') {
          throw new NotFoundException({
            code: 'PROFILE_NOT_FOUND',
            message: 'Customer profile not found',
          });
        }
        if (error.code === 'P2002') {
          throw new ConflictException({
            code: 'EMAIL_ALREADY_IN_USE',
            message: 'Email address is already in use',
          });
        }
      }
      throw error;
    }
  }
}
