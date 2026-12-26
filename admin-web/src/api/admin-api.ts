import type { ShopStatusValue } from '../lib/constants';
import { apiFetchBlob, apiRequest, type ApiSchemas } from './client';

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  admin: {
    id: string;
    phone: string;
    role: {
      code: string;
      name: string;
    };
  };
}

export interface DashboardSummary {
  shops: Record<ShopStatusValue, number> & { total: number };
  customers: {
    total: number;
    last7Days: number;
  };
  oldestPendingReview: {
    shopId: string;
    shopName: string;
    submittedAt: string | null;
  } | null;
}

export interface ShopListItem {
  id: string;
  name: string;
  city: string;
  state: string;
  pincode: string;
  fssaiNumber: string;
  status: ShopStatusValue;
  submittedAt: string | null;
  owner: {
    id: string;
    ownerName: string;
    phone: string;
  };
}

export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ShopDocumentMeta {
  id: string;
  type: 'SHOP_ACT_LICENCE' | 'FSSAI_LICENCE';
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedAt: string;
  isCurrent: boolean;
}

export interface ShopReviewEventItem {
  id: string;
  action: 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'REACTIVATED';
  reason: string | null;
  shopActVerified: boolean;
  fssaiVerified: boolean;
  adminUserId: string;
  adminDisplayName: string;
  createdAt: string;
}

export interface ShopDetail {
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
  status: ShopStatusValue;
  rejectionReason: string | null;
  suspensionReason: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  reviewedByUserId: string | null;
  createdAt: string;
  owner: {
    id: string;
    ownerName: string;
    phone: string;
    email: string | null;
  };
  documents: ShopDocumentMeta[];
  reviewEvents: ShopReviewEventItem[];
}

export interface CustomerListItem {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
}

export const adminApi = {
  login(body: ApiSchemas['LoginAdminDto']): Promise<AdminSession> {
    return apiRequest<AdminSession>('/admin/auth/login', {
      method: 'POST',
      body,
      skipAuthRefresh: true,
    });
  },

  logout(body: ApiSchemas['AdminLogoutDto']): Promise<void> {
    return apiRequest<void>('/admin/auth/logout', {
      method: 'POST',
      body,
      skipAuthRefresh: true,
    });
  },

  getDashboardSummary(): Promise<DashboardSummary> {
    return apiRequest<DashboardSummary>('/admin/dashboard/summary');
  },

  listShops(params: {
    status?: ShopStatusValue;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: ShopListItem[]; meta: PaginationMeta }> {
    return apiRequest('/admin/shops', { query: params });
  },

  getShopDetail(shopId: string): Promise<ShopDetail> {
    return apiRequest<ShopDetail>(`/admin/shops/${shopId}`);
  },

  downloadDocumentBlob(shopId: string, documentId: string) {
    return apiFetchBlob(`/admin/shops/${shopId}/documents/${documentId}/file`);
  },

  approveShop(shopId: string, body: ApiSchemas['ApproveShopDto']): Promise<ShopDetail> {
    return apiRequest<ShopDetail>(`/admin/shops/${shopId}/approve`, {
      method: 'POST',
      body,
    });
  },

  rejectShop(shopId: string, body: ApiSchemas['RejectShopDto']): Promise<ShopDetail> {
    return apiRequest<ShopDetail>(`/admin/shops/${shopId}/reject`, {
      method: 'POST',
      body,
    });
  },

  suspendShop(shopId: string, body: ApiSchemas['SuspendShopDto']): Promise<ShopDetail> {
    return apiRequest<ShopDetail>(`/admin/shops/${shopId}/suspend`, {
      method: 'POST',
      body,
    });
  },

  reactivateShop(shopId: string, body: ApiSchemas['ReactivateShopDto']): Promise<ShopDetail> {
    return apiRequest<ShopDetail>(`/admin/shops/${shopId}/reactivate`, {
      method: 'POST',
      body,
    });
  },

  listCustomers(params: {
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<{ items: CustomerListItem[]; meta: PaginationMeta }> {
    return apiRequest('/admin/customers', { query: params });
  },
};
