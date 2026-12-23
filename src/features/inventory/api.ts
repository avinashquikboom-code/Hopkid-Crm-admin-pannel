import { z } from 'zod';
import {
  listOf,
  productDetailSchema,
  productSchema,
  stockVerificationSchema,
  variantSchema,
  type ProductInput,
} from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';

export const inventoryApi = {
  listProducts: (search = '') => http.get('/inventory/products', listOf(productSchema), { search: search.trim() }),
  getProduct: (id: number) => http.get(`/inventory/products/${id}`, productDetailSchema),
  getProductFull: (id: number) =>
    apiRequest<{ item: Record<string, any>; variants: Array<Record<string, any>>; images: Array<Record<string, any>> }>(
      `/inventory/products/${id}`
    ),
  nextItemCode: () =>
    apiRequest<{ itemCode?: string; nextCode?: string; data?: { itemCode?: string; nextCode?: string } }>(
      '/inventory/products/next-item-code'
    ),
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

  listVariants: (search = '') => http.get('/inventory/variants', listOf(variantSchema), { search: search.trim() }),
  lookupBarcode: async (barcode: string) =>
    (await http.get('/inventory/lookup', z.looseObject({ variant: variantSchema }), { barcode })).variant,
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
