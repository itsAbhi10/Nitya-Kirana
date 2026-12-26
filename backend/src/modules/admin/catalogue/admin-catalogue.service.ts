import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProductSource, ProductStatus } from '@prisma/client';
import {
  assertCategoryDepthAllowed,
  buildProductImageUrls,
  escapeLikePattern,
  shouldResetTaxVerified,
} from '../../../core/catalogue/catalogue-rules';
import { CsvImporterService, ImportReport } from '../../../core/catalogue/csv-importer.service';
import { formatPackLabel } from '../../../core/catalogue/pack-label';
import { ProductImageService } from '../../../core/media/product-image.service';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  AdminCustomProductsQueryDto,
  AdminProductsQueryDto,
  CreateCategoryDto,
  CreateMasterProductDto,
  UpdateCategoryDto,
  UpdateMasterProductDto,
} from './dto/admin-catalogue.dto';

@Injectable()
export class AdminCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly csvImporter: CsvImporterService,
    private readonly productImageService: ProductImageService,
  ) {}

  async getCategoryTree() {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        _count: {
          select: { products: true },
        },
      },
    });

    const childrenByParent = new Map<string, typeof categories>();
    const topLevel: typeof categories = [];

    for (const cat of categories) {
      if (cat.parentId === null) {
        topLevel.push(cat);
      } else {
        const list = childrenByParent.get(cat.parentId) ?? [];
        list.push(cat);
        childrenByParent.set(cat.parentId, list);
      }
    }

    return topLevel.map((parent) => {
      const children = (childrenByParent.get(parent.id) ?? []).map((child) => ({
        id: child.id,
        code: child.code,
        name: child.name,
        description: child.description,
        parentId: child.parentId,
        sortOrder: child.sortOrder,
        isActive: child.isActive,
        productCount: child._count.products,
        createdAt: child.createdAt,
        updatedAt: child.updatedAt,
      }));
      const childrenProductCount = children.reduce((sum, c) => sum + c.productCount, 0);

      return {
        id: parent.id,
        code: parent.code,
        name: parent.name,
        description: parent.description,
        parentId: parent.parentId,
        sortOrder: parent.sortOrder,
        isActive: parent.isActive,
        productCount: parent._count.products + childrenProductCount,
        directProductCount: parent._count.products,
        createdAt: parent.createdAt,
        updatedAt: parent.updatedAt,
        children,
      };
    });
  }

  async createCategory(dto: CreateCategoryDto) {
    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({
        where: { id: dto.parentId },
        select: { id: true, parentId: true },
      });
      if (!parent) {
        throw new NotFoundException({
          code: 'CATEGORY_NOT_FOUND',
          message: 'Parent category not found',
        });
      }
      assertCategoryDepthAllowed(parent);
    }

    try {
      return await this.prisma.category.create({
        data: {
          code: dto.code ?? null,
          name: dto.name.trim(),
          description: dto.description?.trim() ?? null,
          parentId: dto.parentId ?? null,
          sortOrder: dto.sortOrder ?? 0,
        },
      });
    } catch (err) {
      this.handleCategoryPrismaError(err);
    }
  }

  async updateCategory(id: string, dto: UpdateCategoryDto) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Category not found',
      });
    }

    try {
      return await this.prisma.category.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() ?? null }
            : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
    } catch (err) {
      this.handleCategoryPrismaError(err);
    }
  }

  async importCategories(
    file: Express.Multer.File | undefined,
    dryRun: boolean,
    adminUserId: string,
  ): Promise<ImportReport> {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'CSV file is required',
      });
    }
    return this.csvImporter.importCategories(file.buffer, { dryRun, adminUserId });
  }

  async importProducts(
    file: Express.Multer.File | undefined,
    dryRun: boolean,
    adminUserId: string,
  ): Promise<ImportReport> {
    if (!file || !file.buffer) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'CSV file is required',
      });
    }
    return this.csvImporter.importProducts(file.buffer, { dryRun, adminUserId });
  }

  async listProducts(query: AdminProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.source) where.source = query.source;
    if (query.taxVerified !== undefined) where.taxVerified = query.taxVerified;
    if (query.dietType) where.dietType = query.dietType;

    if (query.categoryId) {
      const subIds = await this.prisma.category.findMany({
        where: { parentId: query.categoryId },
        select: { id: true },
      });
      where.categoryId = { in: [query.categoryId, ...subIds.map((s) => s.id)] };
    }

    if (query.search && query.search.trim().length > 0) {
      const escaped = escapeLikePattern(query.search.trim());
      where.OR = [
        { name: { contains: escaped, mode: 'insensitive' } },
        { brand: { contains: escaped, mode: 'insensitive' } },
        { code: { contains: escaped, mode: 'insensitive' } },
        { barcode: { contains: escaped, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        include: {
          category: {
            include: {
              parent: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((p) => this.serializeProduct(p)),
      total,
      page,
      limit,
    };
  }

  async getProduct(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        category: {
          include: {
            parent: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!product) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Product not found',
      });
    }
    return this.serializeProduct(product);
  }

  async createProduct(dto: CreateMasterProductDto, adminUserId: string) {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Category not found',
      });
    }

    try {
      const created = await this.prisma.product.create({
        data: {
          code: dto.code ?? null,
          name: dto.name.trim(),
          categoryId: dto.categoryId,
          brand: dto.brand?.trim() ?? null,
          description: dto.description?.trim() ?? null,
          packSizeValue: dto.packSizeValue.toFixed(3),
          packSizeUnit: dto.packSizeUnit,
          dietType: dto.dietType,
          soldLooseCandidate: dto.soldLooseCandidate ?? false,
          referenceMrpPaise: dto.referenceMrpPaise ?? null,
          barcode: dto.barcode ?? null,
          hsnCode: dto.hsnCode ?? null,
          gstRatePercent: dto.gstRatePercent !== undefined ? dto.gstRatePercent.toFixed(2) : null,
          taxVerified: false,
          status: ProductStatus.ACTIVE,
          source: ProductSource.MASTER,
          ownerShopId: null,
          updatedByUserId: adminUserId,
        },
        include: {
          category: {
            include: {
              parent: { select: { id: true, name: true } },
            },
          },
        },
      });
      return this.serializeProduct(created);
    } catch (err) {
      this.handleProductPrismaError(err);
    }
  }

  async updateProduct(id: string, dto: UpdateMasterProductDto, adminUserId: string) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Product not found',
      });
    }

    if (dto.categoryId) {
      const cat = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!cat) {
        throw new NotFoundException({
          code: 'CATEGORY_NOT_FOUND',
          message: 'Category not found',
        });
      }
    }

    const nextHsn = dto.hsnCode !== undefined ? dto.hsnCode : existing.hsnCode;
    const nextGst =
      dto.gstRatePercent !== undefined
        ? dto.gstRatePercent !== null
          ? dto.gstRatePercent.toFixed(2)
          : null
        : existing.gstRatePercent;

    const resetTax = shouldResetTaxVerified(
      existing.hsnCode,
      existing.gstRatePercent,
      nextHsn,
      nextGst,
    );

    try {
      const updated = await this.prisma.product.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.brand !== undefined ? { brand: dto.brand?.trim() ?? null } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description?.trim() ?? null }
            : {}),
          ...(dto.packSizeValue !== undefined
            ? { packSizeValue: dto.packSizeValue.toFixed(3) }
            : {}),
          ...(dto.packSizeUnit !== undefined ? { packSizeUnit: dto.packSizeUnit } : {}),
          ...(dto.dietType !== undefined ? { dietType: dto.dietType } : {}),
          ...(dto.soldLooseCandidate !== undefined
            ? { soldLooseCandidate: dto.soldLooseCandidate }
            : {}),
          ...(dto.referenceMrpPaise !== undefined
            ? { referenceMrpPaise: dto.referenceMrpPaise }
            : {}),
          ...(dto.barcode !== undefined ? { barcode: dto.barcode } : {}),
          ...(dto.hsnCode !== undefined ? { hsnCode: dto.hsnCode } : {}),
          ...(dto.gstRatePercent !== undefined ? { gstRatePercent: nextGst } : {}),
          ...(resetTax ? { taxVerified: false } : {}),
          updatedByUserId: adminUserId,
        },
        include: {
          category: {
            include: {
              parent: { select: { id: true, name: true } },
            },
          },
        },
      });
      return this.serializeProduct(updated);
    } catch (err) {
      this.handleProductPrismaError(err);
    }
  }

  async setProductStatus(id: string, status: ProductStatus, adminUserId: string) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Product not found',
      });
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: { status, updatedByUserId: adminUserId },
      include: {
        category: {
          include: {
            parent: { select: { id: true, name: true } },
          },
        },
      },
    });
    return this.serializeProduct(updated);
  }

  async uploadProductImage(id: string, file: Express.Multer.File | undefined, adminUserId: string) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, imageVersion: true },
    });
    if (!existing) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Product not found',
      });
    }

    const stored = await this.productImageService.validateAndStore(id, existing.imageVersion, file);

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        imageKey: stored.imageKey,
        imageVersion: stored.imageVersion,
        updatedByUserId: adminUserId,
      },
      include: {
        category: {
          include: {
            parent: { select: { id: true, name: true } },
          },
        },
      },
    });
    return this.serializeProduct(updated);
  }

  async verifyTax(id: string, adminUserId: string) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Product not found',
      });
    }

    if (!existing.hsnCode || existing.gstRatePercent === null) {
      throw new ConflictException({
        code: 'TAX_DETAILS_MISSING',
        message: 'Both HSN code and GST rate percent are required before verifying tax',
      });
    }

    const updated = await this.prisma.product.update({
      where: { id },
      data: { taxVerified: true, updatedByUserId: adminUserId },
      include: {
        category: {
          include: {
            parent: { select: { id: true, name: true } },
          },
        },
      },
    });
    return this.serializeProduct(updated);
  }

  async listCustomProducts(query: AdminCustomProductsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      source: ProductSource.SHOP_CUSTOM,
      ...(query.status ? { status: query.status } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          category: {
            include: {
              parent: { select: { id: true, name: true } },
            },
          },
          ownerShop: {
            select: { id: true, name: true, city: true, status: true },
          },
        },
      }),
    ]);

    return {
      items: items.map((p) => ({
        ...this.serializeProduct(p),
        ownerShop: p.ownerShop,
      })),
      total,
      page,
      limit,
    };
  }

  private serializeProduct(
    product: Prisma.ProductGetPayload<{
      include: {
        category: {
          include: {
            parent: { select: { id: true; name: true } };
          };
        };
      };
    }>,
  ) {
    const categoryPath = product.category.parent
      ? `${product.category.parent.name} > ${product.category.name}`
      : product.category.name;

    return {
      id: product.id,
      code: product.code,
      name: product.name,
      categoryId: product.categoryId,
      categoryPath,
      brand: product.brand,
      description: product.description,
      packSizeValue: Number(product.packSizeValue),
      packSizeUnit: product.packSizeUnit,
      packLabel: formatPackLabel(product.packSizeValue, product.packSizeUnit),
      dietType: product.dietType,
      soldLooseCandidate: product.soldLooseCandidate,
      referenceMrpPaise: product.referenceMrpPaise,
      barcode: product.barcode,
      hsnCode: product.hsnCode,
      gstRatePercent: product.gstRatePercent !== null ? Number(product.gstRatePercent) : null,
      taxVerified: product.taxVerified,
      status: product.status,
      source: product.source,
      ownerShopId: product.ownerShopId,
      imageVersion: product.imageVersion,
      imageUrls: buildProductImageUrls(product.id, product.imageKey, product.imageVersion),
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
    };
  }

  private handleCategoryPrismaError(err: unknown): never {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictException({
        code: 'DUPLICATE_CATEGORY',
        message: 'A category with this code or sibling name already exists',
      });
    }
    throw err;
  }

  private handleProductPrismaError(err: unknown): never {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictException({
        code: 'DUPLICATE_PRODUCT',
        message: 'A product with this code, barcode, or name/pack/brand already exists',
      });
    }
    throw err;
  }
}
