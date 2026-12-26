import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { CustomerBrowsingService } from './customer-browsing.service';
import {
  CustomerSearchQueryDto,
  CustomerShopItemsQueryDto,
  NearbyShopsQueryDto,
} from './dto/customer-browsing.dto';

@ApiTags('Customer / Browsing')
@ApiBearerAuth()
@Roles(ROLE_CODES.CUSTOMER)
@Controller({ path: 'customer', version: '1' })
export class CustomerBrowsingController {
  constructor(private readonly browsingService: CustomerBrowsingService) {}

  @Get('shops')
  @ApiOperation({ summary: 'List approved shops serving a 6-digit Indian pincode' })
  @ApiResponse({ status: 200, description: 'Paginated approved shops' })
  @ApiResponse({ status: 400, description: 'Invalid pincode' })
  async listNearbyShops(@Query() query: NearbyShopsQueryDto) {
    return { data: await this.browsingService.listNearbyShops(query) };
  }

  @Get('shops/:shopId')
  @ApiOperation({ summary: 'Get approved shop storefront details and non-empty categories' })
  @ApiResponse({ status: 200, description: 'Shop details and active categories' })
  @ApiResponse({ status: 404, description: 'Shop not found or not approved' })
  async getShopDetail(@Param('shopId', new ParseUUIDPipe()) shopId: string) {
    return { data: await this.browsingService.getShopDetail(shopId) };
  }

  @Get('shops/:shopId/items')
  @ApiOperation({ summary: 'List listed items in an approved shop' })
  @ApiResponse({ status: 200, description: 'Paginated listed shop items' })
  @ApiResponse({ status: 404, description: 'Shop not found or not approved' })
  async listShopItems(
    @Param('shopId', new ParseUUIDPipe()) shopId: string,
    @Query() query: CustomerShopItemsQueryDto,
  ) {
    return { data: await this.browsingService.listShopItems(shopId, query) };
  }

  @Get('search')
  @ApiOperation({ summary: 'Search listed products across approved shops in a pincode' })
  @ApiResponse({ status: 200, description: 'Matching listed items with shop summary' })
  @ApiResponse({ status: 400, description: 'Invalid pincode or query' })
  async searchByPincode(@Query() query: CustomerSearchQueryDto) {
    return { data: await this.browsingService.searchByPincode(query) };
  }
}
