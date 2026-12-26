import { apiRequest, type ApiSchemas } from './client';

export type PackSizeUnit = 'G' | 'KG' | 'ML' | 'L' | 'PC' | 'M';
export type ProductDietType = 'VEG' | 'NON_VEG' | 'NOT_APPLICABLE' | 'UNSPECIFIED';
export type ProductStatus = 'ACTIVE' | 'INACTIVE';
export type ProductSource = 'MASTER' | 'SHOP_CUSTOM';

export interface AdminCategoryChild {
  id: string;
  code: string | null;
  name: string;
  description: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  productCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategoryNode extends AdminCategoryChild {
  directProductCount: number;
  children: AdminCategoryChild[];
}

export interface AdminProduct {
  id: string;
  code: string | null;
  name: string;
  categoryId: string;
  categoryPath: string;
  brand: string | null;
  description: string | null;
  packSizeValue: number;
  packSizeUnit: PackSizeUnit;
  packLabel: string;
  dietType: ProductDietType;
  soldLooseCandidate: boolean;
  referenceMrpPaise: number | null;
  barcode: string | null;
  hsnCode: string | null;
  gstRatePercent: number | null;
  taxVerified: boolean;
  status: ProductStatus;
  source: ProductSource;
  ownerShopId: string | null;
  imageVersion: number;
  imageUrls: {
    thumb: string;
    medium: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedAdminProducts {
  items: AdminProduct[];
  total: number;
  page: number;
  limit: number;
}

export interface CsvImportErrorRow {
  line: number;
  field: string;
  message: string;
}

export interface CsvImportReport {
  dryRun: boolean;
  totalRows: number;
  created: number;
  updated: number;
  unchanged: number;
  categoriesCreated: number;
  subcategoriesCreated: number;
  errors: CsvImportErrorRow[];
}

export const adminCatalogueApi = {
  getCategories(): Promise<AdminCategoryNode[]> {
    return apiRequest<AdminCategoryNode[]>('/admin/catalogue/categories');
  },

  createCategory(body: ApiSchemas['CreateCategoryDto']): Promise<AdminCategoryChild> {
    return apiRequest<AdminCategoryChild>('/admin/catalogue/categories', {
      method: 'POST',
      body,
    });
  },

  updateCategory(id: string, body: ApiSchemas['UpdateCategoryDto']): Promise<AdminCategoryChild> {
    return apiRequest<AdminCategoryChild>(`/admin/catalogue/categories/${id}`, {
      method: 'PATCH',
      body,
    });
  },

  listProducts(params: {
    search?: string;
    categoryId?: string;
    status?: ProductStatus;
    source?: ProductSource;
    page?: number;
    limit?: number;
  }): Promise<PaginatedAdminProducts> {
    return apiRequest<PaginatedAdminProducts>('/admin/catalogue/products', {
      query: {
        search: params.search,
        categoryId: params.categoryId,
        status: params.status,
        source: params.source,
        page: params.page,
        limit: params.limit,
      },
    });
  },

  getProduct(id: string): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/admin/catalogue/products/${id}`);
  },

  createProduct(body: ApiSchemas['CreateMasterProductDto']): Promise<AdminProduct> {
    return apiRequest<AdminProduct>('/admin/catalogue/products', {
      method: 'POST',
      body,
    });
  },

  updateProduct(id: string, body: ApiSchemas['UpdateMasterProductDto']): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/admin/catalogue/products/${id}`, {
      method: 'PATCH',
      body,
    });
  },

  activateProduct(id: string): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/admin/catalogue/products/${id}/activate`, {
      method: 'POST',
    });
  },

  deactivateProduct(id: string): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/admin/catalogue/products/${id}/deactivate`, {
      method: 'POST',
    });
  },

  verifyTax(id: string): Promise<AdminProduct> {
    return apiRequest<AdminProduct>(`/admin/catalogue/products/${id}/verify-tax`, {
      method: 'POST',
    });
  },

  uploadProductImage(id: string, file: File): Promise<AdminProduct> {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<AdminProduct>(`/admin/catalogue/products/${id}/image`, {
      method: 'PUT',
      body: formData,
    });
  },

  importProductsCsv(file: File, dryRun: boolean): Promise<CsvImportReport> {
    const formData = new FormData();
    formData.append('file', file);
    return apiRequest<CsvImportReport>('/admin/catalogue/products/import', {
      method: 'POST',
      query: { dryRun: dryRun ? 'true' : 'false' },
      body: formData,
    });
  },
};
