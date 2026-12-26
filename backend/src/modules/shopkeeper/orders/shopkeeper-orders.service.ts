import { Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { assertShopkeeperOrderTransition } from '../../../core/orders/order-state-machine';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  AdvanceOrderStatusDto,
  RejectOrderDto,
  ShopkeeperOrdersQueryDto,
} from './dto/shopkeeper-orders.dto';

@Injectable()
export class ShopkeeperOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async listOrders(ownerUserId: string, query: ShopkeeperOrdersQueryDto) {
    const shopId = await this.getShopIdByOwner(ownerUserId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      shopId,
      ...(query.status ? { status: query.status } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ placedAt: 'desc' }, { id: 'asc' }],
        include: {
          _count: { select: { items: true } },
        },
      }),
    ]);

    return {
      items: items.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        subtotalPaise: o.subtotalPaise,
        deliveryFeePaise: o.deliveryFeePaise,
        totalPaise: o.totalPaise,
        deliveryAddressLine: o.deliveryAddressLine,
        deliveryCity: o.deliveryCity,
        deliveryPincode: o.deliveryPincode,
        itemCount: o._count.items,
        placedAt: o.placedAt,
      })),
      total,
      page,
      limit,
    };
  }

  async getOrderDetail(ownerUserId: string, orderId: string) {
    const shopId = await this.getShopIdByOwner(ownerUserId);
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, shopId },
      include: { items: true },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    return this.serializeOrderDetail(order);
  }

  async acceptOrder(ownerUserId: string, orderId: string) {
    const shopId = await this.getShopIdByOwner(ownerUserId);
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, shopId },
    });

    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
    }

    assertShopkeeperOrderTransition(order.status, OrderStatus.ACCEPTED);

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.ACCEPTED,
        acceptedAt: new Date(),
      },
      include: { items: true },
    });

    return this.serializeOrderDetail(updated);
  }

  async rejectOrder(ownerUserId: string, orderId: string, dto: RejectOrderDto) {
    const shopId = await this.getShopIdByOwner(ownerUserId);
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, shopId },
    });

    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
    }

    assertShopkeeperOrderTransition(order.status, OrderStatus.REJECTED);

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.REJECTED,
        rejectedAt: new Date(),
        rejectionReason: dto.reason?.trim() || null,
      },
      include: { items: true },
    });

    return this.serializeOrderDetail(updated);
  }

  async advanceStatus(ownerUserId: string, orderId: string, dto: AdvanceOrderStatusDto) {
    const shopId = await this.getShopIdByOwner(ownerUserId);
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, shopId },
    });

    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: 'Order not found' });
    }

    const nextStatus = dto.status as OrderStatus;
    assertShopkeeperOrderTransition(order.status, nextStatus);

    const now = new Date();
    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        ...(nextStatus === OrderStatus.PACKED ? { packedAt: now } : {}),
        ...(nextStatus === OrderStatus.OUT_FOR_DELIVERY ? { outForDeliveryAt: now } : {}),
        ...(nextStatus === OrderStatus.DELIVERED
          ? {
              deliveredAt: now,
              ...(order.paymentMethod === PaymentMethod.COD
                ? { paymentStatus: PaymentStatus.COLLECTED }
                : {}),
            }
          : {}),
      },
      include: { items: true },
    });

    return this.serializeOrderDetail(updated);
  }

  private async getShopIdByOwner(ownerUserId: string): Promise<string> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
      select: { id: true },
    });
    if (!shop) {
      throw new NotFoundException({ code: 'SHOP_NOT_FOUND', message: 'Shop not found' });
    }
    return shop.id;
  }

  private serializeOrderDetail(order: Prisma.OrderGetPayload<{ include: { items: true } }>) {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      shopId: order.shopId,
      shopName: order.shopName,
      status: order.status,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      subtotalPaise: order.subtotalPaise,
      deliveryFeePaise: order.deliveryFeePaise,
      totalPaise: order.totalPaise,
      deliveryAddressLine: order.deliveryAddressLine,
      deliveryLandmark: order.deliveryLandmark,
      deliveryCity: order.deliveryCity,
      deliveryPincode: order.deliveryPincode,
      deliveryNote: order.deliveryNote,
      rejectionReason: order.rejectionReason,
      cancellationReason: order.cancellationReason,
      placedAt: order.placedAt,
      acceptedAt: order.acceptedAt,
      packedAt: order.packedAt,
      outForDeliveryAt: order.outForDeliveryAt,
      deliveredAt: order.deliveredAt,
      rejectedAt: order.rejectedAt,
      cancelledAt: order.cancelledAt,
      items: order.items.map((item) => ({
        id: item.id,
        shopItemId: item.shopItemId,
        productId: item.productId,
        productName: item.productName,
        brand: item.brand,
        packLabel: item.packLabel,
        quantity: item.quantity,
        unitPricePaise: item.unitPricePaise,
        mrpPaise: item.mrpPaise,
        lineTotalPaise: item.lineTotalPaise,
      })),
    };
  }
}
