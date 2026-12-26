import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { ApprovedShopGuard } from './guards/approved-shop.guard';
import { ShopkeeperShopService } from './shopkeeper-shop.service';

export class UpdateDeliverySettingsDto {
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    example: 'Usually delivers in 45–60 mins',
    maxLength: 120,
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  deliveryTimeInfo!: string | null;
}

@ApiTags('Shopkeeper / Settings')
@ApiBearerAuth()
@Roles(ROLE_CODES.SHOPKEEPER)
@UseGuards(ApprovedShopGuard)
@Controller({ path: 'shopkeeper/settings', version: '1' })
export class ShopkeeperDeliverySettingsController {
  constructor(private readonly shopService: ShopkeeperShopService) {}

  @Get('delivery')
  @ApiOperation({ summary: 'Get shop delivery timing / slot info' })
  async getDeliverySettings(@CurrentUser() user: AuthenticatedUser) {
    return { data: await this.shopService.getDeliverySettings(user.userId) };
  }

  @Patch('delivery')
  @ApiOperation({ summary: 'Update shop delivery timing / slot info (approved shops only)' })
  async updateDeliverySettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateDeliverySettingsDto,
  ) {
    return {
      data: await this.shopService.updateDeliverySettings(
        user.userId,
        dto.deliveryTimeInfo ?? null,
      ),
    };
  }
}
