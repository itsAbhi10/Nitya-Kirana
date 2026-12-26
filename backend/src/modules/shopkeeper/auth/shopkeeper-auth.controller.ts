import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { Request } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Public } from '../../../core/auth/decorators/public.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { LoginShopkeeperDto } from './dto/login-shopkeeper.dto';
import { ShopkeeperLogoutDto } from './dto/logout.dto';
import { ShopkeeperRefreshTokenDto } from './dto/refresh.dto';
import { RegisterShopkeeperDto } from './dto/register-shopkeeper.dto';
import {
  RegisterShopkeeperResult,
  ShopkeeperAuthService,
  ShopkeeperSessionResult,
} from './shopkeeper-auth.service';

@ApiTags('Shopkeeper / Auth')
@Controller({ path: 'shopkeeper/auth', version: '1' })
export class ShopkeeperAuthController {
  constructor(private readonly shopkeeperAuthService: ShopkeeperAuthService) {}

  @Public()
  @Post('register')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'shopActDocument', maxCount: 1 },
        { name: 'fssaiDocument', maxCount: 1 },
      ],
      {
        limits: { fileSize: 10 * 1024 * 1024 },
      },
    ),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Register a shopkeeper and their shop (with optional licence files)' })
  @ApiBody({
    schema: {
      type: 'object',
      required: [
        'ownerName',
        'phone',
        'password',
        'shopName',
        'addressLine',
        'city',
        'state',
        'pincode',
        'shopActLicenceNumber',
        'fssaiNumber',
        'fssaiExpiryDate',
      ],
      properties: {
        ownerName: { type: 'string', example: 'Ramesh Gupta' },
        phone: { type: 'string', example: '9876543211' },
        password: { type: 'string', example: 'ShopPass123' },
        email: { type: 'string', example: 'ramesh.kirana@example.com' },
        shopName: { type: 'string', example: 'Gupta Super Kirana' },
        addressLine: { type: 'string', example: '12 MG Road, Indiranagar' },
        city: { type: 'string', example: 'Bengaluru' },
        state: { type: 'string', example: 'Karnataka' },
        pincode: { type: 'string', example: '560038' },
        shopActLicenceNumber: { type: 'string', example: 'KA/BLR/2026/12345' },
        shopActExpiryDate: { type: 'string', example: '2028-12-31' },
        fssaiNumber: { type: 'string', example: '11223344556677' },
        fssaiExpiryDate: { type: 'string', example: '2028-06-30' },
        shopActDocument: { type: 'string', format: 'binary' },
        fssaiDocument: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiResponse({
    status: 201,
    description: 'Shopkeeper registered successfully',
    schema: {
      example: {
        data: {
          message: 'Registered. Please log in.',
          shopStatus: 'PENDING_REVIEW',
        },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 409, description: 'Duplicate phone, FSSAI, or Shop Act licence' })
  @ApiResponse({ status: 413, description: 'File exceeds 5 MB limit' })
  @ApiResponse({ status: 415, description: 'Unsupported file type' })
  async register(
    @Body() dto: RegisterShopkeeperDto,
    @UploadedFiles()
    files?: {
      shopActDocument?: Express.Multer.File[];
      fssaiDocument?: Express.Multer.File[];
    },
  ): Promise<{ data: RegisterShopkeeperResult }> {
    const data = await this.shopkeeperAuthService.register(dto, {
      shopActDocument: files?.shopActDocument?.[0],
      fssaiDocument: files?.fssaiDocument?.[0],
    });
    return { data };
  }

  @Public()
  @Throttle({ auth: { limit: 5, ttl: 60_000 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in as a shopkeeper (strict rate limit: 5/min per IP)' })
  @ApiResponse({ status: 200, description: 'Authenticated successfully' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  @ApiResponse({ status: 403, description: 'Account blocked' })
  @ApiResponse({ status: 423, description: 'Account temporarily locked' })
  async login(
    @Body() dto: LoginShopkeeperDto,
    @Req() req: Request,
  ): Promise<{ data: ShopkeeperSessionResult }> {
    const data = await this.shopkeeperAuthService.login(dto, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    return { data };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate shopkeeper refresh token' })
  @ApiResponse({ status: 200, description: 'Tokens rotated successfully' })
  @ApiResponse({ status: 401, description: 'Invalid, expired, or reused refresh token' })
  async refresh(
    @Body() dto: ShopkeeperRefreshTokenDto,
    @Req() req: Request,
  ): Promise<{ data: ShopkeeperSessionResult }> {
    const data = await this.shopkeeperAuthService.refresh(dto.refreshToken, {
      userAgent: req.get('user-agent'),
      ip: req.ip,
    });
    return { data };
  }

  @Post('logout')
  @Roles(ROLE_CODES.SHOPKEEPER)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current shopkeeper refresh session' })
  @ApiResponse({ status: 204, description: 'Logged out' })
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ShopkeeperLogoutDto,
  ): Promise<void> {
    await this.shopkeeperAuthService.logout(user.userId, dto.refreshToken);
  }
}
