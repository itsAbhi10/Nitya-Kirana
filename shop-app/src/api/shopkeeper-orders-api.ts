import { apiRequest } from './client';

export type OrderStatus =
  'PLACED' | 'ACCEPTED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'REJECTED' | 'CANCELLED';

export type PaymentMethod = 'COD';
export type PaymentStatus = 'PENDING' | 'COLLECTED' | 'FAILED';

export interface ShopkeeperOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  deliveryAddressLine: string;
  deliveryCity: string;
  deliveryPincode: string;
  itemCount: number;
  placedAt: string;
}

export interface ShopkeeperOrderDetail {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  subtotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  deliveryAddressLine: string;
  deliveryLandmark: string | null;
  deliveryCity: string;
  deliveryPincode: string;
  deliveryNote: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  placedAt: string;
  acceptedAt: string | null;
  packedAt: string | null;
  outForDeliveryAt: string | null;
  deliveredAt: string | null;
  rejectedAt: string | null;
  cancelledAt: string | null;
  items: {
    id: string;
    shopItemId: string;
    productId: string;
    productName: string;
    brand: string | null;
    packLabel: string;
    quantity: number;
    unitPricePaise: number;
    mrpPaise: number;
    lineTotalPaise: number;
  }[];
}

export const shopkeeperOrdersApi = {
  getDeliverySettings(): Promise<{ deliveryTimeInfo: string | null }> {
    return apiRequest<{ deliveryTimeInfo: string | null }>('/shopkeeper/settings/delivery');
  },

  updateDeliverySettings(
    deliveryTimeInfo: string | null,
  ): Promise<{ deliveryTimeInfo: string | null }> {
    return apiRequest<{ deliveryTimeInfo: string | null }>('/shopkeeper/settings/delivery', {
      method: 'PATCH',
      body: { deliveryTimeInfo },
    });
  },

  listOrders(params?: { status?: OrderStatus; page?: number; limit?: number }) {
    const parts: string[] = [];
    if (params?.status) parts.push(`status=${encodeURIComponent(params.status)}`);
    if (params?.page) parts.push(`page=${params.page}`);
    if (params?.limit) parts.push(`limit=${params.limit}`);
    const qs = parts.length > 0 ? `?${parts.join('&')}` : '';
    return apiRequest<{
      items: ShopkeeperOrderSummary[];
      total: number;
      page: number;
      limit: number;
    }>(`/shopkeeper/orders${qs}`);
  },

  getOrderDetail(orderId: string): Promise<ShopkeeperOrderDetail> {
    return apiRequest<ShopkeeperOrderDetail>(`/shopkeeper/orders/${orderId}`);
  },

  acceptOrder(orderId: string): Promise<ShopkeeperOrderDetail> {
    return apiRequest<ShopkeeperOrderDetail>(`/shopkeeper/orders/${orderId}/accept`, {
      method: 'POST',
    });
  },

  rejectOrder(orderId: string, reason?: string): Promise<ShopkeeperOrderDetail> {
    return apiRequest<ShopkeeperOrderDetail>(`/shopkeeper/orders/${orderId}/reject`, {
      method: 'POST',
      body: { reason },
    });
  },

  advanceStatus(
    orderId: string,
    status: 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED',
  ): Promise<ShopkeeperOrderDetail> {
    return apiRequest<ShopkeeperOrderDetail>(`/shopkeeper/orders/${orderId}/status`, {
      method: 'POST',
      body: { status },
    });
  },
};
