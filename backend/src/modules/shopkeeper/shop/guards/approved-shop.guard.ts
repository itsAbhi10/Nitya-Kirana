import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ShopStatus } from '@prisma/client';
import { AuthenticatedUser } from '../../../../core/auth/decorators/current-user.decorator';
import { PrismaService } from '../../../../prisma/prisma.service';

/**
 * Guard reserved for future shopkeeper operational endpoints (catalogue, orders)
 * that require the shop to be APPROVED.
 */
@Injectable()
export class ApprovedShopGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedUser }>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException({
        code: 'SHOP_NOT_APPROVED',
        message: 'Approved shop required',
      });
    }

    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId: user.userId },
      select: { status: true },
    });

    if (!shop || shop.status !== ShopStatus.APPROVED) {
      throw new ForbiddenException({
        code: 'SHOP_NOT_APPROVED',
        message: 'Your shop must be approved before performing this action',
      });
    }

    return true;
  }
}
