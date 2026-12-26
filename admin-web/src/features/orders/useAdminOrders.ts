import { useQuery } from '@tanstack/react-query';
import { adminOrdersApi, type OrderStatus } from '../../api/admin-orders-api';

export function useAdminOrdersQuery(params: {
  status?: OrderStatus;
  shopId?: string;
  search?: string;
  page: number;
  limit: number;
}) {
  return useQuery({
    queryKey: ['admin', 'orders', params],
    queryFn: () => adminOrdersApi.listOrders(params),
  });
}

export function useAdminOrderDetailQuery(orderId: string | null) {
  return useQuery({
    queryKey: ['admin', 'orders', 'detail', orderId],
    queryFn: () => adminOrdersApi.getOrderDetail(orderId!),
    enabled: Boolean(orderId),
  });
}
