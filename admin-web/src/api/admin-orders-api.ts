import { apiRequest } from './client';

export type OrderStatus =
  'PLACED' | 'ACCEPTED' | 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'REJECTED' | 'CANCELLED';

export type PaymentMethod = 'COD';
export type PaymentStatus = 'PENDING' | 'COLLECTED' | 'FAILED';

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  customerName: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  totalPaise: number;
  itemCount: number;
  placedAt: string;
}

export interface PaginatedAdminOrders {
  items: AdminOrderSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminOrderDetailItem {
  id: string;
  productName: string;
  brand: string | null;
  packLabel: string;
  quantity: number;
  unitPricePaise: number;
  mrpPaise: number;
  lineTotalPaise: number;
}

export interface AdminOrderDetail {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  customerName: string;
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
  items: AdminOrderDetailItem[];
}

export const adminOrdersApi = {
  listOrders(params: {
    status?: OrderStatus;
    shopId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedAdminOrders> {
    return apiRequest<PaginatedAdminOrders>('/admin/orders', {
      query: {
        status: params.status,
        shopId: params.shopId,
        search: params.search,
        page: params.page,
        limit: params.limit,
      },
    });
  },

  getOrderDetail(orderId: string): Promise<AdminOrderDetail> {
    return apiRequest<AdminOrderDetail>(`/admin/orders/${orderId}`);
  },
};
