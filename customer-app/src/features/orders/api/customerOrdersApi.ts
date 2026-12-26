import { apiClient } from '@/core/http/apiClient';

export type OrderStatus =
  'PLACED' | 'ACCEPTED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'REJECTED' | 'CANCELLED';

export type PaymentMethod = 'COD';
export type PaymentStatus = 'PENDING' | 'COLLECTED' | 'FAILED';

export interface CartItemView {
  cartItemId: string;
  shopItemId: string;
  productId: string;
  name: string;
  brand: string | null;
  packLabel: string;
  quantity: number;
  unitPricePaise: number;
  mrpPaise: number;
  lineTotalPaise: number;
  isAvailable: boolean;
  imageUrls: {
    thumb: string;
    medium: string;
  } | null;
}

export interface ActiveCart {
  id: string;
  shop: {
    id: string;
    name: string;
    pincode: string;
    deliveryTimeInfo: string | null;
  };
  items: CartItemView[];
  itemCount: number;
  subtotalPaise: number;
}

export interface CustomerOrderSummary {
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
  itemCount: number;
  placedAt: string;
}

export interface CustomerOrderDetail {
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

export const customerOrdersApi = {
  async getCart(): Promise<ActiveCart | null> {
    const res = await apiClient.get<{ data: ActiveCart | null }>('/customer/cart');
    return res.data.data;
  },

  async addCartItem(body: {
    shopItemId: string;
    quantity: number;
    replaceCartIfDifferentShop?: boolean;
  }): Promise<ActiveCart | null> {
    const res = await apiClient.post<{ data: ActiveCart | null }>('/customer/cart/items', body);
    return res.data.data;
  },

  async updateCartItem(cartItemId: string, quantity: number): Promise<ActiveCart | null> {
    const res = await apiClient.patch<{ data: ActiveCart | null }>(
      `/customer/cart/items/${cartItemId}`,
      { quantity },
    );
    return res.data.data;
  },

  async removeCartItem(cartItemId: string): Promise<ActiveCart | null> {
    const res = await apiClient.delete<{ data: ActiveCart | null }>(
      `/customer/cart/items/${cartItemId}`,
    );
    return res.data.data;
  },

  async clearCart(): Promise<void> {
    await apiClient.delete('/customer/cart');
  },

  async placeOrder(body: {
    deliveryAddressLine: string;
    deliveryLandmark?: string;
    deliveryCity: string;
    deliveryPincode: string;
    deliveryNote?: string;
    paymentMethod: 'COD';
  }): Promise<CustomerOrderDetail> {
    const res = await apiClient.post<{ data: CustomerOrderDetail }>('/customer/orders', body);
    return res.data.data;
  },

  async listOrders(params?: { status?: OrderStatus; page?: number; limit?: number }) {
    const res = await apiClient.get<{
      data: { items: CustomerOrderSummary[]; total: number; page: number; limit: number };
    }>('/customer/orders', { params });
    return res.data.data;
  },

  async getOrderDetail(orderId: string): Promise<CustomerOrderDetail> {
    const res = await apiClient.get<{ data: CustomerOrderDetail }>(`/customer/orders/${orderId}`);
    return res.data.data;
  },

  async cancelOrder(orderId: string, reason?: string): Promise<CustomerOrderDetail> {
    const res = await apiClient.post<{ data: CustomerOrderDetail }>(
      `/customer/orders/${orderId}/cancel`,
      { reason },
    );
    return res.data.data;
  },
};
