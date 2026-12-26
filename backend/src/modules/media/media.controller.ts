import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { Public } from '../../core/auth/decorators/public.decorator';
import { ProductImageService } from '../../core/media/product-image.service';
import { PrismaService } from '../../prisma/prisma.service';

@ApiTags('Media')
@Controller('media')
export class MediaController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productImageService: ProductImageService,
  ) {}

  @Public()
  @Get('products/:productId/:size')
  @ApiOperation({ summary: 'Serve public re-encoded product WebP image (thumb or medium)' })
  @ApiParam({ name: 'productId', format: 'uuid' })
  @ApiParam({ name: 'size', enum: ['thumb', 'medium'] })
  @ApiResponse({ status: 200, description: 'WebP image stream' })
  @ApiResponse({ status: 304, description: 'Not modified' })
  @ApiResponse({ status: 404, description: 'Product or image not found' })
  async getProductImage(
    @Param('productId', new ParseUUIDPipe()) productId: string,
    @Param('size') size: string,
    @Headers('if-none-match') ifNoneMatch: string | undefined,
    @Res() res: Response,
  ) {
    if (size !== 'thumb' && size !== 'medium') {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Image size must be thumb or medium',
      });
    }

    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { imageKey: true, imageVersion: true },
    });

    if (!product || !product.imageKey || product.imageVersion <= 0) {
      throw new NotFoundException({
        code: 'IMAGE_NOT_FOUND',
        message: 'Product image not found',
      });
    }

    const etag = `"product-${productId}-v${product.imageVersion}-${size}"`;
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', etag);
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (ifNoneMatch && ifNoneMatch === etag) {
      res.status(HttpStatus.NOT_MODIFIED).send();
      return;
    }

    const stream = await this.productImageService.getImageStream(product.imageKey, size);
    res.setHeader('Content-Type', 'image/webp');
    stream.pipe(res);
  }
}
