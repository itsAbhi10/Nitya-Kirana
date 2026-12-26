import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '../../api/admin-api';
import type { ApiSchemas } from '../../api/client';
import { ApiError } from '../../api/error';
import type { ShopStatusValue } from '../../lib/constants';

export function useShopsList(params: {
  status: ShopStatusValue;
  search?: string;
  page: number;
  limit: number;
}) {
  return useQuery({
    queryKey: ['admin', 'shops', params],
    queryFn: () => adminApi.listShops(params),
  });
}

export function useShopDetail(shopId: string) {
  return useQuery({
    queryKey: ['admin', 'shop', shopId],
    queryFn: () => adminApi.getShopDetail(shopId),
    enabled: Boolean(shopId),
  });
}

function handleActionError(
  error: unknown,
  queryClient: ReturnType<typeof useQueryClient>,
  shopId: string,
) {
  if (error instanceof ApiError && error.code === 'INVALID_STATE_TRANSITION') {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'shop', shopId] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'shops'] });
    notifications.show({
      color: 'orange',
      title: 'Shop status changed',
      message: error.friendlyMessage,
    });
    return;
  }

  const msg =
    error instanceof ApiError ? error.friendlyMessage : 'Action failed. Please try again.';
  notifications.show({
    color: 'red',
    title: 'Action failed',
    message: msg,
  });
}

export function useShopActions(shopId: string) {
  const queryClient = useQueryClient();

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin', 'shop', shopId] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'shops'] }),
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard', 'summary'] }),
    ]);
  };

  const approve = useMutation({
    mutationFn: (body: ApiSchemas['ApproveShopDto']) => adminApi.approveShop(shopId, body),
    onSuccess: async () => {
      await invalidateAll();
      notifications.show({
        color: 'green',
        title: 'Shop approved',
        message: 'The shop has been approved and is now active.',
      });
    },
    onError: (err) => handleActionError(err, queryClient, shopId),
  });

  const reject = useMutation({
    mutationFn: (body: ApiSchemas['RejectShopDto']) => adminApi.rejectShop(shopId, body),
    onSuccess: async () => {
      await invalidateAll();
      notifications.show({
        color: 'yellow',
        title: 'Shop rejected',
        message: 'The rejection reason has been recorded for the shop owner.',
      });
    },
    onError: (err) => handleActionError(err, queryClient, shopId),
  });

  const suspend = useMutation({
    mutationFn: (body: ApiSchemas['SuspendShopDto']) => adminApi.suspendShop(shopId, body),
    onSuccess: async () => {
      await invalidateAll();
      notifications.show({
        color: 'orange',
        title: 'Shop suspended',
        message: 'The shop has been suspended.',
      });
    },
    onError: (err) => handleActionError(err, queryClient, shopId),
  });

  const reactivate = useMutation({
    mutationFn: (body: ApiSchemas['ReactivateShopDto']) => adminApi.reactivateShop(shopId, body),
    onSuccess: async () => {
      await invalidateAll();
      notifications.show({
        color: 'green',
        title: 'Shop reactivated',
        message: 'The shop has been reactivated and is approved.',
      });
    },
    onError: (err) => handleActionError(err, queryClient, shopId),
  });

  return { approve, reject, suspend, reactivate };
}
