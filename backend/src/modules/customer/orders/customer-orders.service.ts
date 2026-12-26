import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { OrderStatus, PaymentStatus, Prisma, ProductStatus, ShopStatus } from '@prisma/client';
import { buildProductImageUrls } from '../../../core/catalogue/catalogue-rules';
import { formatPackLabel } from '../../../core/catalogue/pack-label';
import {
  assertCustomerCanCancel,
  generateOrderNumber,
} from '../../../core/orders/order-state-machine';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  AddCartItemDto,
  CancelOrderDto,
  CustomerOrdersQueryDto,
  PlaceOrderDto,
  UpdateCartItemDto,
} from './dto/customer-orders.dto';

@Injectable()
export class CustomerOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async getCart(customerId: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { customerId },
      include: {
        shop: {
          select: {
            id: true,
            name: true,
            pincode: true,
            deliveryTimeInfo: true,
            status: true,
          },
        },
        items: {
          orderBy: { createdAt: 'asc' },
          include: {
            shopItem: {
              include: {
                product: true,
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      return null;
    }

    let subtotalPaise = 0;
    let itemCount = 0;

    const items = cart.items.map((ci) => {
      const si = ci.shopItem;
      const p = si.product;
      const isAvailable =
        cart.shop.status === ShopStatus.APPROVED &&
        si.isListed &&
        si.inStock &&
        p.status === ProductStatus.ACTIVE &&
        si.pricePaise <= si.mrpPaise;
      const lineTotalPaise = si.pricePaise * ci.quantity;
      subtotalPaise += lineTotalPaise;
      itemCount += ci.quantity;

      return {
        cartItemId: ci.id,
        shopItemId: si.id,
        productId: p.id,
        name: p.name,
        brand: p.brand,
        packLabel: formatPackLabel(p.packSizeValue, p.packSizeUnit),
        quantity: ci.quantity,
        unitPricePaise: si.pricePaise,
        mrpPaise: si.mrpPaise,
        lineTotalPaise,
        isAvailable,
        imageUrls: buildProductImageUrls(p.id, p.imageKey, p.imageVersion),
      };
    });

    return {
      id: cart.id,
      shop: {
        id: cart.shop.id,
        name: cart.shop.name,
        pincode: cart.shop.pincode,
        deliveryTimeInfo: cart.shop.deliveryTimeInfo,
      },
      items,
      itemCount,
      subtotalPaise,
    };
  }

  async addCartItem(customerId: string, dto: AddCartItemDto) {
    const shopItem = await this.prisma.shopItem.findUnique({
      where: { id: dto.shopItemId },
      include: {
        shop: { select: { id: true, name: true, status: true } },
        product: { select: { id: true, status: true } },
      },
    });

    if (
      !shopItem ||
      shopItem.shop.status !== ShopStatus.APPROVED ||
      !shopItem.isListed ||
      !shopItem.inStock ||
      shopItem.product.status !== ProductStatus.ACTIVE
    ) {
      throw new UnprocessableEntityException({
        code: 'CART_ITEM_UNAVAILABLE',
        message: 'This item is currently unavailable',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      const existingCart = await tx.cart.findUnique({
        where: { customerId },
        include: { items: { select: { id: true } } },
      });

      let cartId: string;

      if (!existingCart) {
        const created = await tx.cart.create({
          data: { customerId, shopId: shopItem.shopId },
        });
        cartId = created.id;
      } else if (existingCart.shopId !== shopItem.shopId) {
        if (existingCart.items.length > 0 && !dto.replaceCartIfDifferentShop) {
          throw new ConflictException({
            code: 'CART_SHOP_CONFLICT',
            message: `Your cart already has items from another shop. Replace cart with items from ${shopItem.shop.name}?`,
            details: {
              currentShopId: existingCart.shopId,
              newShopId: shopItem.shopId,
              newShopName: shopItem.shop.name,
            },
          });
        }
        await tx.cartItem.deleteMany({ where: { cartId: existingCart.id } });
        await tx.cart.update({
          where: { id: existingCart.id },
          data: { shopId: shopItem.shopId },
        });
        cartId = existingCart.id;
      } else {
        cartId = existingCart.id;
      }

      const existingLine = await tx.cartItem.findUnique({
        where: {
          cartId_shopItemId: {
            cartId,
            shopItemId: dto.shopItemId,
          },
        },
      });

      if (existingLine) {
        const nextQty = Math.min(99, existingLine.quantity + dto.quantity);
        await tx.cartItem.update({
          where: { id: existingLine.id },
          data: { quantity: nextQty },
        });
      } else {
        await tx.cartItem.create({
          data: {
            cartId,
            shopItemId: dto.shopItemId,
            quantity: dto.quantity,
          },
        });
      }
    });

    return this.getCart(customerId);
  }

  async updateCartItem(customerId: string, cartItemId: string, dto: UpdateCartItemDto) {
    const cartItem = await this.prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: { cart: { select: { id: true, customerId: true } } },
    });

    if (!cartItem || cartItem.cart.customerId !== customerId) {
      throw new NotFoundException({
        code: 'CART_ITEM_NOT_FOUND',
        message: 'Cart item not found',
      });
    }

    if (dto.quantity === 0) {
      await this.prisma.$transaction(async (tx) => {
        await tx.cartItem.delete({ where: { id: cartItemId } });
        const remaining = await tx.cartItem.count({ where: { cartId: cartItem.cart.id } });
        if (remaining === 0) {
          await tx.cart.delete({ where: { id: cartItem.cart.id } });
        }
      });
    } else {
      await this.prisma.cartItem.update({
        where: { id: cartItemId },
        data: { quantity: dto.quantity },
      });
    }

    return this.getCart(customerId);
  }

  async removeCartItem(customerId: string, cartItemId: string) {
    return this.updateCartItem(customerId, cartItemId, { quantity: 0 });
  }

  async clearCart(customerId: string) {
    await this.prisma.cart.deleteMany({ where: { customerId } });
  }

  async placeOrder(customerId: string, dto: PlaceOrderDto) {
    const order = await this.prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { customerId },
        include: {
          shop: true,
          items: {
            include: {
              shopItem: {
                include: {
                  product: true,
                },
              },
            },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestException({
          code: 'CART_EMPTY',
          message: 'Your cart is empty',
        });
      }

      if (cart.shop.status !== ShopStatus.APPROVED) {
        throw new UnprocessableEntityException({
          code: 'CART_ITEM_UNAVAILABLE',
          message: 'This shop is no longer accepting orders',
        });
      }

      const unavailable: { shopItemId: string; name: string; reason: string }[] = [];
      let subtotalPaise = 0;

      const orderItemsData: Prisma.OrderItemCreateWithoutOrderInput[] = [];

      for (const ci of cart.items) {
        const si = ci.shopItem;
        const p = si.product;

        if (!si.isListed || !si.inStock || p.status !== ProductStatus.ACTIVE) {
          unavailable.push({
            shopItemId: si.id,
            name: p.name,
            reason: 'Item is no longer available',
          });
          continue;
        }

        if (si.pricePaise > si.mrpPaise) {
          unavailable.push({
            shopItemId: si.id,
            name: p.name,
            reason: 'Item pricing is invalid',
          });
          continue;
        }

        const lineTotalPaise = si.pricePaise * ci.quantity;
        subtotalPaise += lineTotalPaise;

        orderItemsData.push({
          shopItem: { connect: { id: si.id } },
          product: { connect: { id: p.id } },
          productName: p.name,
          brand: p.brand,
          packLabel: formatPackLabel(p.packSizeValue, p.packSizeUnit),
          quantity: ci.quantity,
          unitPricePaise: si.pricePaise,
          mrpPaise: si.mrpPaise,
          lineTotalPaise,
        });
      }

      if (unavailable.length > 0) {
        throw new UnprocessableEntityException({
          code: 'CART_ITEM_UNAVAILABLE',
          message: 'Some items in your cart are no longer available',
          details: unavailable,
        });
      }

      const deliveryFeePaise = 0;
      const totalPaise = subtotalPaise + deliveryFeePaise;

      const createdOrder = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          customerId,
          shopId: cart.shopId,
          shopName: cart.shop.name,
          status: OrderStatus.PLACED,
          paymentMethod: dto.paymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          subtotalPaise,
          deliveryFeePaise,
          totalPaise,
          deliveryAddressLine: dto.deliveryAddressLine.trim(),
          deliveryLandmark: dto.deliveryLandmark?.trim() || null,
          deliveryCity: dto.deliveryCity.trim(),
          deliveryPincode: dto.deliveryPincode.trim(),
          deliveryNote: dto.deliveryNote?.trim() || null,
          items: {
            create: orderItemsData,
          },
        },
        include: {
          items: true,
        },
      });

      await tx.cart.delete({ where: { id: cart.id } });

      return createdOrder;
    });

    return this.serializeOrderDetail(order);
  }

  async listOrders(customerId: string, query: CustomerOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      customerId,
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
        shopId: o.shopId,
        shopName: o.shopName,
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        subtotalPaise: o.subtotalPaise,
        deliveryFeePaise: o.deliveryFeePaise,
        totalPaise: o.totalPaise,
        itemCount: o._count.items,
        placedAt: o.placedAt,
      })),
      total,
      page,
      limit,
    };
  }

  async getOrderDetail(customerId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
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

  async cancelOrder(customerId: string, orderId: string, dto: CancelOrderDto) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customerId },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    assertCustomerCanCancel(order.status);

    const updated = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CANCELLED,
        cancelledAt: new Date(),
        cancellationReason: dto.reason?.trim() || null,
      },
      include: { items: true },
    });

    return this.serializeOrderDetail(updated);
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
