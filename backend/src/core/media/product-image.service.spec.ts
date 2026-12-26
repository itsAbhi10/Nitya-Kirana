import { PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import sharp from 'sharp';
import { StorageService } from '../storage/storage.interface';
import { MAX_PRODUCT_IMAGE_BYTES, ProductImageService } from './product-image.service';

describe('ProductImageService', () => {
  const putMock = jest.fn<Promise<void>, [string, Buffer, string]>();
  const storageStub = {
    put: putMock,
    getStream: jest.fn(),
    exists: jest.fn(),
    delete: jest.fn(),
  } as unknown as StorageService;

  const service = new ProductImageService(storageStub);

  beforeEach(() => {
    putMock.mockReset();
  });

  it('rejects a renamed .exe with 415 UNSUPPORTED_FILE_TYPE', async () => {
    const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const file = {
      buffer: exeHeader,
      size: exeHeader.length,
      originalname: 'malware.png',
      mimetype: 'image/png',
    } as Express.Multer.File;

    await expect(service.validateAndStore('prod-1', 0, file)).rejects.toThrow(
      UnsupportedMediaTypeException,
    );
  });

  it('rejects files larger than 2 MB with 413 FILE_TOO_LARGE', async () => {
    const big = Buffer.alloc(MAX_PRODUCT_IMAGE_BYTES + 10, 0);
    const file = {
      buffer: big,
      size: big.length,
      originalname: 'big.png',
      mimetype: 'image/png',
    } as Express.Multer.File;

    await expect(service.validateAndStore('prod-1', 0, file)).rejects.toThrow(
      PayloadTooLargeException,
    );
  });

  it('re-encodes a valid PNG into thumb (200 px) and medium (800 px) WebP files', async () => {
    const pngBuffer = await sharp({
      create: {
        width: 1200,
        height: 600,
        channels: 3,
        background: { r: 22, g: 163, b: 74 },
      },
    })
      .png()
      .toBuffer();

    const file = {
      buffer: pngBuffer,
      size: pngBuffer.length,
      originalname: 'atta.png',
      mimetype: 'image/png',
    } as Express.Multer.File;

    const result = await service.validateAndStore('prod-1', 0, file);

    expect(result).toEqual({ imageKey: 'products/prod-1/1', imageVersion: 1 });
    expect(putMock).toHaveBeenCalledTimes(2);
    expect(putMock.mock.calls[0][0]).toBe('products/prod-1/1/thumb.webp');
    expect(putMock.mock.calls[1][0]).toBe('products/prod-1/1/medium.webp');

    const thumbMeta = await sharp(putMock.mock.calls[0][1]).metadata();
    const mediumMeta = await sharp(putMock.mock.calls[1][1]).metadata();
    expect(thumbMeta.format).toBe('webp');
    expect(thumbMeta.width).toBe(200);
    expect(mediumMeta.format).toBe('webp');
    expect(mediumMeta.width).toBe(800);
  });
});
