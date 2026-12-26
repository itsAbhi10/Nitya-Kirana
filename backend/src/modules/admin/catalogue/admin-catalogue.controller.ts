import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ProductStatus } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../../../core/auth/decorators/current-user.decorator';
import { Roles } from '../../../core/auth/decorators/roles.decorator';
import { MAX_CSV_BYTES } from '../../../core/catalogue/csv-validator';
import { MAX_PRODUCT_IMAGE_BYTES } from '../../../core/media/product-image.service';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { AdminCatalogueService } from './admin-catalogue.service';
import {
  AdminCustomProductsQueryDto,
  AdminProductsQueryDto,
  CreateCategoryDto,
  CreateMasterProductDto,
  CsvImportQueryDto,
  UpdateCategoryDto,
  UpdateMasterProductDto,
} from './dto/admin-catalogue.dto';

const CSV_UPLOAD_LIMIT = MAX_CSV_BYTES + 1024 * 64;
const IMAGE_UPLOAD_LIMIT = MAX_PRODUCT_IMAGE_BYTES + 1024 * 64;

@ApiTags('Admin / Catalogue')
@ApiBearerAuth()
@Roles(ROLE_CODES.ADMIN)
@Controller('admin/catalogue')
export class AdminCatalogueController {
  constructor(private readonly service: AdminCatalogueService) {}

  @Get('categories')
  @ApiOperation({ summary: 'List full category tree (including inactive) with product counts' })
  async getCategoryTree() {
    return { data: await this.service.getCategoryTree() };
  }

  @Post('categories')
  @ApiOperation({ summary: 'Create a top-level category or sub-category (max depth 2)' })
  @ApiResponse({ status: 201, description: 'Category created' })
  async createCategory(@Body() dto: CreateCategoryDto) {
    return { data: await this.service.createCategory(dto) };
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: 'Update category name, description, sortOrder, or isActive' })
  async updateCategory(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return { data: await this.service.updateCategory(id, dto) };
  }

  @Post('categories/import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: CSV_UPLOAD_LIMIT },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiQuery({ name: 'dryRun', required: false, type: Boolean, example: true })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Import categories from CSV (dryRun=true by default)' })
  async importCategories(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query() query: CsvImportQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.importCategories(file, query.dryRun ?? true, user.userId) };
  }

  @Get('products')
  @ApiOperation({ summary: 'Search and filter master/custom products' })
  async listProducts(@Query() query: AdminProductsQueryDto) {
    return { data: await this.service.listProducts(query) };
  }

  @Post('products/import')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: CSV_UPLOAD_LIMIT },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiQuery({ name: 'dryRun', required: false, type: Boolean, example: true })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Import master products from CSV (dryRun=true by default)' })
  async importProducts(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query() query: CsvImportQueryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.importProducts(file, query.dryRun ?? true, user.userId) };
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Get product details' })
  async getProduct(@Param('id', new ParseUUIDPipe()) id: string) {
    return { data: await this.service.getProduct(id) };
  }

  @Post('products')
  @ApiOperation({ summary: 'Create a MASTER product' })
  async createProduct(@Body() dto: CreateMasterProductDto, @CurrentUser() user: AuthenticatedUser) {
    return { data: await this.service.createProduct(dto, user.userId) };
  }

  @Patch('products/:id')
  @ApiOperation({ summary: 'Update a product (resets taxVerified if HSN or GST changes)' })
  async updateProduct(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateMasterProductDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.updateProduct(id, dto, user.userId) };
  }

  @Post('products/:id/deactivate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Deactivate a product' })
  async deactivateProduct(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.setProductStatus(id, ProductStatus.INACTIVE, user.userId) };
  }

  @Post('products/:id/activate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Activate a product' })
  async activateProduct(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.setProductStatus(id, ProductStatus.ACTIVE, user.userId) };
  }

  @Put('products/:id/image')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: IMAGE_UPLOAD_LIMIT },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiOperation({ summary: 'Upload product image (JPG/PNG/WebP, max 2 MB -> WebP thumb & medium)' })
  async uploadProductImage(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.uploadProductImage(id, file, user.userId) };
  }

  @Post('products/:id/verify-tax')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark product tax details as verified (requires HSN and GST)' })
  async verifyTax(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.service.verifyTax(id, user.userId) };
  }

  @Get('custom-products')
  @ApiOperation({ summary: 'List shop custom products with owning shop details' })
  async listCustomProducts(@Query() query: AdminCustomProductsQueryDto) {
    return { data: await this.service.listCustomProducts(query) };
  }
}
