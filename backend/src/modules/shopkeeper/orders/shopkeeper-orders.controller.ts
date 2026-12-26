import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { ApprovedShopGuard } from '../shop/guards/approved-shop.guard';
import {
  AdvanceOrderStatusDto,
  RejectOrderDto,
  ShopkeeperOrdersQueryDto,
} from './dto/shopkeeper-orders.dto';
import { ShopkeeperOrdersService } from './shopkeeper-orders.service';

@ApiTags('Shopkeeper / Orders')
@ApiBearerAuth()
@Roles(ROLE_CODES.SHOPKEEPER)
@UseGuards(ApprovedShopGuard)
@Controller({ path: 'shopkeeper/orders', version: '1' })
export class ShopkeeperOrdersController {
  constructor(private readonly ordersService: ShopkeeperOrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List incoming and historical orders for the shop' })
  async listOrders(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ShopkeeperOrdersQueryDto,
  ) {
    return { data: await this.ordersService.listOrders(user.userId, query) };
  }

  @Get(':orderId')
  @ApiOperation({ summary: 'Get shop order detail' })
  async getOrderDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return { data: await this.ordersService.getOrderDetail(user.userId, orderId) };
  }

  @Post(':orderId/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a PLACED order' })
  async acceptOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return { data: await this.ordersService.acceptOrder(user.userId, orderId) };
  }

  @Post(':orderId/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a PLACED order' })
  async rejectOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: RejectOrderDto,
  ) {
    return { data: await this.ordersService.rejectOrder(user.userId, orderId, dto) };
  }

  @Post(':orderId/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Advance order status: PACKED -> OUT_FOR_DELIVERY -> DELIVERED' })
  async advanceStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: AdvanceOrderStatusDto,
  ) {
    return { data: await this.ordersService.advanceStatus(user.userId, orderId, dto) };
  }
}
