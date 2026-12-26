import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma, ProductSource, ProductStatus } from '@prisma/client';
import {
  MAX_CUSTOM_PRODUCTS_PER_SHOP,
  assertPriceWithinMrp,
  buildProductImageUrls,
  escapeLikePattern,
} from '../../../core/catalogue/catalogue-rules';
import { formatPackLabel } from '../../../core/catalogue/pack-label';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  BulkCreateShopItemsDto,
  CreateCustomProductDto,
  CreateShopItemDto,
  ShopItemsQueryDto,
  ShopkeeperCatalogueProductsQueryDto,
  UpdateCustomProductDto,
  UpdateShopItemDto,
} from './dto/shopkeeper-catalogue.dto';

export interface BulkItemFailure {
  index: number;
  code: string;
  message: string;
}

@Injectable()
export class ShopkeeperCatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  async getActiveCategoryTree() {
    const activeTop = await this.prisma.category.findMany({
      where: { parentId: null, isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        },
      },
    });

    return activeTop.map((parent) => ({
      id: parent.id,
      code: parent.code,
      name: parent.name,
      description: parent.description,
      sortOrder: parent.sortOrder,
      children: parent.children.map((child) => ({
        id: child.id,
        code: child.code,
        name: child.name,
        description: child.description,
        parentId: child.parentId,
        sortOrder: child.sortOrder,
      })),
    }));
  }

  async listCatalogueProducts(userId: string, query: ShopkeeperCatalogueProductsQueryDto) {
    const shopId = await this.getShopIdByOwner(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const categoryFilter = await this.buildActiveCategoryFilter(query.categoryId);

    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      AND: [
        {
          OR: [
            { source: ProductSource.MASTER },
            { source: ProductSource.SHOP_CUSTOM, ownerShopId: shopId },
          ],
        },
        categoryFilter,
      ],
    };

    if (query.notInMyShop === true) {
      where.shopItems = { none: { shopId } };
    }

    if (query.search && query.search.trim().length > 0) {
      const escaped = escapeLikePattern(query.search.trim());
      (where.AND as Prisma.ProductWhereInput[]).push({
        OR: [
          { name: { contains: escaped, mode: 'insensitive' } },
          { brand: { contains: escaped, mode: 'insensitive' } },
          { code: { contains: escaped, mode: 'insensitive' } },
          { barcode: { contains: escaped, mode: 'insensitive' } },
        ],
      });
    }

    const [total, products] = await Promise.all([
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
          shopItems: {
            where: { shopId },
            take: 1,
          },
        },
      }),
    ]);

    return {
      items: products.map((p) => {
        const myItem = p.shopItems[0]
          ? {
              id: p.shopItems[0].id,
              pricePaise: p.shopItems[0].pricePaise,
              mrpPaise: p.shopItems[0].mrpPaise,
              inStock: p.shopItems[0].inStock,
              isListed: p.shopItems[0].isListed,
            }
          : null;

        return {
          ...this.serializeProductBase(p),
          referenceMrpPaise: p.referenceMrpPaise,
          myItem,
        };
      }),
      total,
      page,
      limit,
    };
  }

  async listMyShopItems(userId: string, query: ShopItemsQueryDto) {
    const shopId = await this.getShopIdByOwner(userId);
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ShopItemWhereInput = { shopId };
    if (query.inStock !== undefined) where.inStock = query.inStock;
    if (query.isListed !== undefined) where.isListed = query.isListed;

    const productWhere: Prisma.ProductWhereInput = {};
    if (query.categoryId) {
      const subIds = await this.prisma.category.findMany({
        where: { parentId: query.categoryId },
        select: { id: true },
      });
      productWhere.categoryId = { in: [query.categoryId, ...subIds.map((s) => s.id)] };
    }
    if (query.search && query.search.trim().length > 0) {
      const escaped = escapeLikePattern(query.search.trim());
      productWhere.OR = [
        { name: { contains: escaped, mode: 'insensitive' } },
        { brand: { contains: escaped, mode: 'insensitive' } },
        { code: { contains: escaped, mode: 'insensitive' } },
      ];
    }
    if (Object.keys(productWhere).length > 0) {
      where.product = productWhere;
    }

    const [total, items] = await Promise.all([
      this.prisma.shopItem.count({ where }),
      this.prisma.shopItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        include: {
          product: {
            include: {
              category: {
                include: {
                  parent: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((item) => ({
        id: item.id,
        productId: item.productId,
        pricePaise: item.pricePaise,
        mrpPaise: item.mrpPaise,
        inStock: item.inStock,
        isListed: item.isListed,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        product: this.serializeProductBase(item.product),
      })),
      total,
      page,
      limit,
    };
  }

  async createShopItem(userId: string, dto: CreateShopItemDto) {
    assertPriceWithinMrp(dto.pricePaise, dto.mrpPaise);
    const shopId = await this.getShopIdByOwner(userId);

    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      select: { id: true, status: true, source: true, ownerShopId: true },
    });

    if (
      !product ||
      product.status !== ProductStatus.ACTIVE ||
      (product.source === ProductSource.SHOP_CUSTOM && product.ownerShopId !== shopId)
    ) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Active product not found for this shop',
      });
    }

    try {
      return await this.prisma.shopItem.create({
        data: {
          shopId,
          productId: dto.productId,
          pricePaise: dto.pricePaise,
          mrpPaise: dto.mrpPaise,
          inStock: dto.inStock ?? true,
          isListed: true,
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({
          code: 'ITEM_ALREADY_ADDED',
          message: 'This product is already added to your shop',
        });
      }
      throw err;
    }
  }

  async bulkCreateShopItems(userId: string, dto: BulkCreateShopItemsDto) {
    const shopId = await this.getShopIdByOwner(userId);
    const failures: BulkItemFailure[] = [];

    const productIds = Array.from(new Set(dto.items.map((i) => i.productId)));
    const [products, existingItems] = await Promise.all([
      this.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, status: true, source: true, ownerShopId: true },
      }),
      this.prisma.shopItem.findMany({
        where: { shopId, productId: { in: productIds } },
        select: { productId: true },
      }),
    ]);

    const productMap = new Map(products.map((p) => [p.id, p]));
    const existingSet = new Set(existingItems.map((e) => e.productId));
    const seenInBatch = new Set<string>();

    for (let index = 0; index < dto.items.length; index++) {
      const entry = dto.items[index];

      if (entry.pricePaise > entry.mrpPaise) {
        failures.push({
          index,
          code: 'PRICE_ABOVE_MRP',
          message: 'Selling price cannot exceed MRP',
        });
        continue;
      }

      if (seenInBatch.has(entry.productId) || existingSet.has(entry.productId)) {
        failures.push({
          index,
          code: 'ITEM_ALREADY_ADDED',
          message: 'Product is already in your shop or duplicated in request',
        });
        continue;
      }
      seenInBatch.add(entry.productId);

      const product = productMap.get(entry.productId);
      if (
        !product ||
        product.status !== ProductStatus.ACTIVE ||
        (product.source === ProductSource.SHOP_CUSTOM && product.ownerShopId !== shopId)
      ) {
        failures.push({
          index,
          code: 'PRODUCT_NOT_FOUND',
          message: 'Active product not found for this shop',
        });
      }
    }

    if (failures.length > 0) {
      throw new UnprocessableEntityException({
        code: 'BULK_ITEM_VALIDATION_FAILED',
        message: 'One or more items failed validation',
        details: failures,
      });
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const rows = [];
      for (const entry of dto.items) {
        const row = await tx.shopItem.create({
          data: {
            shopId,
            productId: entry.productId,
            pricePaise: entry.pricePaise,
            mrpPaise: entry.mrpPaise,
            inStock: true,
            isListed: true,
          },
        });
        rows.push(row);
      }
      return rows;
    });

    return {
      createdCount: created.length,
      items: created,
    };
  }

  async updateShopItem(userId: string, itemId: string, dto: UpdateShopItemDto) {
    const shopId = await this.getShopIdByOwner(userId);
    const existing = await this.prisma.shopItem.findFirst({
      where: { id: itemId, shopId },
    });

    // Return 404 (not 403) when item does not belong to this shop
    if (!existing) {
      throw new NotFoundException({
        code: 'SHOP_ITEM_NOT_FOUND',
        message: 'Shop item not found',
      });
    }

    const nextPrice = dto.pricePaise ?? existing.pricePaise;
    const nextMrp = dto.mrpPaise ?? existing.mrpPaise;
    assertPriceWithinMrp(nextPrice, nextMrp);

    return this.prisma.shopItem.update({
      where: { id: existing.id },
      data: {
        pricePaise: nextPrice,
        mrpPaise: nextMrp,
        ...(dto.inStock !== undefined ? { inStock: dto.inStock } : {}),
        ...(dto.isListed !== undefined ? { isListed: dto.isListed } : {}),
      },
    });
  }

  async createCustomProduct(userId: string, dto: CreateCustomProductDto) {
    const shopId = await this.getShopIdByOwner(userId);

    const [customCount, category] = await Promise.all([
      this.prisma.product.count({
        where: { source: ProductSource.SHOP_CUSTOM, ownerShopId: shopId },
      }),
      this.prisma.category.findUnique({
        where: { id: dto.categoryId },
        include: { parent: { select: { isActive: true } } },
      }),
    ]);

    if (customCount >= MAX_CUSTOM_PRODUCTS_PER_SHOP) {
      throw new ConflictException({
        code: 'CUSTOM_PRODUCT_LIMIT',
        message: `Maximum of ${MAX_CUSTOM_PRODUCTS_PER_SHOP} custom products per shop reached`,
      });
    }

    if (!category || !category.isActive || (category.parent && !category.parent.isActive)) {
      throw new NotFoundException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Active category not found',
      });
    }

    try {
      const created = await this.prisma.product.create({
        data: {
          code: null,
          name: dto.name.trim(),
          categoryId: dto.categoryId,
          brand: dto.brand?.trim() ?? null,
          description: dto.description?.trim() ?? null,
          packSizeValue: dto.packSizeValue.toFixed(3),
          packSizeUnit: dto.packSizeUnit,
          dietType: dto.dietType,
          soldLooseCandidate: false,
          referenceMrpPaise: null,
          barcode: dto.barcode ?? null,
          hsnCode: null,
          gstRatePercent: null,
          taxVerified: false,
          status: ProductStatus.ACTIVE,
          source: ProductSource.SHOP_CUSTOM,
          ownerShopId: shopId,
          updatedByUserId: userId,
        },
        include: {
          category: {
            include: {
              parent: { select: { id: true, name: true } },
            },
          },
        },
      });
      return this.serializeProductBase(created);
    } catch (err) {
      this.handleCustomProductPrismaError(err);
    }
  }

  async updateCustomProduct(userId: string, productId: string, dto: UpdateCustomProductDto) {
    const shopId = await this.getShopIdByOwner(userId);
    const existing = await this.prisma.product.findFirst({
      where: { id: productId, source: ProductSource.SHOP_CUSTOM, ownerShopId: shopId },
    });

    if (!existing) {
      throw new NotFoundException({
        code: 'PRODUCT_NOT_FOUND',
        message: 'Custom product not found',
      });
    }

    if (dto.categoryId) {
      const category = await this.prisma.category.findUnique({
        where: { id: dto.categoryId },
        include: { parent: { select: { isActive: true } } },
      });
      if (!category || !category.isActive || (category.parent && !category.parent.isActive)) {
        throw new NotFoundException({
          code: 'CATEGORY_NOT_FOUND',
          message: 'Active category not found',
        });
      }
    }

    try {
      const updated = await this.prisma.product.update({
        where: { id: existing.id },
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
          ...(dto.barcode !== undefined ? { barcode: dto.barcode } : {}),
          updatedByUserId: userId,
        },
        include: {
          category: {
            include: {
              parent: { select: { id: true, name: true } },
            },
          },
        },
      });
      return this.serializeProductBase(updated);
    } catch (err) {
      this.handleCustomProductPrismaError(err);
    }
  }

  private async getShopIdByOwner(userId: string): Promise<string> {
    const shop = await this.prisma.shop.findUnique({
      where: { ownerUserId: userId },
      select: { id: true },
    });
    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Shop not found',
      });
    }
    return shop.id;
  }

  private async buildActiveCategoryFilter(categoryId?: string): Promise<Prisma.ProductWhereInput> {
    if (!categoryId) {
      return {
        category: {
          isActive: true,
          OR: [{ parentId: null }, { parent: { isActive: true } }],
        },
      };
    }

    const cat = await this.prisma.category.findUnique({
      where: { id: categoryId },
      include: {
        parent: { select: { isActive: true } },
        children: { where: { isActive: true }, select: { id: true } },
      },
    });

    if (!cat || !cat.isActive || (cat.parent && !cat.parent.isActive)) {
      throw new BadRequestException({
        code: 'CATEGORY_NOT_FOUND',
        message: 'Active category not found',
      });
    }

    return {
      categoryId: { in: [cat.id, ...cat.children.map((c) => c.id)] },
    };
  }

  private serializeProductBase(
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
      barcode: product.barcode,
      status: product.status,
      source: product.source,
      imageUrls: buildProductImageUrls(product.id, product.imageKey, product.imageVersion),
    };
  }

  private handleCustomProductPrismaError(err: unknown): never {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      throw new ConflictException({
        code: 'DUPLICATE_PRODUCT',
        message: 'A custom product with this name, pack size, brand, or barcode already exists',
      });
    }
    throw err;
  }
}
