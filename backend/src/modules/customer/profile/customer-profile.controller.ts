import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { CustomerProfileResult, CustomerProfileService } from './customer-profile.service';
import { UpdateCustomerProfileDto } from './dto/update-profile.dto';

@ApiTags('Customer / Profile')
@ApiBearerAuth()
@Roles(ROLE_CODES.CUSTOMER)
@Controller({ path: 'customer/profile', version: '1' })
export class CustomerProfileController {
  constructor(private readonly customerProfileService: CustomerProfileService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated customer profile' })
  @ApiResponse({
    status: 200,
    description: 'Customer profile returned',
    schema: {
      example: {
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          fullName: 'Aarav Sharma',
          phone: '+919876543210',
          email: 'aarav@example.com',
          createdAt: '2026-12-15T10:00:00.000Z',
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 403, description: 'Customer role required' })
  async getMe(@CurrentUser() user: AuthenticatedUser): Promise<{ data: CustomerProfileResult }> {
    const data = await this.customerProfileService.getMe(user.userId);
    return { data };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated customer profile' })
  @ApiResponse({ status: 200, description: 'Customer profile updated' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  @ApiResponse({ status: 403, description: 'Customer role required' })
  @ApiResponse({ status: 409, description: 'Email already in use' })
  async updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCustomerProfileDto,
  ): Promise<{ data: CustomerProfileResult }> {
    const data = await this.customerProfileService.updateMe(user.userId, dto);
    return { data };
  }
}
