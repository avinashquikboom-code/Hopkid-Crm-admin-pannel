import { z } from 'zod';
import {
  listOf,
  productDetailSchema,
  productSchema,
  stockVerificationSchema,
  variantSchema,
  type ProductInput,
} from '@/schemas';
import { http } from '@/shared/api/request';

export const inventoryApi = {
  listProducts: (search = '') => http.get('/inventory/products', listOf(productSchema), { search: search.trim() }),
  getProduct: (id: number) => http.get(`/inventory/products/${id}`, productDetailSchema),
  createProduct: (input: ProductInput) =>
    http.post('/inventory/products', { ...input, total_stock: input.stock_qty ?? 0 }),
  updateProduct: (id: number, input: ProductInput) => http.put(`/inventory/products/${id}`, input),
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
