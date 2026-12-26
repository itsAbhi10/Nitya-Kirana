import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { AdminDashboardService, AdminDashboardSummaryResult } from './admin-dashboard.service';

@ApiTags('Admin / Dashboard')
@ApiBearerAuth()
@Roles(ROLE_CODES.ADMIN)
@Controller({ path: 'admin/dashboard', version: '1' })
export class AdminDashboardController {
  constructor(private readonly adminDashboardService: AdminDashboardService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get admin overview counts for shops and customers' })
  @ApiResponse({ status: 200, description: 'Dashboard summary returned' })
  async getSummary(): Promise<{ data: AdminDashboardSummaryResult }> {
    const data = await this.adminDashboardService.getSummary();
    return { data };
  }
}
