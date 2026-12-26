import type { ShopStatus } from '../lib/status-route';
import { apiRequest, downloadDocumentToCache, type ApiSchemas } from './client';

export type ShopDocumentType = 'SHOP_ACT_LICENCE' | 'FSSAI_LICENCE';

export interface ShopDocumentMeta {
  type: ShopDocumentType;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  isCurrent: boolean;
}

export interface ShopDetails {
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
  submittedAt: string | null;
  reviewedAt: string | null;
  documents: ShopDocumentMeta[];
}

export interface ShopkeeperSession {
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

export interface RegisterShopkeeperResponse {
  message: string;
  shopStatus: ShopStatus;
}

export const shopkeeperApi = {
  register(formData: FormData): Promise<RegisterShopkeeperResponse> {
    return apiRequest<RegisterShopkeeperResponse>('/shopkeeper/auth/register', {
      method: 'POST',
      body: formData,
      skipAuthRefresh: true,
    });
  },

  login(body: ApiSchemas['LoginShopkeeperDto']): Promise<ShopkeeperSession> {
    return apiRequest<ShopkeeperSession>('/shopkeeper/auth/login', {
      method: 'POST',
      body,
      skipAuthRefresh: true,
    });
  },

  logout(body: ApiSchemas['ShopkeeperLogoutDto']): Promise<void> {
    return apiRequest<void>('/shopkeeper/auth/logout', {
      method: 'POST',
      body,
      skipAuthRefresh: true,
    });
  },

  getMyShop(): Promise<ShopDetails> {
    return apiRequest<ShopDetails>('/shopkeeper/shop/me');
  },

  updateMyShop(body: ApiSchemas['UpdateShopDto']): Promise<ShopDetails> {
    return apiRequest<ShopDetails>('/shopkeeper/shop/me', {
      method: 'PATCH',
      body,
    });
  },

  uploadDocument(type: ShopDocumentType, formData: FormData): Promise<ShopDetails> {
    return apiRequest<ShopDetails>(`/shopkeeper/shop/documents/${type}`, {
      method: 'PUT',
      body: formData,
    });
  },

  resubmit(): Promise<ShopDetails> {
    return apiRequest<ShopDetails>('/shopkeeper/shop/resubmit', {
      method: 'POST',
    });
  },

  downloadDocument(type: ShopDocumentType, filename: string) {
    return downloadDocumentToCache(`/shopkeeper/shop/documents/${type}/file`, filename);
  },
};
