import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { CustomerDashboardResult, CustomerDashboardService } from './customer-dashboard.service';

@ApiTags('Customer / Dashboard')
@ApiBearerAuth()
@Roles(ROLE_CODES.CUSTOMER)
@Controller({ path: 'customer/dashboard', version: '1' })
export class CustomerDashboardController {
  constructor(private readonly customerDashboardService: CustomerDashboardService) {}

  @Get()
  @ApiOperation({ summary: 'Get customer home dashboard summary' })
  @ApiResponse({
    status: 200,
    description: 'Customer dashboard payload',
    schema: {
      example: {
        data: {
          greeting: 'Hello, Aarav',
          customer: { fullName: 'Aarav Sharma' },
          summary: { activeOrders: 0, totalOrders: 0 },
          nearbyShops: [],
          recentOrders: [],
          notices: [],
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 403, description: 'Customer role required' })
  async getDashboard(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: CustomerDashboardResult }> {
    const data = await this.customerDashboardService.getDashboard(user.userId);
    return { data };
  }
}
