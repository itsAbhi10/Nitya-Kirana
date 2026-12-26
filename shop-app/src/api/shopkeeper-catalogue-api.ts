import { apiRequest, type ApiSchemas } from './client';

export type PackSizeUnit = 'G' | 'KG' | 'ML' | 'L' | 'PC' | 'M';
export type ProductDietType = 'VEG' | 'NON_VEG' | 'NOT_APPLICABLE' | 'UNSPECIFIED';

export interface ActiveCategoryChild {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
}

export interface ActiveCategoryNode {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  sortOrder: number;
  children: ActiveCategoryChild[];
}

export interface CatalogueProductItem {
  id: string;
  code: string | null;
  name: string;
  categoryId: string;
  categoryPath: string;
  brand: string | null;
  description: string | null;
  packSizeValue: number;
  packSizeUnit: PackSizeUnit;
  packLabel: string;
  dietType: ProductDietType;
  soldLooseCandidate: boolean;
  barcode: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  source: 'MASTER' | 'SHOP_CUSTOM';
  imageUrls: {
    thumb: string;
    medium: string;
  } | null;
  referenceMrpPaise: number | null;
  myItem: {
    id: string;
    pricePaise: number;
    mrpPaise: number;
    inStock: boolean;
    isListed: boolean;
  } | null;
}

export interface PaginatedCatalogueProducts {
  items: CatalogueProductItem[];
  total: number;
  page: number;
  limit: number;
}

export interface ShopItemRecord {
  id: string;
  productId: string;
  pricePaise: number;
  mrpPaise: number;
  inStock: boolean;
  isListed: boolean;
  createdAt: string;
  updatedAt: string;
  product: Omit<CatalogueProductItem, 'referenceMrpPaise' | 'myItem'>;
}

export interface PaginatedShopItems {
  items: ShopItemRecord[];
  total: number;
  page: number;
  limit: number;
}

export interface BulkCreateShopItemsResponse {
  createdCount: number;
  items: {
    id: string;
    productId: string;
    pricePaise: number;
    mrpPaise: number;
    inStock: boolean;
    isListed: boolean;
  }[];
}

function toQueryString(params: Record<string, string | number | boolean | undefined>): string {
  const parts: string[] = [];
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(val))}`);
    }
  }
  return parts.length > 0 ? `?${parts.join('&')}` : '';
}

export const shopkeeperCatalogueApi = {
  getCategories(): Promise<ActiveCategoryNode[]> {
    return apiRequest<ActiveCategoryNode[]>('/shopkeeper/catalogue/categories');
  },

  listCatalogueProducts(params: {
    search?: string;
    categoryId?: string;
    notInMyShop?: boolean;
    page?: number;
    limit?: number;
  }): Promise<PaginatedCatalogueProducts> {
    const qs = toQueryString({
      search: params.search,
      categoryId: params.categoryId,
      notInMyShop: params.notInMyShop,
      page: params.page,
      limit: params.limit,
    });
    return apiRequest<PaginatedCatalogueProducts>(`/shopkeeper/catalogue/products${qs}`);
  },

  listMyItems(params: {
    search?: string;
    categoryId?: string;
    isListed?: boolean;
    page?: number;
    limit?: number;
  }): Promise<PaginatedShopItems> {
    const qs = toQueryString({
      search: params.search,
      categoryId: params.categoryId,
      isListed: params.isListed,
      page: params.page,
      limit: params.limit,
    });
    return apiRequest<PaginatedShopItems>(`/shopkeeper/shop/items${qs}`);
  },

  createShopItem(body: ApiSchemas['CreateShopItemDto']) {
    return apiRequest('/shopkeeper/shop/items', {
      method: 'POST',
      body,
    });
  },

  bulkCreateShopItems(body: ApiSchemas['BulkCreateShopItemsDto']) {
    return apiRequest<BulkCreateShopItemsResponse>('/shopkeeper/shop/items/bulk', {
      method: 'POST',
      body,
    });
  },

  updateShopItem(id: string, body: ApiSchemas['UpdateShopItemDto']) {
    return apiRequest(`/shopkeeper/shop/items/${id}`, {
      method: 'PATCH',
      body,
    });
  },

  createCustomProduct(body: ApiSchemas['CreateCustomProductDto']) {
    return apiRequest<Omit<CatalogueProductItem, 'referenceMrpPaise' | 'myItem'>>(
      '/shopkeeper/shop/products',
      {
        method: 'POST',
        body,
      },
    );
  },
};
