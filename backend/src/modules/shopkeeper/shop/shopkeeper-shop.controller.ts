import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Put,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ShopDocumentType } from '@prisma/client';
import { Response } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { UpdateShopDto } from './dto/update-shop.dto';
import { ShopDetailsResult, ShopkeeperShopService } from './shopkeeper-shop.service';

@ApiTags('Shopkeeper / Shop')
@ApiBearerAuth()
@Roles(ROLE_CODES.SHOPKEEPER)
@Controller({ path: 'shopkeeper/shop', version: '1' })
export class ShopkeeperShopController {
  constructor(private readonly shopkeeperShopService: ShopkeeperShopService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Get the authenticated shopkeeper’s shop details and current documents',
  })
  @ApiResponse({ status: 200, description: 'Shop details returned' })
  async getMyShop(@CurrentUser() user: AuthenticatedUser): Promise<{ data: ShopDetailsResult }> {
    const data = await this.shopkeeperShopService.getMyShop(user.userId);
    return { data };
  }

  @Put('documents/:type')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiParam({ name: 'type', enum: ShopDocumentType })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiOperation({ summary: 'Upload or replace a shop licence document (PDF, JPG, PNG, max 5 MB)' })
  @ApiResponse({ status: 200, description: 'Document uploaded and shop updated' })
  @ApiResponse({ status: 409, description: 'Shop is locked (APPROVED or SUSPENDED)' })
  @ApiResponse({ status: 413, description: 'File exceeds 5 MB' })
  @ApiResponse({ status: 415, description: 'Unsupported file type' })
  async uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('type', new ParseEnumPipe(ShopDocumentType)) type: ShopDocumentType,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ data: ShopDetailsResult }> {
    const data = await this.shopkeeperShopService.uploadDocument(user.userId, type, file);
    return { data };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update shop details and licence metadata' })
  @ApiResponse({ status: 200, description: 'Shop updated' })
  @ApiResponse({ status: 409, description: 'Shop is locked or duplicate licence/FSSAI' })
  async updateMyShop(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateShopDto,
  ): Promise<{ data: ShopDetailsResult }> {
    const data = await this.shopkeeperShopService.updateMyShop(user.userId, dto);
    return { data };
  }

  @Post('resubmit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Resubmit a rejected shop for admin review' })
  @ApiResponse({ status: 200, description: 'Shop resubmitted for review' })
  @ApiResponse({ status: 409, description: 'Invalid state transition' })
  async resubmit(@CurrentUser() user: AuthenticatedUser): Promise<{ data: ShopDetailsResult }> {
    const data = await this.shopkeeperShopService.resubmit(user.userId);
    return { data };
  }

  @Get('documents/:type/file')
  @ApiParam({ name: 'type', enum: ShopDocumentType })
  @ApiOperation({ summary: 'Download the owner’s current document file' })
  @ApiResponse({ status: 200, description: 'Document file stream' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async downloadMyDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('type', new ParseEnumPipe(ShopDocumentType)) type: ShopDocumentType,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const doc = await this.shopkeeperShopService.downloadMyDocument(user.userId, type);
    const safeName = doc.originalName.replace(/["\r\n]/g, '_');

    res.set({
      'Content-Type': doc.mimeType,
      'Content-Disposition': `inline; filename="${safeName}"`,
      'Content-Length': String(doc.sizeBytes),
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(doc.stream);
  }
}
