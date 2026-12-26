import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { shopkeeperOrdersApi } from '../../api/shopkeeper-orders-api';

export const SHOPKEEPER_ORDERS_KEYS = {
  delivery: ['shopkeeper', 'settings', 'delivery'] as const,
  orders: ['shopkeeper', 'orders'] as const,
  orderDetail: (id: string) => ['shopkeeper', 'orders', 'detail', id] as const,
};

export function useDeliverySettingsQuery(enabled = true) {
  return useQuery({
    queryKey: SHOPKEEPER_ORDERS_KEYS.delivery,
    queryFn: () => shopkeeperOrdersApi.getDeliverySettings(),
    enabled,
  });
}

export function useUpdateDeliverySettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (deliveryTimeInfo: string | null) =>
      shopkeeperOrdersApi.updateDeliverySettings(deliveryTimeInfo),
    onSuccess: (res) => {
      qc.setQueryData(SHOPKEEPER_ORDERS_KEYS.delivery, res);
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'shop', 'me'] });
    },
  });
}

export function useShopkeeperOrdersQuery(enabled = true) {
  return useQuery({
    queryKey: SHOPKEEPER_ORDERS_KEYS.orders,
    queryFn: () => shopkeeperOrdersApi.listOrders({ page: 1, limit: 50 }),
    enabled,
  });
}

export function useShopkeeperOrderDetailQuery(orderId: string) {
  return useQuery({
    queryKey: SHOPKEEPER_ORDERS_KEYS.orderDetail(orderId),
    queryFn: () => shopkeeperOrdersApi.getOrderDetail(orderId),
    enabled: Boolean(orderId),
  });
}

export function useAcceptOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => shopkeeperOrdersApi.acceptOrder(orderId),
    onSuccess: (order) => {
      qc.setQueryData(SHOPKEEPER_ORDERS_KEYS.orderDetail(order.id), order);
      void qc.invalidateQueries({ queryKey: SHOPKEEPER_ORDERS_KEYS.orders });
    },
  });
}

export function useRejectOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason?: string }) =>
      shopkeeperOrdersApi.rejectOrder(orderId, reason),
    onSuccess: (order) => {
      qc.setQueryData(SHOPKEEPER_ORDERS_KEYS.orderDetail(order.id), order);
      void qc.invalidateQueries({ queryKey: SHOPKEEPER_ORDERS_KEYS.orders });
    },
  });
}

export function useAdvanceOrderStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      status,
    }: {
      orderId: string;
      status: 'PACKED' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
    }) => shopkeeperOrdersApi.advanceStatus(orderId, status),
    onSuccess: (order) => {
      qc.setQueryData(SHOPKEEPER_ORDERS_KEYS.orderDetail(order.id), order);
      void qc.invalidateQueries({ queryKey: SHOPKEEPER_ORDERS_KEYS.orders });
    },
  });
}
