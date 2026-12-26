import { PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import { ShopDocumentType } from '@prisma/client';
import { FileValidationService, MAX_FILE_SIZE_BYTES } from './file-validation.service';

describe('FileValidationService (magic-byte inspection)', () => {
  const service = new FileValidationService();

  const makeMulterFile = (buffer: Buffer, originalname = 'doc.pdf'): Express.Multer.File =>
    ({
      fieldname: 'file',
      originalname,
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: buffer.length,
      buffer,
    }) as Express.Multer.File;

  it('accepts a valid PDF buffer and computes sha256', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
    const result = await service.validateAndPrepare(makeMulterFile(pdfBuffer, 'licence.pdf'));

    expect(result.mimeType).toBe('application/pdf');
    expect(result.extension).toBe('pdf');
    expect(result.sha256).toHaveLength(64);
  });

  it('accepts a valid PNG buffer', async () => {
    const pngBuffer = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      'base64',
    );
    const result = await service.validateAndPrepare(makeMulterFile(pngBuffer, 'photo.png'));

    expect(result.mimeType).toBe('image/png');
    expect(result.extension).toBe('png');
  });

  it('rejects a plain text or exe file spoofed as .pdf with 415 UNSUPPORTED_FILE_TYPE', async () => {
    const spoofedTxt = Buffer.from('This is plain text pretending to be a PDF');
    await expect(
      service.validateAndPrepare(makeMulterFile(spoofedTxt, 'fake.pdf')),
    ).rejects.toThrow(UnsupportedMediaTypeException);

    const exeHeader = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    await expect(
      service.validateAndPrepare(makeMulterFile(exeHeader, 'malware.pdf')),
    ).rejects.toThrow(UnsupportedMediaTypeException);
  });

  it('rejects files larger than 5 MB with 413 FILE_TOO_LARGE', async () => {
    const oversized = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1, 0x25);
    await expect(service.validateAndPrepare(makeMulterFile(oversized, 'huge.pdf'))).rejects.toThrow(
      PayloadTooLargeException,
    );
  });

  it('generates random UUID-based storage keys without client filenames', () => {
    const key = service.buildShopDocumentKey('shop-1', ShopDocumentType.FSSAI_LICENCE, 'pdf');
    expect(key).toMatch(/^shops\/shop-1\/fssai_licence\/[0-9a-f-]{36}\.pdf$/);
  });
});
