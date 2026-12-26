import { apiClient } from '@/core/http/apiClient';

export interface NearbyShopSummary {
  id: string;
  name: string;
  pincode: string;
  deliveryTimeInfo: string | null;
  address: string;
  listedItemCount: number;
  categoryPreview: string[];
}

export interface PaginatedNearbyShops {
  items: NearbyShopSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface ShopCategorySummary {
  id: string;
  name: string;
  itemCount: number;
}

export interface CustomerShopDetail {
  id: string;
  name: string;
  pincode: string;
  deliveryTimeInfo: string | null;
  address: string;
  listedItemCount: number;
  categories: ShopCategorySummary[];
}

export interface CustomerShopItem {
  shopItemId: string;
  productId: string;
  name: string;
  brand: string | null;
  packLabel: string;
  dietType: 'VEG' | 'NON_VEG' | 'NOT_APPLICABLE' | 'UNSPECIFIED';
  isLoose: boolean;
  categoryName: string;
  pricePaise: number;
  mrpPaise: number;
  inStock: boolean;
  imageVersion: number;
  hasImage: boolean;
  imageUrls: {
    thumb: string;
    medium: string;
  } | null;
}

export interface PaginatedCustomerShopItems {
  items: CustomerShopItem[];
  total: number;
  page: number;
  limit: number;
}

export interface CrossShopSearchItem extends CustomerShopItem {
  shopId: string;
  shopName: string;
}

export interface PaginatedCrossShopSearch {
  items: CrossShopSearchItem[];
  total: number;
  page: number;
  limit: number;
}

export const customerBrowsingApi = {
  async listNearbyShops(params: {
    pincode: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedNearbyShops> {
    const res = await apiClient.get<{ data: PaginatedNearbyShops }>('/customer/shops', {
      params,
    });
    return res.data.data;
  },

  async getShopDetail(shopId: string): Promise<CustomerShopDetail> {
    const res = await apiClient.get<{ data: CustomerShopDetail }>(`/customer/shops/${shopId}`);
    return res.data.data;
  },

  async listShopItems(
    shopId: string,
    params: {
      categoryId?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ): Promise<PaginatedCustomerShopItems> {
    const res = await apiClient.get<{ data: PaginatedCustomerShopItems }>(
      `/customer/shops/${shopId}/items`,
      { params },
    );
    return res.data.data;
  },

  async searchByPincode(params: {
    pincode: string;
    q: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedCrossShopSearch> {
    const res = await apiClient.get<{ data: PaginatedCrossShopSearch }>('/customer/search', {
      params,
    });
    return res.data.data;
  },
};
