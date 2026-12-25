import { z } from 'zod';
import {
  listOf,
  productDetailSchema,
  productSchema,
  stockVerificationSchema,
  variantSchema,
  type ProductInput,
} from '@/schemas';
import { apiRequest, CRM_API_BASE, getToken } from '@/shared/api/client';
import { http } from '@/shared/api/request';

export interface ProductListFilters {
  page?: number;
  limit?: number;
  search?: string;
  brandId?: string | number;
  designNo?: string;
  itemCode?: string;
  departmentId?: string | number;
  categoryId?: string | number;
  subCategoryId?: string | number;
  stockType?: 'all' | 'current';
  isActive?: string;
  isOnline?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ProductListCounts {
  totalProducts: number;
  inStockProducts: number;
  allStock: number;
  currentStock: number;
}

export interface ProductListResponse {
  items: Array<Record<string, any>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  counts?: ProductListCounts;
}

const buildQuery = (params: Record<string, any>) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
  }
  return qs.toString();
};

export const inventoryApi = {
  listProducts: (search = '') => http.get('/inventory/products', listOf(productSchema), { search: search.trim() }),
  listProductsFiltered: (filters: ProductListFilters = {}) => {
    const qs = buildQuery(filters);
    return apiRequest<ProductListResponse>(`/inventory/products${qs ? `?${qs}` : ''}`);
  },
  exportProductsCsv: async (filters: ProductListFilters = {}) => {
    const qs = buildQuery(filters);
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/inventory/products/export${qs ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export products.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-products-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  importProducts: (rows: Array<Record<string, any>>, dryRun = false) =>
    apiRequest<{
      success: boolean;
      dryRun: boolean;
      summary: { total: number; created: number; skipped: number; failed: number };
      results: Array<{ row: number; sku?: string; name?: string; item_code?: string; status: string; message: string }>;
    }>('/inventory/products/import', {
      method: 'POST',
      body: JSON.stringify({ rows, dryRun }),
    }),
  importDesignNos: (rows: Array<Record<string, any>>, dryRun = false) =>
    apiRequest<{
      success: boolean;
      dryRun: boolean;
      summary: { total: number; updated: number; failed: number };
      results: Array<{ row: number; item_code?: string; sku?: string; design_no?: string; status: string; message: string }>;
    }>('/inventory/products/import-design-no', {
      method: 'POST',
      body: JSON.stringify({ rows, dryRun }),
    }),
  getProduct: (id: number) => http.get(`/inventory/products/${id}`, productDetailSchema),
  getProductFull: (id: number) =>
    apiRequest<{ item: Record<string, any>; variants: Array<Record<string, any>>; images: Array<Record<string, any>> }>(
      `/inventory/products/${id}`
    ),
  nextItemCode: () =>
    apiRequest<{ itemCode?: string; nextCode?: string; data?: { itemCode?: string; nextCode?: string } }>(
      '/inventory/products/next-item-code'
    ),
  nextCodes: () =>
    apiRequest<{
      patternCode: string;
      productCode: string;
      itemCode: string;
      sku: string;
      barcode: string;
      data?: { patternCode: string; productCode: string; itemCode: string; sku: string; barcode: string };
    }>('/inventory/products/next-codes'),
  uploadProductImage: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiRequest<{ url?: string; data?: { url?: string } }>('/inventory/products/upload-image', {
      method: 'POST',
      body: formData,
    });
    return res.data?.url || res.url || '';
  },
  createProduct: (input: ProductInput) =>
    http.post('/inventory/products', { ...input, total_stock: input.stock_qty ?? 0 }),
  createProductFull: (payload: Record<string, any>) =>
    apiRequest<{ item: Record<string, any>; variants: Array<Record<string, any>>; images: Array<Record<string, any>> }>(
      '/inventory/products',
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  updateProduct: (id: number, input: ProductInput) => http.put(`/inventory/products/${id}`, input),
  updateProductFull: (id: number, payload: Record<string, any>) =>
    apiRequest<{ item: Record<string, any>; variants: Array<Record<string, any>>; images: Array<Record<string, any>> }>(
      `/inventory/products/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    ),
  deleteProduct: (id: number) => http.delete(`/inventory/products/${id}`),
  updateCommission: (productId: number, commission_percent: number) =>
    http.patch(`/inventory/products/${productId}/commission`, { commission_percent }),

  // Variant Stock Level Management
  listStockLevels: (params: Record<string, string | number | undefined>) =>
    apiRequest<{ success: boolean; items: any[]; total: number; page: number; limit: number; totalPages: number }>(
      `/inventory/variant-stock-levels?${buildQuery(params)}`,
    ),
  searchNewStockLevels: (params: Record<string, string | number | undefined>) =>
    apiRequest<{ success: boolean; items: any[]; total: number }>(
      `/inventory/variant-stock-levels/search-new?${buildQuery(params)}`,
    ),
  loadStockLevelRecords: (params: Record<string, string | number | undefined>) =>
    apiRequest<{ success: boolean; items: any[]; total: number }>(
      `/inventory/variant-stock-levels/load-records?${buildQuery(params)}`,
    ),
  saveStockLevels: (payload: { branchId: number; items: Array<Record<string, unknown>> }) =>
    apiRequest<{ success: boolean; created: number; updated: number; errors: any[] }>(
      '/inventory/variant-stock-levels/save',
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  listVariants: (search = '', options?: { branchId?: number | null; activeOnly?: boolean }) =>
    http.get('/inventory/variants', listOf(variantSchema), {
      search: search.trim(),
      ...(options?.branchId ? { branchId: options.branchId } : {}),
      ...(options?.activeOnly ? { activeOnly: 'true' } : {}),
    }),
  searchBarcodeUtility: (params: {
    mode: 'product' | 'barcode' | 'designNo' | 'purchase' | 'stockTransfer';
    q?: string;
    page?: number;
    limit?: number;
    branchId?: number | null;
  }) => {
    const qs = buildQuery(params);
    return apiRequest<{
      success: boolean;
      mode: string;
      items: Array<Record<string, any>>;
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/inventory/barcode-utility/search${qs ? `?${qs}` : ''}`);
  },
  lookupBarcode: async (barcode: string, branchId?: number | null) =>
    (
      await http.get('/inventory/lookup', z.looseObject({ variant: variantSchema }), {
        barcode,
        ...(branchId ? { branchId } : {}),
      })
    ).variant,
  updateBarcode: (id: number, input: { barcode: string; item_code: string }) =>
    http.patch(`/inventory/variants/${id}/barcode`, input),
  updatePrice: (id: number, input: { mrp: number; selling_price: number }) =>
    http.patch(`/inventory/variants/${id}/mrp`, input),

  listStockVerifications: () => http.get('/inventory/stock-verification', listOf(stockVerificationSchema)),
  createStockVerification: (input: {
    notes: string;
    items: Array<{ variant_id: number; system_qty: number; physical_qty: number }>;
  }) => http.post('/inventory/stock-verification', input),
};
