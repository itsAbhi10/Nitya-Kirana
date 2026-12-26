import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { customerOrdersApi, type OrderStatus } from '../api/customerOrdersApi';

export const CUSTOMER_ORDERS_KEYS = {
  cart: ['customer', 'cart'] as const,
  orders: (status?: OrderStatus) => ['customer', 'orders', status ?? 'ALL'] as const,
  orderDetail: (orderId: string) => ['customer', 'orders', 'detail', orderId] as const,
};

export function useCartQuery() {
  return useQuery({
    queryKey: CUSTOMER_ORDERS_KEYS.cart,
    queryFn: () => customerOrdersApi.getCart(),
  });
}

export function useAddCartItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      shopItemId: string;
      quantity: number;
      replaceCartIfDifferentShop?: boolean;
    }) => customerOrdersApi.addCartItem(body),
    onSuccess: (cart) => {
      qc.setQueryData(CUSTOMER_ORDERS_KEYS.cart, cart);
    },
  });
}

export function useUpdateCartItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cartItemId, quantity }: { cartItemId: string; quantity: number }) =>
      customerOrdersApi.updateCartItem(cartItemId, quantity),
    onSuccess: (cart) => {
      qc.setQueryData(CUSTOMER_ORDERS_KEYS.cart, cart);
    },
  });
}

export function useClearCartMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => customerOrdersApi.clearCart(),
    onSuccess: () => {
      qc.setQueryData(CUSTOMER_ORDERS_KEYS.cart, null);
    },
  });
}

export function usePlaceOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: customerOrdersApi.placeOrder,
    onSuccess: () => {
      qc.setQueryData(CUSTOMER_ORDERS_KEYS.cart, null);
      void qc.invalidateQueries({ queryKey: ['customer', 'orders'] });
    },
  });
}

export function useCustomerOrdersQuery(status?: OrderStatus) {
  return useQuery({
    queryKey: CUSTOMER_ORDERS_KEYS.orders(status),
    queryFn: () => customerOrdersApi.listOrders({ status, page: 1, limit: 30 }),
  });
}

export function useCustomerOrderDetailQuery(orderId: string) {
  return useQuery({
    queryKey: CUSTOMER_ORDERS_KEYS.orderDetail(orderId),
    queryFn: () => customerOrdersApi.getOrderDetail(orderId),
    enabled: Boolean(orderId),
  });
}

export function useCancelOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, reason }: { orderId: string; reason?: string }) =>
      customerOrdersApi.cancelOrder(orderId, reason),
    onSuccess: (order) => {
      qc.setQueryData(CUSTOMER_ORDERS_KEYS.orderDetail(order.id), order);
      void qc.invalidateQueries({ queryKey: ['customer', 'orders'] });
    },
  });
}
