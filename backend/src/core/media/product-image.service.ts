import {
  BadRequestException,
  Inject,
  Injectable,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import FileType from 'file-type';
import { Readable } from 'node:stream';
import sharp from 'sharp';
import { STORAGE_SERVICE, StorageService } from '../storage/storage.interface';

export const MAX_PRODUCT_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export type ProductImageSize = 'thumb' | 'medium';

const SIZE_PIXELS: Record<ProductImageSize, number> = {
  thumb: 200,
  medium: 800,
};

export interface StoredProductImageResult {
  imageKey: string;
  imageVersion: number;
}

@Injectable()
export class ProductImageService {
  constructor(@Inject(STORAGE_SERVICE) private readonly storage: StorageService) {}

  /**
   * Validates image magic bytes (JPG/PNG/WebP, max 2 MB) and re-encodes to
   * thumb (200 px) and medium (800 px) WebP files with metadata stripped.
   */
  async validateAndStore(
    productId: string,
    currentVersion: number,
    file: Express.Multer.File | undefined,
  ): Promise<StoredProductImageResult> {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Image file is required',
      });
    }

    if (file.buffer.length > MAX_PRODUCT_IMAGE_BYTES || file.size > MAX_PRODUCT_IMAGE_BYTES) {
      throw new PayloadTooLargeException({
        code: 'FILE_TOO_LARGE',
        message: 'Product image exceeds the maximum allowed size of 2 MB',
      });
    }

    let detected: Awaited<ReturnType<typeof FileType.fromBuffer>>;
    try {
      detected = await FileType.fromBuffer(file.buffer);
    } catch {
      detected = undefined;
    }

    if (!detected || !ALLOWED_IMAGE_MIMES.has(detected.mime)) {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_FILE_TYPE',
        message: 'Only JPG, PNG, and WebP images are allowed',
      });
    }

    const nextVersion = currentVersion + 1;
    const basePrefix = `products/${productId}/${nextVersion}`;

    const [thumbBuffer, mediumBuffer] = await Promise.all([
      this.encodeWebp(file.buffer, SIZE_PIXELS.thumb),
      this.encodeWebp(file.buffer, SIZE_PIXELS.medium),
    ]);

    await Promise.all([
      this.storage.put(`${basePrefix}/thumb.webp`, thumbBuffer, 'image/webp'),
      this.storage.put(`${basePrefix}/medium.webp`, mediumBuffer, 'image/webp'),
    ]);

    return {
      imageKey: basePrefix,
      imageVersion: nextVersion,
    };
  }

  async getImageStream(imageKey: string, size: ProductImageSize): Promise<Readable> {
    const key = `${imageKey}/${size}.webp`;
    const exists = await this.storage.exists(key);
    if (!exists) {
      throw new BadRequestException({
        code: 'IMAGE_NOT_FOUND',
        message: 'Product image not found',
      });
    }
    return this.storage.getStream(key);
  }

  private async encodeWebp(input: Buffer, maxLongSide: number): Promise<Buffer> {
    // sharp strips EXIF/metadata by default when re-encoding without keepMetadata()
    return sharp(input)
      .rotate()
      .resize({
        width: maxLongSide,
        height: maxLongSide,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer();
  }
}
