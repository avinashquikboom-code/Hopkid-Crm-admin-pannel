import { listOf, purchaseDetailSchema, purchaseReturnSchema, purchaseSchema } from '@/schemas';
import { http } from '@/shared/api/request';

export interface PurchaseInput {
  supplier_id: number;
  branch_id: number;
  financial_year: string;
  paid_amount: number;
  items: Array<{
    variant_id: number;
    product_name: string;
    item_code: string;
    qty: number;
    unit_cost: number;
    tax_percent: number;
  }>;
}

export interface PurchaseReturnInput {
  supplier_id: number;
  reason: string;
  items: Array<{ variant_id: number; qty: number; unit_cost: number }>;
}

export const purchaseApi = {
  list: async (query: { search?: string; branchId?: number | null }) =>
    (await http.get('/purchases', listOf(purchaseSchema), query)).items,
  get: (id: number) => http.get(`/purchases/${id}`, purchaseDetailSchema),
  create: (input: PurchaseInput) => http.post('/purchases', input),
  listReturns: async () => (await http.get('/purchase-returns', listOf(purchaseReturnSchema))).items,
  createReturn: (input: PurchaseReturnInput) => http.post('/purchase-returns', input),
};
