import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { ApprovedShopGuard } from '../shop/guards/approved-shop.guard';
import {
  BulkCreateShopItemsDto,
  CreateCustomProductDto,
  CreateShopItemDto,
  ShopItemsQueryDto,
  ShopkeeperCatalogueProductsQueryDto,
  UpdateCustomProductDto,
  UpdateShopItemDto,
} from './dto/shopkeeper-catalogue.dto';
import { ShopkeeperCatalogueService } from './shopkeeper-catalogue.service';

@ApiTags('Shopkeeper / Catalogue')
@ApiBearerAuth()
@Roles(ROLE_CODES.SHOPKEEPER)
@UseGuards(ApprovedShopGuard)
@Controller('shopkeeper')
export class ShopkeeperCatalogueController {
  constructor(private readonly service: ShopkeeperCatalogueService) {}

  @Get('catalogue/categories')
  @ApiOperation({ summary: 'List active category tree for approved shops' })
  async getCategories() {
    return { data: await this.service.getActiveCategoryTree() };
  }

  @Get('catalogue/products')
  @ApiOperation({
    summary: 'Browse active master products and own custom products with myItem status',
  })
  async listCatalogueProducts(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: ShopkeeperCatalogueProductsQueryDto,
  ) {
    return { data: await this.service.listCatalogueProducts(user.userId, query) };
  }

  @Get('shop/items')
  @ApiOperation({ summary: 'List items stocked by the current shop' })
  async listMyShopItems(@CurrentUser() user: AuthenticatedUser, @Query() query: ShopItemsQueryDto) {
    return { data: await this.service.listMyShopItems(user.userId, query) };
  }

  @Post('shop/items')
  @ApiOperation({ summary: 'Add a product to the shop with pricePaise and mrpPaise' })
  @ApiResponse({ status: 201, description: 'Shop item added' })
  @ApiResponse({ status: 409, description: 'ITEM_ALREADY_ADDED' })
  @ApiResponse({ status: 422, description: 'PRICE_ABOVE_MRP' })
  async createShopItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateShopItemDto) {
    return { data: await this.service.createShopItem(user.userId, dto) };
  }

  @Post('shop/items/bulk')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Bulk add up to 100 items in a single all-or-nothing transaction',
  })
  async bulkCreateShopItems(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: BulkCreateShopItemsDto,
  ) {
    return { data: await this.service.bulkCreateShopItems(user.userId, dto) };
  }

  @Patch('shop/items/:id')
  @ApiOperation({
    summary: 'Update price, MRP, stock status, or listing visibility of a shop item',
  })
  async updateShopItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateShopItemDto,
  ) {
    return { data: await this.service.updateShopItem(user.userId, id, dto) };
  }

  @Post('shop/products')
  @ApiOperation({ summary: 'Create a shop custom product (max 200 per shop)' })
  async createCustomProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateCustomProductDto,
  ) {
    return { data: await this.service.createCustomProduct(user.userId, dto) };
  }

  @Patch('shop/products/:id')
  @ApiOperation({ summary: 'Edit an existing custom product owned by this shop' })
  async updateCustomProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCustomProductDto,
  ) {
    return { data: await this.service.updateCustomProduct(user.userId, id, dto) };
  }
}
