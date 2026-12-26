import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ShopDocumentType, ShopStatus, UserStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { maskPhone, normalizeIndianPhone } from '../../../common/utils/phone.util';
import { AuthSessionService, LoginMeta } from '../../../core/auth/auth-session.service';
import { OTP_VERIFIER, OtpVerifier } from '../../../core/auth/interfaces/otp-verifier.interface';
import { PasswordService } from '../../../core/auth/password.service';
import { ROLE_CODES } from '../../../core/roles/role.constants';
import { RolesService } from '../../../core/roles/roles.service';
import { FileValidationService, ValidatedFile } from '../../../core/files/file-validation.service';
import { parseIsoDateToUtcMidnight } from '../../../core/shop/licence.validator';
import { STORAGE_SERVICE, StorageService } from '../../../core/storage/storage.interface';
import { PrismaService } from '../../../prisma/prisma.service';
import { LoginShopkeeperDto } from './dto/login-shopkeeper.dto';
import { RegisterShopkeeperDto } from './dto/register-shopkeeper.dto';

export interface RegisterShopkeeperFiles {
  shopActDocument?: Express.Multer.File;
  fssaiDocument?: Express.Multer.File;
}

export interface RegisterShopkeeperResult {
  message: string;
  shopStatus: ShopStatus;
}

export interface ShopkeeperSessionResult {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  shopkeeper: {
    id: string;
    ownerName: string;
    phone: string;
    email: string | null;
    role: {
      code: string;
      name: string;
    };
  };
  shop: {
    id: string;
    name: string;
    status: ShopStatus;
    rejectionReason?: string;
    suspensionReason?: string;
  };
}

@Injectable()
export class ShopkeeperAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordService: PasswordService,
    private readonly authSessionService: AuthSessionService,
    private readonly fileValidationService: FileValidationService,
    private readonly rolesService: RolesService,
    @Inject(STORAGE_SERVICE) private readonly storageService: StorageService,
    @Inject(OTP_VERIFIER) private readonly otpVerifier: OtpVerifier,
  ) {}

  async register(
    dto: RegisterShopkeeperDto,
    files: RegisterShopkeeperFiles,
  ): Promise<RegisterShopkeeperResult> {
    const normalizedPhone = normalizeIndianPhone(dto.phone);
    if (!normalizedPhone) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'Invalid Indian mobile number',
      });
    }

    await this.otpVerifier.verifyIfRequired({ phone: normalizedPhone, purpose: 'register' });

    // Validate uploaded files before touching DB or disk
    const docsToStore: Array<{ type: ShopDocumentType; validated: ValidatedFile }> = [];
    if (files.shopActDocument) {
      docsToStore.push({
        type: ShopDocumentType.SHOP_ACT_LICENCE,
        validated: await this.fileValidationService.validateAndPrepare(files.shopActDocument),
      });
    }
    if (files.fssaiDocument) {
      docsToStore.push({
        type: ShopDocumentType.FSSAI_LICENCE,
        validated: await this.fileValidationService.validateAndPrepare(files.fssaiDocument),
      });
    }

    // Pre-check uniqueness before writing files to disk
    const existingPhone = await this.prisma.user.findUnique({
      where: { phone: normalizedPhone },
      select: { id: true },
    });
    if (existingPhone) {
      throw new ConflictException({
        code: 'PHONE_ALREADY_REGISTERED',
        message: 'Phone number is already registered',
      });
    }

    const existingFssai = await this.prisma.shop.findUnique({
      where: { fssaiNumber: dto.fssaiNumber },
      select: { id: true },
    });
    if (existingFssai) {
      throw new ConflictException({
        code: 'FSSAI_ALREADY_REGISTERED',
        message: 'FSSAI number is already registered',
      });
    }

    const existingShopAct = await this.prisma.shop.findUnique({
      where: {
        state_shopActLicenceNumber: {
          state: dto.state,
          shopActLicenceNumber: dto.shopActLicenceNumber,
        },
      },
      select: { id: true },
    });
    if (existingShopAct) {
      throw new ConflictException({
        code: 'SHOP_ACT_ALREADY_REGISTERED',
        message: 'Shop Act licence number is already registered in this state',
      });
    }

    const shopId = randomUUID();
    const passwordHash = await this.passwordService.hashPassword(dto.password);
    const shopkeeperRoleId = this.rolesService.getIdByCode(ROLE_CODES.SHOPKEEPER);
    const hasBothDocuments = Boolean(files.shopActDocument && files.fssaiDocument);
    const initialStatus = hasBothDocuments
      ? ShopStatus.PENDING_REVIEW
      : ShopStatus.PENDING_DOCUMENTS;
    const now = new Date();

    const writtenKeys: string[] = [];
    const preparedDocuments: Array<{
      type: ShopDocumentType;
      storageKey: string;
      validated: ValidatedFile;
    }> = [];

    try {
      for (const doc of docsToStore) {
        const storageKey = this.fileValidationService.buildShopDocumentKey(
          shopId,
          doc.type,
          doc.validated.extension,
        );
        await this.storageService.put(storageKey, doc.validated.buffer, doc.validated.mimeType);
        writtenKeys.push(storageKey);
        preparedDocuments.push({
          type: doc.type,
          storageKey,
          validated: doc.validated,
        });
      }

      await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            phone: normalizedPhone,
            passwordHash,
            roleId: shopkeeperRoleId,
            status: UserStatus.ACTIVE,
          },
        });

        await tx.shopkeeperProfile.create({
          data: {
            userId: user.id,
            roleId: shopkeeperRoleId,
            ownerName: dto.ownerName,
            email: dto.email ?? null,
          },
        });

        await tx.shop.create({
          data: {
            id: shopId,
            ownerUserId: user.id,
            name: dto.shopName,
            addressLine: dto.addressLine,
            city: dto.city,
            state: dto.state,
            pincode: dto.pincode,
            shopActLicenceNumber: dto.shopActLicenceNumber,
            shopActExpiryDate: dto.shopActExpiryDate
              ? parseIsoDateToUtcMidnight(dto.shopActExpiryDate)
              : null,
            fssaiNumber: dto.fssaiNumber,
            fssaiExpiryDate: parseIsoDateToUtcMidnight(dto.fssaiExpiryDate),
            status: initialStatus,
            submittedAt: hasBothDocuments ? now : null,
          },
        });

        if (preparedDocuments.length > 0) {
          await tx.shopDocument.createMany({
            data: preparedDocuments.map((doc) => ({
              shopId,
              type: doc.type,
              storageKey: doc.storageKey,
              originalName: doc.validated.originalName,
              mimeType: doc.validated.mimeType,
              sizeBytes: doc.validated.sizeBytes,
              sha256: doc.validated.sha256,
              isCurrent: true,
              uploadedAt: now,
            })),
          });
        }
      });

      return {
        message: 'Registered. Please log in.',
        shopStatus: initialStatus,
      };
    } catch (error) {
      for (const key of writtenKeys) {
        await this.storageService.delete(key).catch(() => undefined);
      }

      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(',') : '';
        if (target.includes('fssai')) {
          throw new ConflictException({
            code: 'FSSAI_ALREADY_REGISTERED',
            message: 'FSSAI number is already registered',
          });
        }
        if (target.includes('shop_act')) {
          throw new ConflictException({
            code: 'SHOP_ACT_ALREADY_REGISTERED',
            message: 'Shop Act licence number is already registered in this state',
          });
        }
        if (target.includes('email')) {
          throw new ConflictException({
            code: 'EMAIL_ALREADY_IN_USE',
            message: 'Email address is already in use',
          });
        }
        throw new ConflictException({
          code: 'PHONE_ALREADY_REGISTERED',
          message: 'Phone number is already registered',
        });
      }
      throw error;
    }
  }

  async login(dto: LoginShopkeeperDto, meta: LoginMeta): Promise<ShopkeeperSessionResult> {
    const issued = await this.authSessionService.loginWithPhone({
      phone: dto.phone,
      password: dto.password,
      expectedRole: ROLE_CODES.SHOPKEEPER,
      meta,
    });

    return this.buildSessionResponse(issued.user.id, issued.user.phone, issued.user.role, issued);
  }

  async refresh(refreshToken: string, meta: LoginMeta): Promise<ShopkeeperSessionResult> {
    const issued = await this.authSessionService.refreshSession({
      refreshToken,
      expectedRole: ROLE_CODES.SHOPKEEPER,
      meta,
    });

    return this.buildSessionResponse(issued.user.id, issued.user.phone, issued.user.role, issued);
  }

  async logout(userId: string, refreshToken: string): Promise<void> {
    await this.authSessionService.logoutSession(userId, refreshToken);
  }

  private async buildSessionResponse(
    userId: string,
    phone: string,
    role: { code: string; name: string },
    issued: { accessToken: string; refreshToken: string; expiresIn: number },
  ): Promise<ShopkeeperSessionResult> {
    const [profile, shop] = await Promise.all([
      this.prisma.shopkeeperProfile.findUnique({ where: { userId } }),
      this.prisma.shop.findUnique({ where: { ownerUserId: userId } }),
    ]);

    if (!profile || !shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shopkeeper profile or shop not found',
      });
    }

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      expiresIn: issued.expiresIn,
      shopkeeper: {
        id: userId,
        ownerName: profile.ownerName,
        phone: maskPhone(phone),
        email: profile.email,
        role: {
          code: role.code,
          name: role.name,
        },
      },
      shop: {
        id: shop.id,
        name: shop.name,
        status: shop.status,
        ...(shop.status === ShopStatus.REJECTED && shop.rejectionReason
          ? { rejectionReason: shop.rejectionReason }
          : {}),
        ...(shop.status === ShopStatus.SUSPENDED && shop.suspensionReason
          ? { suspensionReason: shop.suspensionReason }
          : {}),
      },
    };
  }
}
