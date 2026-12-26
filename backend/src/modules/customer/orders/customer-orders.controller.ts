import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { CustomerOrdersService } from './customer-orders.service';
import {
  AddCartItemDto,
  CancelOrderDto,
  CustomerOrdersQueryDto,
  PlaceOrderDto,
  UpdateCartItemDto,
} from './dto/customer-orders.dto';

@ApiTags('Customer / Cart & Orders')
@ApiBearerAuth()
@Roles(ROLE_CODES.CUSTOMER)
@Controller({ path: 'customer', version: '1' })
export class CustomerOrdersController {
  constructor(private readonly ordersService: CustomerOrdersService) {}

  @Get('cart')
  @ApiOperation({ summary: 'Get active single-shop cart (or null if empty)' })
  async getCart(@CurrentUser() user: AuthenticatedUser) {
    return { data: await this.ordersService.getCart(user.userId) };
  }

  @Post('cart/items')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Add item to cart (409 CART_SHOP_CONFLICT if another shop)' })
  @ApiResponse({ status: 409, description: 'CART_SHOP_CONFLICT' })
  async addCartItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddCartItemDto) {
    return { data: await this.ordersService.addCartItem(user.userId, dto) };
  }

  @Patch('cart/items/:cartItemId')
  @ApiOperation({ summary: 'Update cart item quantity (0 removes item)' })
  async updateCartItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cartItemId', new ParseUUIDPipe()) cartItemId: string,
    @Body() dto: UpdateCartItemDto,
  ) {
    return { data: await this.ordersService.updateCartItem(user.userId, cartItemId, dto) };
  }

  @Delete('cart/items/:cartItemId')
  @ApiOperation({ summary: 'Remove single item from cart' })
  async removeCartItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('cartItemId', new ParseUUIDPipe()) cartItemId: string,
  ) {
    return { data: await this.ordersService.removeCartItem(user.userId, cartItemId) };
  }

  @Delete('cart')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Clear active cart' })
  async clearCart(@CurrentUser() user: AuthenticatedUser) {
    await this.ordersService.clearCart(user.userId);
  }

  @Post('orders')
  @ApiOperation({ summary: 'Place a COD order from the active cart' })
  async placeOrder(@CurrentUser() user: AuthenticatedUser, @Body() dto: PlaceOrderDto) {
    return { data: await this.ordersService.placeOrder(user.userId, dto) };
  }

  @Get('orders')
  @ApiOperation({ summary: 'List customer order history' })
  async listOrders(@CurrentUser() user: AuthenticatedUser, @Query() query: CustomerOrdersQueryDto) {
    return { data: await this.ordersService.listOrders(user.userId, query) };
  }

  @Get('orders/:orderId')
  @ApiOperation({ summary: 'Get customer order details with item snapshots' })
  async getOrderDetail(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
  ) {
    return { data: await this.ordersService.getOrderDetail(user.userId, orderId) };
  }

  @Post('orders/:orderId/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an order while status is PLACED' })
  async cancelOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('orderId', new ParseUUIDPipe()) orderId: string,
    @Body() dto: CancelOrderDto,
  ) {
    return { data: await this.ordersService.cancelOrder(user.userId, orderId, dto) };
  }
}
