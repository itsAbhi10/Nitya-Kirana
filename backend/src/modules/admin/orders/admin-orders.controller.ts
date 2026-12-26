import {
  Controller,
  Get,
  Injectable,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { OrderStatus, Prisma } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { escapeLikePattern } from '../../../core/catalogue/catalogue-rules';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { PrismaService } from '../../../prisma/prisma.service';

export class AdminOrdersQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  shopId?: string;

  @ApiPropertyOptional({ example: 'NK-' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}

@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async listOrders(query: AdminOrdersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.shopId ? { shopId: query.shopId } : {}),
    };

    if (query.search && query.search.trim().length > 0) {
      const escaped = escapeLikePattern(query.search.trim());
      where.OR = [
        { orderNumber: { contains: escaped, mode: 'insensitive' } },
        { shopName: { contains: escaped, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ placedAt: 'desc' }, { id: 'asc' }],
        include: {
          customer: {
            select: {
              customerProfile: { select: { fullName: true } },
            },
          },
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
        customerName: o.customer.customerProfile?.fullName ?? 'Customer',
        status: o.status,
        paymentMethod: o.paymentMethod,
        paymentStatus: o.paymentStatus,
        totalPaise: o.totalPaise,
        itemCount: o._count.items,
        placedAt: o.placedAt,
      })),
      total,
      page,
      limit,
    };
  }

  async getOrderDetail(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        customer: {
          select: {
            customerProfile: { select: { fullName: true } },
          },
        },
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException({
        code: 'ORDER_NOT_FOUND',
        message: 'Order not found',
      });
    }

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      shopId: order.shopId,
      shopName: order.shopName,
      customerName: order.customer.customerProfile?.fullName ?? 'Customer',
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

@ApiTags('Admin / Orders')
@ApiBearerAuth()
@Roles(ROLE_CODES.ADMIN)
@Controller({ path: 'admin/orders', version: '1' })
export class AdminOrdersController {
  constructor(private readonly ordersService: AdminOrdersService) {}

  @Get()
  @ApiOperation({ summary: 'Read-only paginated list of all orders' })
  async listOrders(@Query() query: AdminOrdersQueryDto) {
    return { data: await this.ordersService.listOrders(query) };
  }

  @Get(':orderId')
  @ApiOperation({ summary: 'Read-only order detail with items, timestamps, and delivery address' })
  async getOrderDetail(@Param('orderId', new ParseUUIDPipe()) orderId: string) {
    return { data: await this.ordersService.getOrderDetail(orderId) };
  }
}
