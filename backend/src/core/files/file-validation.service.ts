import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ShopDocumentType } from '@prisma/client';
import FileType from 'file-type';
import { createHash, randomUUID } from 'node:crypto';

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

export interface ValidatedFile {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  sha256: string;
  originalName: string;
}

@Injectable()
export class FileValidationService {
  async validateAndPrepare(file: Express.Multer.File | undefined): Promise<ValidatedFile> {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Document file is required',
      });
    }

    const sizeBytes = file.buffer.length;
    if (sizeBytes > MAX_FILE_SIZE_BYTES || file.size > MAX_FILE_SIZE_BYTES) {
      throw new PayloadTooLargeException({
        code: 'FILE_TOO_LARGE',
        message: 'File exceeds the maximum allowed size of 5 MB',
      });
    }

    let detected: Awaited<ReturnType<typeof FileType.fromBuffer>>;
    try {
      detected = await FileType.fromBuffer(file.buffer);
    } catch {
      detected = undefined;
    }

    if (!detected || !ALLOWED_MIME_TO_EXT[detected.mime]) {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_FILE_TYPE',
        message: 'Only PDF, JPG, and PNG files are allowed',
      });
    }

    const sha256 = createHash('sha256').update(file.buffer).digest('hex');

    return {
      buffer: file.buffer,
      mimeType: detected.mime,
      extension: ALLOWED_MIME_TO_EXT[detected.mime],
      sizeBytes,
      sha256,
      originalName: (file.originalname || 'document').slice(0, 255),
    };
  }

  buildShopDocumentKey(shopId: string, type: ShopDocumentType, extension: string): string {
    return `shops/${shopId}/${type.toLowerCase()}/${randomUUID()}.${extension}`;
  }
}
