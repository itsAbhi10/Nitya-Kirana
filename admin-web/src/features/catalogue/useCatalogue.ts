import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminCatalogueApi,
  type ProductSource,
  type ProductStatus,
} from '../../api/admin-catalogue-api';
import type { ApiSchemas } from '../../api/client';

export const CATALOGUE_KEYS = {
  categories: ['admin', 'catalogue', 'categories'] as const,
  products: (params: Record<string, unknown>) =>
    ['admin', 'catalogue', 'products', params] as const,
};

export function useCategoriesQuery() {
  return useQuery({
    queryKey: CATALOGUE_KEYS.categories,
    queryFn: () => adminCatalogueApi.getCategories(),
  });
}

export function useCreateCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ApiSchemas['CreateCategoryDto']) => adminCatalogueApi.createCategory(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: CATALOGUE_KEYS.categories }),
  });
}

export function useUpdateCategoryMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApiSchemas['UpdateCategoryDto'] }) =>
      adminCatalogueApi.updateCategory(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: CATALOGUE_KEYS.categories });
      void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
    },
  });
}

export function useProductsQuery(params: {
  search?: string;
  categoryId?: string;
  status?: ProductStatus;
  source?: ProductSource;
  page: number;
  limit: number;
}) {
  return useQuery({
    queryKey: CATALOGUE_KEYS.products(params),
    queryFn: () => adminCatalogueApi.listProducts(params),
  });
}

export function useCreateProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ApiSchemas['CreateMasterProductDto']) =>
      adminCatalogueApi.createProduct(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
      void qc.invalidateQueries({ queryKey: CATALOGUE_KEYS.categories });
    },
  });
}

export function useUpdateProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApiSchemas['UpdateMasterProductDto'] }) =>
      adminCatalogueApi.updateProduct(id, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
    },
  });
}

export function useToggleProductStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: ProductStatus }) =>
      nextStatus === 'ACTIVE'
        ? adminCatalogueApi.activateProduct(id)
        : adminCatalogueApi.deactivateProduct(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
    },
  });
}

export function useUploadProductImageMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) =>
      adminCatalogueApi.uploadProductImage(id, file),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
    },
  });
}

export function useVerifyTaxMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminCatalogueApi.verifyTax(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
    },
  });
}

export function useImportProductsCsvMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ file, dryRun }: { file: File; dryRun: boolean }) =>
      adminCatalogueApi.importProductsCsv(file, dryRun),
    onSuccess: (report) => {
      if (!report.dryRun) {
        void qc.invalidateQueries({ queryKey: ['admin', 'catalogue', 'products'] });
        void qc.invalidateQueries({ queryKey: CATALOGUE_KEYS.categories });
      }
    },
  });
}
