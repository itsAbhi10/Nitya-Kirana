import { BadRequestException, Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, ShopDocumentType, ShopReviewAction, ShopStatus } from '@prisma/client';
import { Readable } from 'node:stream';
import { maskPhone } from '../../../common/utils/phone.util';
import { formatUtcDateOnly } from '../../../core/shop/licence.validator';
import {
  assertCanApprove,
  assertCanReactivate,
  assertCanReject,
  assertCanSuspend,
} from '../../../core/shop/shop-state-machine';
import { STORAGE_SERVICE, StorageService } from '../../../core/storage/storage.interface';
import { PrismaService } from '../../../prisma/prisma.service';
import { ApproveShopDto } from './dto/approve-shop.dto';
import { ListShopsQueryDto } from './dto/list-shops-query.dto';
import { ReactivateShopDto } from './dto/reactivate-shop.dto';
import { RejectShopDto } from './dto/reject-shop.dto';
import { SuspendShopDto } from './dto/suspend-shop.dto';

export interface AdminShopListItem {
  id: string;
  name: string;
  city: string;
  state: string;
  pincode: string;
  fssaiNumber: string;
  status: ShopStatus;
  submittedAt: Date | null;
  owner: {
    id: string;
    ownerName: string;
    phone: string;
  };
}

export interface AdminShopListResult {
  items: AdminShopListItem[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface AdminShopDetailResult {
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
  rejectionReason: string | null;
  suspensionReason: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  reviewedByUserId: string | null;
  createdAt: Date;
  owner: {
    id: string;
    ownerName: string;
    phone: string;
    email: string | null;
  };
  documents: Array<{
    id: string;
    type: ShopDocumentType;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
    uploadedAt: Date;
    isCurrent: boolean;
  }>;
  reviewEvents: Array<{
    id: string;
    action: ShopReviewAction;
    reason: string | null;
    shopActVerified: boolean;
    fssaiVerified: boolean;
    adminUserId: string;
    adminDisplayName: string;
    createdAt: Date;
  }>;
}

export interface AdminDownloadedDocument {
  stream: Readable;
  mimeType: string;
  originalName: string;
  sizeBytes: number;
}

@Injectable()
export class AdminShopReviewService {
  private readonly logger = new Logger(AdminShopReviewService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_SERVICE) private readonly storageService: StorageService,
  ) {}

  async listShops(query: ListShopsQueryDto): Promise<AdminShopListResult> {
    const where: Prisma.ShopWhereInput = {
      status: query.status,
    };

    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { fssaiNumber: { contains: query.search } },
        { owner: { phone: { contains: query.search } } },
      ];
    }

    const skip = (query.page - 1) * query.limit;

    const [total, shops] = await Promise.all([
      this.prisma.shop.count({ where }),
      this.prisma.shop.findMany({
        where,
        skip,
        take: query.limit,
        orderBy: [{ submittedAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
        include: {
          owner: {
            select: {
              id: true,
              phone: true,
              shopkeeperProfile: {
                select: { ownerName: true },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: shops.map((shop) => ({
        id: shop.id,
        name: shop.name,
        city: shop.city,
        state: shop.state,
        pincode: shop.pincode,
        fssaiNumber: shop.fssaiNumber,
        status: shop.status,
        submittedAt: shop.submittedAt,
        owner: {
          id: shop.owner.id,
          ownerName: shop.owner.shopkeeperProfile?.ownerName ?? 'Unknown',
          phone: maskPhone(shop.owner.phone),
        },
      })),
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getShopDetail(shopId: string): Promise<AdminShopDetailResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
      include: {
        owner: {
          select: {
            id: true,
            phone: true,
            shopkeeperProfile: {
              select: { ownerName: true, email: true },
            },
          },
        },
        documents: {
          where: { isCurrent: true },
          orderBy: { uploadedAt: 'desc' },
        },
        reviewEvents: {
          orderBy: { createdAt: 'desc' },
          include: {
            admin: {
              select: { phone: true },
            },
          },
        },
      },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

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
      rejectionReason: shop.rejectionReason,
      suspensionReason: shop.suspensionReason,
      submittedAt: shop.submittedAt,
      reviewedAt: shop.reviewedAt,
      reviewedByUserId: shop.reviewedByUserId,
      createdAt: shop.createdAt,
      owner: {
        id: shop.owner.id,
        ownerName: shop.owner.shopkeeperProfile?.ownerName ?? 'Unknown',
        phone: shop.owner.phone,
        email: shop.owner.shopkeeperProfile?.email ?? null,
      },
      documents: shop.documents.map((doc) => ({
        id: doc.id,
        type: doc.type,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        sha256: doc.sha256,
        uploadedAt: doc.uploadedAt,
        isCurrent: doc.isCurrent,
      })),
      reviewEvents: shop.reviewEvents.map((ev) => ({
        id: ev.id,
        action: ev.action,
        reason: ev.reason,
        shopActVerified: ev.shopActVerified,
        fssaiVerified: ev.fssaiVerified,
        adminUserId: ev.adminUserId,
        adminDisplayName: `Admin (${maskPhone(ev.admin.phone)})`,
        createdAt: ev.createdAt,
      })),
    };
  }

  async downloadDocument(
    adminUserId: string,
    shopId: string,
    documentId: string,
  ): Promise<AdminDownloadedDocument> {
    const doc = await this.prisma.shopDocument.findFirst({
      where: {
        id: documentId,
        shopId,
      },
    });

    if (!doc) {
      throw new NotFoundException({
        code: 'DOCUMENT_NOT_FOUND',
        message: 'Document not found',
      });
    }

    const stream = await this.storageService.getStream(doc.storageKey);

    this.logger.log({
      event: 'admin_document_download',
      adminUserId,
      shopId,
      documentId,
      documentType: doc.type,
    });

    return {
      stream,
      mimeType: doc.mimeType,
      originalName: doc.originalName,
      sizeBytes: doc.sizeBytes,
    };
  }

  async approveShop(
    adminUserId: string,
    shopId: string,
    dto: ApproveShopDto,
  ): Promise<AdminShopDetailResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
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

    const nextStatus = assertCanApprove(shop.status);

    const hasShopAct = shop.documents.some((d) => d.type === ShopDocumentType.SHOP_ACT_LICENCE);
    const hasFssai = shop.documents.some((d) => d.type === ShopDocumentType.FSSAI_LICENCE);
    if (!hasShopAct || !hasFssai) {
      throw new BadRequestException({
        code: 'DOCUMENTS_INCOMPLETE',
        message: 'Both current Shop Act and FSSAI documents are required for approval',
      });
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: shop.id },
        data: {
          status: nextStatus,
          rejectionReason: null,
          reviewedAt: now,
          reviewedByUserId: adminUserId,
        },
      });

      await tx.shopReviewEvent.create({
        data: {
          shopId: shop.id,
          adminUserId,
          action: ShopReviewAction.APPROVED,
          reason: dto.note ?? null,
          shopActVerified: dto.shopActVerified,
          fssaiVerified: dto.fssaiVerified,
        },
      });
    });

    return this.getShopDetail(shopId);
  }

  async rejectShop(
    adminUserId: string,
    shopId: string,
    dto: RejectShopDto,
  ): Promise<AdminShopDetailResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    const nextStatus = assertCanReject(shop.status);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: shop.id },
        data: {
          status: nextStatus,
          rejectionReason: dto.reason,
          reviewedAt: now,
          reviewedByUserId: adminUserId,
        },
      });

      await tx.shopReviewEvent.create({
        data: {
          shopId: shop.id,
          adminUserId,
          action: ShopReviewAction.REJECTED,
          reason: dto.reason,
          shopActVerified: dto.shopActVerified ?? false,
          fssaiVerified: dto.fssaiVerified ?? false,
        },
      });
    });

    return this.getShopDetail(shopId);
  }

  async suspendShop(
    adminUserId: string,
    shopId: string,
    dto: SuspendShopDto,
  ): Promise<AdminShopDetailResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    const nextStatus = assertCanSuspend(shop.status);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: shop.id },
        data: {
          status: nextStatus,
          suspensionReason: dto.reason,
          reviewedAt: now,
          reviewedByUserId: adminUserId,
        },
      });

      await tx.shopReviewEvent.create({
        data: {
          shopId: shop.id,
          adminUserId,
          action: ShopReviewAction.SUSPENDED,
          reason: dto.reason,
          shopActVerified: true,
          fssaiVerified: true,
        },
      });
    });

    return this.getShopDetail(shopId);
  }

  async reactivateShop(
    adminUserId: string,
    shopId: string,
    dto: ReactivateShopDto,
  ): Promise<AdminShopDetailResult> {
    const shop = await this.prisma.shop.findUnique({
      where: { id: shopId },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }

    const nextStatus = assertCanReactivate(shop.status);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: shop.id },
        data: {
          status: nextStatus,
          suspensionReason: null,
          reviewedAt: now,
          reviewedByUserId: adminUserId,
        },
      });

      await tx.shopReviewEvent.create({
        data: {
          shopId: shop.id,
          adminUserId,
          action: ShopReviewAction.REACTIVATED,
          reason: dto.note ?? null,
          shopActVerified: true,
          fssaiVerified: true,
        },
      });
    });

    return this.getShopDetail(shopId);
  }
}
