import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { Response } from 'express';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import {
  AdminShopDetailResult,
  AdminShopListResult,
  AdminShopReviewService,
} from './admin-shop-review.service';
import { ApproveShopDto } from './dto/approve-shop.dto';
import { ListShopsQueryDto } from './dto/list-shops-query.dto';
import { ReactivateShopDto } from './dto/reactivate-shop.dto';
import { RejectShopDto } from './dto/reject-shop.dto';
import { SuspendShopDto } from './dto/suspend-shop.dto';

@ApiTags('Admin / Shop review')
@ApiBearerAuth()
@Roles(ROLE_CODES.ADMIN)
@Controller({ path: 'admin/shops', version: '1' })
export class AdminShopReviewController {
  constructor(private readonly adminShopReviewService: AdminShopReviewService) {}

  @Get()
  @ApiOperation({ summary: 'List shops for admin review (default PENDING_REVIEW, oldest first)' })
  @ApiResponse({ status: 200, description: 'Paginated shop list returned' })
  async listShops(@Query() query: ListShopsQueryDto): Promise<{ data: AdminShopListResult }> {
    const data = await this.adminShopReviewService.listShops(query);
    return { data };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get full shop details, current documents, and review history' })
  @ApiResponse({ status: 200, description: 'Shop detail returned' })
  @ApiResponse({ status: 404, description: 'Shop not found' })
  async getShopDetail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<{ data: AdminShopDetailResult }> {
    const data = await this.adminShopReviewService.getShopDetail(id);
    return { data };
  }

  @Get(':id/documents/:documentId/file')
  @ApiOperation({ summary: 'Stream a shop document for admin inspection' })
  @ApiResponse({ status: 200, description: 'Document file stream' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  async downloadDocument(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('documentId', new ParseUUIDPipe()) documentId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const doc = await this.adminShopReviewService.downloadDocument(admin.userId, id, documentId);
    const safeName = doc.originalName.replace(/["\r\n]/g, '_');

    res.set({
      'Content-Type': doc.mimeType,
      'Content-Disposition': `inline; filename="${safeName}"`,
      'Content-Length': String(doc.sizeBytes),
      'X-Content-Type-Options': 'nosniff',
    });

    return new StreamableFile(doc.stream);
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a PENDING_REVIEW shop (both licences must be verified)' })
  @ApiResponse({ status: 200, description: 'Shop approved' })
  @ApiResponse({ status: 409, description: 'Invalid state transition' })
  async approveShop(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ApproveShopDto,
  ): Promise<{ data: AdminShopDetailResult }> {
    const data = await this.adminShopReviewService.approveShop(admin.userId, id, dto);
    return { data };
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reject a PENDING_REVIEW shop with a reason' })
  @ApiResponse({ status: 200, description: 'Shop rejected' })
  @ApiResponse({ status: 409, description: 'Invalid state transition' })
  async rejectShop(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RejectShopDto,
  ): Promise<{ data: AdminShopDetailResult }> {
    const data = await this.adminShopReviewService.rejectShop(admin.userId, id, dto);
    return { data };
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Suspend an APPROVED shop with a reason' })
  @ApiResponse({ status: 200, description: 'Shop suspended' })
  @ApiResponse({ status: 409, description: 'Invalid state transition' })
  async suspendShop(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SuspendShopDto,
  ): Promise<{ data: AdminShopDetailResult }> {
    const data = await this.adminShopReviewService.suspendShop(admin.userId, id, dto);
    return { data };
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reactivate a SUSPENDED shop back to APPROVED' })
  @ApiResponse({ status: 200, description: 'Shop reactivated' })
  @ApiResponse({ status: 409, description: 'Invalid state transition' })
  async reactivateShop(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReactivateShopDto,
  ): Promise<{ data: AdminShopDetailResult }> {
    const data = await this.adminShopReviewService.reactivateShop(admin.userId, id, dto);
    return { data };
  }
}
