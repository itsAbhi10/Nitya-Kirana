import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Public } from '../../../core/auth/decorators/public.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { AdminAuthService, AdminSessionResult } from './admin-auth.service';
import { LoginAdminDto } from './dto/login-admin.dto';
import { AdminLogoutDto } from './dto/logout.dto';
import { AdminRefreshTokenDto } from './dto/refresh.dto';

@ApiTags('Admin / Auth')
@Controller({ path: 'admin/auth', version: '1' })
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Public()
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in as an admin (strict rate limit: 5/min per IP)' })
  @ApiResponse({ status: 200, description: 'Authenticated successfully' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account blocked' })
  @ApiResponse({ status: 423, description: 'Account temporarily locked' })
  async login(
    @Body() dto: LoginAdminDto,
    @Req() req: Request,
  ): Promise<{ data: AdminSessionResult }> {
    const data = await this.adminAuthService.login(dto, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    return { data };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate admin refresh token' })
  @ApiResponse({ status: 200, description: 'Tokens rotated successfully' })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or reused refresh token' })
  async refresh(
    @Body() dto: AdminRefreshTokenDto,
    @Req() req: Request,
  ): Promise<{ data: AdminSessionResult }> {
    const data = await this.adminAuthService.refresh(dto.refreshToken, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    return { data };
  }

  @Post('logout')
  @Roles(ROLE_CODES.ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current admin refresh session' })
  @ApiResponse({ status: 204, description: 'Logged out' })
  async logout(@CurrentUser() user: AuthenticatedUser, @Body() dto: AdminLogoutDto): Promise<void> {
    await this.adminAuthService.logout(user.userId, dto.refreshToken);
  }
}
