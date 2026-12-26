import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ShopDocumentType, ShopStatus } from '@prisma/client';
import { Readable } from 'node:stream';
import { FileValidationService } from '../../../core/files/file-validation.service';
import { formatUtcDateOnly, parseIsoDateToUtcMidnight } from '../../../core/shop/licence.validator';
import {
  assertCanEditOrUpload,
  assertCanResubmit,
  nextStatusAfterDocumentUpload,
} from '../../../core/shop/shop-state-machine';
import { STORAGE_SERVICE, StorageService } from '../../../core/storage/storage.interface';
import { PrismaService } from '../../../prisma/prisma.service';
import { UpdateShopDto } from './dto/update-shop.dto';

export interface ShopDocumentSummary {
  type: ShopDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: Date;
  isCurrent: boolean;
}

export interface ShopDetailsResult {
  id: string;
  name: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  shopActLicenceNumber: string;
  shopActExpiryDate: string | null;
  fssaiNumber: string;
  fssaiExpiryDate: string | null;
  status: ShopStatus;
  deliveryTimeInfo: string | null;
  rejectionReason: string | null;
  suspensionReason: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  documents: ShopDocumentSummary[];
}

export interface DownloadedDocument {
  stream: Readable;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
}

@Injectable()
export class ShopkeeperShopService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fileValidationService: FileValidationService,
    @Inject(STORAGE_SERVICE) private readonly storageService: StorageService,
  ) {}

  async getMyShop(ownerUserId: string): Promise<ShopDetailsResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
      include: {
        documents: {
          where: { isCurrent: true },
          orderBy: { uploadedAt: 'desc' },
        },
      },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    return this.toShopDetails(shop, shop.documents);
  }

  async uploadDocument(
    ownerUserId: string,
    type: ShopDocumentType,
    file: Express.Multer.File | undefined,
  ): Promise<ShopDetailsResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    assertCanEditOrUpload(shop.status);

    const validated = await this.fileValidationService.validateAndPrepare(file);
    const storageKey = this.fileValidationService.buildShopDocumentKey(
      shop.id,
      type,
      validated.extension,
    );

    await this.storageService.put(storageKey, validated.buffer, validated.mimeType);

    try {
      const now = new Date();
      const result = await this.prisma.$transaction(async (tx) => {
        await tx.shopDocument.updateMany({
          where: {
            shopId: shop.id,
            type,
            isCurrent: true,
          },
          data: {
            isCurrent: false,
          },
        });

        await tx.shopDocument.create({
          data: {
            shopId: shop.id,
            type,
            storageKey,
            originalName: validated.originalName,
            mimeType: validated.mimeType,
            sizeBytes: validated.sizeBytes,
            sha256: validated.sha256,
            isCurrent: true,
            uploadedAt: now,
          },
        });

        const currentDocs = await tx.shopDocument.findMany({
          where: { shopId: shop.id, isCurrent: true },
          orderBy: { uploadedAt: 'desc' },
        });

        const hasShopAct = currentDocs.some((d) => d.type === ShopDocumentType.SHOP_ACT_LICENCE);
        const hasFssai = currentDocs.some((d) => d.type === ShopDocumentType.FSSAI_LICENCE);
        const nextStatus = nextStatusAfterDocumentUpload(shop.status, hasShopAct && hasFssai);

        const updatedShop = await tx.shop.update({
          where: { id: shop.id },
          data: {
            status: nextStatus,
            ...(nextStatus === ShopStatus.PENDING_REVIEW &&
            shop.status === ShopStatus.PENDING_DOCUMENTS
              ? { submittedAt: now }
              : {}),
          },
        });

        return { updatedShop, currentDocs };
      });

      return this.toShopDetails(result.updatedShop, result.currentDocs);
    } catch (error) {
      await this.storageService.delete(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async updateMyShop(ownerUserId: string, dto: UpdateShopDto): Promise<ShopDetailsResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    assertCanEditOrUpload(shop.status);

    try {
      const updated = await this.prisma.shop.update({
        where: { id: shop.id },
        data: {
          ...(dto.shopName !== undefined ? { name: dto.shopName } : {}),
          ...(dto.addressLine !== undefined ? { addressLine: dto.addressLine } : {}),
          ...(dto.city !== undefined ? { city: dto.city } : {}),
          ...(dto.state !== undefined ? { state: dto.state } : {}),
          ...(dto.pincode !== undefined ? { pincode: dto.pincode } : {}),
          ...(dto.shopActLicenceNumber !== undefined
            ? { shopActLicenceNumber: dto.shopActLicenceNumber }
            : {}),
          ...(dto.shopActExpiryDate !== undefined
            ? {
                shopActExpiryDate: dto.shopActExpiryDate
                  ? parseIsoDateToUtcMidnight(dto.shopActExpiryDate)
                  : null,
              }
            : {}),
          ...(dto.fssaiNumber !== undefined ? { fssaiNumber: dto.fssaiNumber } : {}),
          ...(dto.fssaiExpiryDate !== undefined
            ? { fssaiExpiryDate: parseIsoDateToUtcMidnight(dto.fssaiExpiryDate) }
            : {}),
        },
        include: {
          documents: {
            where: { isCurrent: true },
            orderBy: { uploadedAt: 'desc' },
          },
        },
      });

      return this.toShopDetails(updated, updated.documents);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(',') : '';
        if (target.includes('fssai')) {
          throw new ConflictException({
            code: 'FSSAI_ALREADY_REGISTERED',
            message: 'FSSAI number is already registered',
          });
        }
        throw new ConflictException({
          code: 'SHOP_ACT_ALREADY_REGISTERED',
          message: 'Shop Act licence number is already registered in this state',
        });
      }
      throw error;
    }
  }

  async resubmit(ownerUserId: string): Promise<ShopDetailsResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
      include: {
        documents: {
          where: { isCurrent: true },
        },
      },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    const nextStatus = assertCanResubmit(shop.status);

    const hasShopAct = shop.documents.some((d) => d.type === ShopDocumentType.SHOP_ACT_LICENCE);
    const hasFssai = shop.documents.some((d) => d.type === ShopDocumentType.FSSAI_LICENCE);

    if (!hasShopAct || !hasFssai) {
      throw new BadRequestException({
        code: 'DOCUMENTS_INCOMPLETE',
        message: 'Both Shop Act and FSSAI documents are required before resubmitting',
      });
    }

    const updated = await this.prisma.shop.update({
      where: { id: shop.id },
      data: {
        status: nextStatus,
        rejectionReason: null,
        submittedAt: new Date(),
      },
      include: {
        documents: {
          where: { isCurrent: true },
          orderBy: { uploadedAt: 'desc' },
        },
      },
    });

    return this.toShopDetails(updated, updated.documents);
  }

  async downloadMyDocument(
    ownerUserId: string,
    type: ShopDocumentType,
  ): Promise<DownloadedDocument> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
      select: { id: true },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    const doc = await this.prisma.shopDocument.findFirst({
      where: {
        shopId: shop.id,
        type,
        isCurrent: true,
      },
    });

    if (!doc) {
      throw new NotFoundException({
        code: 'DOCUMENT_NOT_FOUND',
        message: 'Document not found',
      });
    }

    const stream = await this.storageService.getStream(doc.storageKey);

    return {
      stream,
      mimeType: doc.mimeType,
      originalName: doc.originalName,
      sizeBytes: doc.sizeBytes,
    };
  }

  async getDeliverySettings(ownerUserId: string): Promise<{ deliveryTimeInfo: string | null }> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
      select: { deliveryTimeInfo: true },
    });
    if (!shop) {
      throw new NotFoundException({ code: 'SHOP_NOT_FOUND', message: 'Shop not found' });
    }
    return { deliveryTimeInfo: shop.deliveryTimeInfo };
  }

  async updateDeliverySettings(
    ownerUserId: string,
    deliveryTimeInfo: string | null,
  ): Promise<{ deliveryTimeInfo: string | null }> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId },
      select: { id: true },
    });
    if (!shop) {
      throw new NotFoundException({ code: 'SHOP_NOT_FOUND', message: 'Shop not found' });
    }
    const trimmed = deliveryTimeInfo !== null ? deliveryTimeInfo.trim() : null;
    const normalized = trimmed && trimmed.length > 0 ? trimmed : null;
    const updated = await this.prisma.shop.update({
      where: { id: shop.id },
      data: { deliveryTimeInfo: normalized },
      select: { deliveryTimeInfo: true },
    });
    return { deliveryTimeInfo: updated.deliveryTimeInfo };
  }

  private toShopDetails(
    shop: {
      id: string;
      name: string;
      addressLine: string;
      city: string;
      state: string;
      pincode: string;
      shopActLicenceNumber: string;
      shopActExpiryDate: Date | null;
      fssaiNumber: string;
      fssaiExpiryDate: Date;
      status: ShopStatus;
      deliveryTimeInfo: string | null;
      rejectionReason: string | null;
      suspensionReason: string | null;
      submittedAt: Date | null;
      reviewedAt: Date | null;
    },
    documents: Array<{
      type: ShopDocumentType;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      uploadedAt: Date;
      isCurrent: boolean;
    }>,
  ): ShopDetailsResult {
    return {
      id: shop.id,
      name: shop.name,
      addressLine: shop.addressLine,
      city: shop.city,
      state: shop.state,
      pincode: shop.pincode,
      shopActLicenceNumber: shop.shopActLicenceNumber,
      shopActExpiryDate: formatUtcDateOnly(shop.shopActExpiryDate),
      fssaiNumber: shop.fssaiNumber,
      fssaiExpiryDate: formatUtcDateOnly(shop.fssaiExpiryDate),
      status: shop.status,
      deliveryTimeInfo: shop.deliveryTimeInfo,
      rejectionReason: shop.rejectionReason,
      suspensionReason: shop.suspensionReason,
      submittedAt: shop.submittedAt,
      reviewedAt: shop.reviewedAt,
      documents: documents.map((d) => ({
        type: d.type,
        originalName: d.originalName,
        mimeType: d.mimeType,
        sizeBytes: d.sizeBytes,
        uploadedAt: d.uploadedAt,
        isCurrent: d.isCurrent,
      })),
    };
  }
}
