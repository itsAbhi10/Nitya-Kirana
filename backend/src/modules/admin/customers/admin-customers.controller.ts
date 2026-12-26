import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { AdminCustomerListResult, AdminCustomersService } from './admin-customers.service';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';

@ApiTags('Admin / Customers')
@ApiBearerAuth()
@Roles(ROLE_CODES.ADMIN)
@Controller({ path: 'admin/customers', version: '1' })
export class AdminCustomersController {
  constructor(private readonly adminCustomersService: AdminCustomersService) {}

  @Get()
  @ApiOperation({ summary: 'List registered customers (newest first, masked phone)' })
  @ApiResponse({ status: 200, description: 'Paginated customer list returned' })
  async listCustomers(
    @Query() query: ListCustomersQueryDto,
  ): Promise<{ data: AdminCustomerListResult }> {
    const data = await this.adminCustomersService.listCustomers(query);
    return { data };
  }
}
