import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Public } from '../../../core/auth/decorators/public.decorator';
import { AuthSessionResult, CustomerAuthService, RegisterResult } from './customer-auth.service';
import { LoginCustomerDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh.dto';
import { RegisterCustomerDto } from './dto/register.dto';

@ApiTags('Customer / Auth')
@Controller({ path: 'customer/auth', version: '1' })
export class CustomerAuthController {
  constructor(private readonly customerAuthService: CustomerAuthService) {}

  @Public()
  @Post('register')
  @ApiOperation({ summary: 'Register a new customer account' })
  @ApiResponse({
    status: 201,
    description: 'Customer registered successfully',
    schema: {
      example: {
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          fullName: 'Aarav Sharma',
          phone: '+91XXXXXX3210',
          message: 'Registered. Please log in.',
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Phone number already registered' })
  async register(@Body() dto: RegisterCustomerDto): Promise<{ data: RegisterResult }> {
    const data = await this.customerAuthService.register(dto);
    return { data };
  }

  @Public()
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in as a customer (strict rate limit: 5/min per IP)' })
  @ApiResponse({
    status: 200,
    description: 'Authenticated successfully',
    schema: {
      example: {
        data: {
          accessToken: 'eyJhbGciOiJIUzI1NiIs...',
          refreshToken: 'base64url-refresh-token',
          expiresIn: 900,
          customer: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            fullName: 'Aarav Sharma',
            phone: '+91XXXXXX3210',
            email: 'aarav@example.com',
          },
        },
      },
    },
  })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account blocked' })
  @ApiResponse({ status: 423, description: 'Account temporarily locked' })
  async login(
    @Body() dto: LoginCustomerDto,
    @Req() req: Request,
  ): Promise<{ data: AuthSessionResult }> {
    const data = await this.customerAuthService.login(dto, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    return { data };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate refresh token and issue a new access token' })
  @ApiResponse({ status: 200, description: 'Tokens rotated successfully' })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or reused refresh token' })
  async refresh(
    @Body() dto: RefreshTokenDto,
    @Req() req: Request,
  ): Promise<{ data: AuthSessionResult }> {
    const data = await this.customerAuthService.refresh(dto.refreshToken, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    return { data };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current refresh session' })
  @ApiResponse({ status: 204, description: 'Logged out (session revoked)' })
  @ApiResponse({ status: 401, description: 'Authentication required' })
  async logout(@CurrentUser() user: AuthenticatedUser, @Body() dto: LogoutDto): Promise<void> {
    await this.customerAuthService.logout(user.userId, dto.refreshToken);
  }
}
