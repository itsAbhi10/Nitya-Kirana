import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { customerBrowsingApi } from '../api/customerBrowsingApi';

export const INDIAN_PINCODE_REGEX = /^[1-9][0-9]{5}$/;

export function isValidIndianPincode(raw: string): boolean {
  return INDIAN_PINCODE_REGEX.test(raw.trim());
}

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function useNearbyShopsQuery(pincode: string, search?: string) {
  const valid = isValidIndianPincode(pincode);
  return useQuery({
    queryKey: ['customer', 'shops', pincode, search ?? ''],
    queryFn: () =>
      customerBrowsingApi.listNearbyShops({
        pincode,
        search: search?.trim() || undefined,
        page: 1,
        limit: 20,
      }),
    enabled: valid,
  });
}

export function useCrossShopSearchQuery(pincode: string, q: string) {
  const valid = isValidIndianPincode(pincode) && q.trim().length >= 2;
  return useQuery({
    queryKey: ['customer', 'search', pincode, q.trim()],
    queryFn: () =>
      customerBrowsingApi.searchByPincode({
        pincode,
        q: q.trim(),
        page: 1,
        limit: 20,
      }),
    enabled: valid,
  });
}

export function useShopDetailQuery(shopId: string) {
  return useQuery({
    queryKey: ['customer', 'shop', shopId],
    queryFn: () => customerBrowsingApi.getShopDetail(shopId),
    enabled: Boolean(shopId),
  });
}

export function useShopItemsQuery(shopId: string, categoryId?: string, search?: string) {
  return useQuery({
    queryKey: ['customer', 'shop', shopId, 'items', categoryId ?? '', search ?? ''],
    queryFn: () =>
      customerBrowsingApi.listShopItems(shopId, {
        categoryId: categoryId || undefined,
        search: search?.trim() || undefined,
        page: 1,
        limit: 30,
      }),
    enabled: Boolean(shopId),
  });
}
