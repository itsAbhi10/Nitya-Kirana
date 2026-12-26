import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { ApiSchemas } from '../../api/client';
import {
  shopkeeperCatalogueApi,
  type PaginatedShopItems,
} from '../../api/shopkeeper-catalogue-api';

export const SHOP_CATALOGUE_KEYS = {
  categories: ['shopkeeper', 'catalogue', 'categories'] as const,
  products: (params: Record<string, unknown>) =>
    ['shopkeeper', 'catalogue', 'products', params] as const,
  myItems: (params: Record<string, unknown>) => ['shopkeeper', 'shop', 'items', params] as const,
};

export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function useActiveCategoriesQuery(enabled = true) {
  return useQuery({
    queryKey: SHOP_CATALOGUE_KEYS.categories,
    queryFn: () => shopkeeperCatalogueApi.getCategories(),
    enabled,
  });
}

export function useMyItemsQuery(
  params: {
    search?: string;
    categoryId?: string;
    isListed?: boolean;
    page: number;
    limit: number;
  },
  enabled = true,
) {
  return useQuery({
    queryKey: SHOP_CATALOGUE_KEYS.myItems(params),
    queryFn: () => shopkeeperCatalogueApi.listMyItems(params),
    enabled,
  });
}

export function useCatalogueProductsQuery(
  params: {
    search?: string;
    categoryId?: string;
    notInMyShop?: boolean;
    page: number;
    limit: number;
  },
  enabled = true,
) {
  return useQuery({
    queryKey: SHOP_CATALOGUE_KEYS.products(params),
    queryFn: () => shopkeeperCatalogueApi.listCatalogueProducts(params),
    enabled,
  });
}

export function useCreateShopItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ApiSchemas['CreateShopItemDto']) =>
      shopkeeperCatalogueApi.createShopItem(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'shop', 'items'] });
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'catalogue', 'products'] });
    },
  });
}

export function useBulkCreateShopItemsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ApiSchemas['BulkCreateShopItemsDto']) =>
      shopkeeperCatalogueApi.bulkCreateShopItems(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'shop', 'items'] });
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'catalogue', 'products'] });
    },
  });
}

export function useUpdateShopItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApiSchemas['UpdateShopItemDto'] }) =>
      shopkeeperCatalogueApi.updateShopItem(id, body),
    onMutate: async ({ id, body }) => {
      await qc.cancelQueries({ queryKey: ['shopkeeper', 'shop', 'items'] });
      const previousQueries = qc.getQueriesData<PaginatedShopItems>({
        queryKey: ['shopkeeper', 'shop', 'items'],
      });

      qc.setQueriesData<PaginatedShopItems>(
        { queryKey: ['shopkeeper', 'shop', 'items'] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            items: old.items.map((item) =>
              item.id === id
                ? {
                    ...item,
                    ...(body.isListed !== undefined ? { isListed: body.isListed } : {}),
                    ...(body.pricePaise !== undefined ? { pricePaise: body.pricePaise } : {}),
                    ...(body.mrpPaise !== undefined ? { mrpPaise: body.mrpPaise } : {}),
                  }
                : item,
            ),
          };
        },
      );

      return { previousQueries };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousQueries) {
        for (const [key, data] of context.previousQueries) {
          qc.setQueryData(key, data);
        }
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'shop', 'items'] });
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'catalogue', 'products'] });
    },
  });
}

export function useCreateCustomProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      product: ApiSchemas['CreateCustomProductDto'];
      pricePaise: number;
      mrpPaise: number;
    }) => {
      const created = await shopkeeperCatalogueApi.createCustomProduct(params.product);
      await shopkeeperCatalogueApi.createShopItem({
        productId: created.id,
        pricePaise: params.pricePaise,
        mrpPaise: params.mrpPaise,
        inStock: true,
      });
      return created;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'shop', 'items'] });
      void qc.invalidateQueries({ queryKey: ['shopkeeper', 'catalogue', 'products'] });
    },
  });
}
