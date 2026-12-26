import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProductStatus, ShopStatus } from '@prisma/client';
import { buildProductImageUrls, escapeLikePattern } from '../../../core/catalogue/catalogue-rules';
import { formatPackLabel } from '../../../core/catalogue/pack-label';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CustomerSearchQueryDto,
  CustomerShopItemsQueryDto,
  NearbyShopsQueryDto,
} from './dto/customer-browsing.dto';

@Injectable()
export class CustomerBrowsingService {
  constructor(private readonly prisma: PrismaService) {}

  async listNearbyShops(query: NearbyShopsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ShopWhereInput = {
      status: ShopStatus.APPROVED,
      pincode: query.pincode.trim(),
    };

    if (query.search && query.search.trim().length > 0) {
      const escaped = escapeLikePattern(query.search.trim());
      where.name = { contains: escaped, mode: 'insensitive' };
    }

    const [total, shops] = await Promise.all([
      this.prisma.shop.count({ where }),
      this.prisma.shop.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          name: true,
          pincode: true,
          deliveryTimeInfo: true,
          addressLine: true,
          city: true,
          state: true,
          shopItems: {
            where: {
              isListed: true,
              product: { status: ProductStatus.ACTIVE },
            },
            select: {
              product: {
                select: {
                  category: {
                    select: {
                      name: true,
                      parent: { select: { name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: shops.map((shop) => {
        const categoryNames = new Set<string>();
        for (const item of shop.shopItems) {
          const topName = item.product.category.parent?.name ?? item.product.category.name;
          categoryNames.add(topName);
          if (categoryNames.size >= 3) break;
        }
        return {
          id: shop.id,
          name: shop.name,
          pincode: shop.pincode,
          deliveryTimeInfo: shop.deliveryTimeInfo,
          address: `${shop.addressLine}, ${shop.city}`,
          listedItemCount: shop.shopItems.length,
          categoryPreview: Array.from(categoryNames),
        };
      }),
      total,
      page,
      limit,
    };
  }

  async getShopDetail(shopId: string) {
    const shop = await this.prisma.shop.findFirst({
      where: {
        id: shopId,
        status: ShopStatus.APPROVED,
      },
      select: {
        id: true,
        name: true,
        pincode: true,
        deliveryTimeInfo: true,
        addressLine: true,
        city: true,
        state: true,
        shopItems: {
          where: {
            isListed: true,
            product: { status: ProductStatus.ACTIVE },
          },
          select: {
            product: {
              select: {
                category: {
                  select: {
                    id: true,
                    name: true,
                    isActive: true,
                    parent: {
                      select: { id: true, name: true, isActive: true, sortOrder: true },
                    },
                    sortOrder: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Approved shop not found',
      });
    }

    const catCounts = new Map<
      string,
      { id: string; name: string; sortOrder: number; itemCount: number }
    >();
    for (const item of shop.shopItems) {
      const cat = item.product.category;
      const top = cat.parent ?? cat;
      if (!top.isActive || !cat.isActive) continue;

      const existing = catCounts.get(top.id);
      if (existing) {
        existing.itemCount += 1;
      } else {
        catCounts.set(top.id, {
          id: top.id,
          name: top.name,
          sortOrder: top.sortOrder,
          itemCount: 1,
        });
      }
    }

    const categories = Array.from(catCounts.values())
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
      .map(({ id, name, itemCount }) => ({ id, name, itemCount }));

    return {
      id: shop.id,
      name: shop.name,
      pincode: shop.pincode,
      deliveryTimeInfo: shop.deliveryTimeInfo,
      address: `${shop.addressLine}, ${shop.city}`,
      listedItemCount: shop.shopItems.length,
      categories,
    };
  }

  async listShopItems(shopId: string, query: CustomerShopItemsQueryDto) {
    const shop = await this.prisma.shop.findFirst({
      where: { id: shopId, status: ShopStatus.APPROVED },
      select: { id: true },
    });

    if (!shop) {
      throw new NotFoundException({
        code: 'SHOP_NOT_FOUND',
        message: 'Approved shop not found',
      });
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const productWhere: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      category: {
        isActive: true,
        OR: [{ parentId: null }, { parent: { isActive: true } }],
      },
    };

    if (query.categoryId) {
      const subIds = await this.prisma.category.findMany({
        where: { parentId: query.categoryId, isActive: true },
        select: { id: true },
      });
      productWhere.categoryId = { in: [query.categoryId, ...subIds.map((s) => s.id)] };
    }

    if (query.search && query.search.trim().length > 0) {
      const escaped = escapeLikePattern(query.search.trim());
      productWhere.OR = [
        { name: { contains: escaped, mode: 'insensitive' } },
        { brand: { contains: escaped, mode: 'insensitive' } },
      ];
    }

    const where: Prisma.ShopItemWhereInput = {
      shopId,
      isListed: true,
      product: productWhere,
    };

    const [total, items] = await Promise.all([
      this.prisma.shopItem.count({ where }),
      this.prisma.shopItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ product: { name: 'asc' } }, { id: 'asc' }],
        include: {
          product: {
            include: {
              category: {
                include: {
                  parent: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((item) => this.serializeCustomerItem(item)),
      total,
      page,
      limit,
    };
  }

  async searchByPincode(query: CustomerSearchQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const escaped = escapeLikePattern(query.q.trim());

    const where: Prisma.ShopItemWhereInput = {
      isListed: true,
      shop: {
        status: ShopStatus.APPROVED,
        pincode: query.pincode.trim(),
      },
      product: {
        status: ProductStatus.ACTIVE,
        category: {
          isActive: true,
          OR: [{ parentId: null }, { parent: { isActive: true } }],
        },
        OR: [
          { name: { contains: escaped, mode: 'insensitive' } },
          { brand: { contains: escaped, mode: 'insensitive' } },
        ],
      },
    };

    const [total, items] = await Promise.all([
      this.prisma.shopItem.count({ where }),
      this.prisma.shopItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ pricePaise: 'asc' }, { id: 'asc' }],
        include: {
          shop: {
            select: { id: true, name: true, pincode: true },
          },
          product: {
            include: {
              category: {
                include: {
                  parent: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      items: items.map((item) => ({
        ...this.serializeCustomerItem(item),
        shopId: item.shop.id,
        shopName: item.shop.name,
      })),
      total,
      page,
      limit,
    };
  }

  private serializeCustomerItem(
    item: Prisma.ShopItemGetPayload<{
      include: {
        product: {
          include: {
            category: {
              include: {
                parent: { select: { name: true } };
              };
            };
          };
        };
      };
    }>,
  ) {
    const p = item.product;
    const categoryName = p.category.parent
      ? `${p.category.parent.name} > ${p.category.name}`
      : p.category.name;

    return {
      shopItemId: item.id,
      productId: p.id,
      name: p.name,
      brand: p.brand,
      packLabel: formatPackLabel(p.packSizeValue, p.packSizeUnit),
      dietType: p.dietType,
      isLoose: p.soldLooseCandidate,
      categoryName,
      pricePaise: item.pricePaise,
      mrpPaise: item.mrpPaise,
      inStock: item.inStock,
      imageVersion: p.imageVersion,
      hasImage: Boolean(p.imageKey && p.imageVersion > 0),
      imageUrls: buildProductImageUrls(p.id, p.imageKey, p.imageVersion),
    };
  }
}
