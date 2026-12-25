import { apiRequest } from '@/shared/api/client';

export interface DiscountRangeSlab {
  min_amount: number;
  max_amount: number | null;
  discount_type: 'PERCENTAGE' | 'FIXED';
  discount_value: number;
}

export interface DiscountRecord {
  id: number;
  title: string;
  discount_code: string;
  discount_mode: 'NORMAL' | 'RANGE_WISE' | 'BUY_X_GET_Y' | 'PRODUCT_FIXED_AMOUNT';
  discount_applicable: 'PRODUCT_WISE' | 'ENTIRE_BILL';
  discount_type: 'PERCENTAGE' | 'FIXED';
  discount_value: number;
  auto_apply: boolean;
  exclude_already_discounted: boolean;
  ranges: DiscountRangeSlab[];
  buy_get: { buy_qty: number; get_qty: number; reward_type: string; reward_value: number };
  fixed_price: number;
  branch_ids: number[];
  target_type: string;
  apply_entire_selection: boolean;
  target_category_ids: number[];
  target_sub_category_ids: number[];
  target_brand_ids: number[];
  target_design_nos: string[];
  target_product_ids: number[];
  excluded_product_ids: number[];
  barcodes: { applied: string[]; given_to: string[]; exclude: string[]; exclude_given: string[] };
  min_requirement_type: 'NONE' | 'AMOUNT' | 'QUANTITY';
  min_purchase_amount: number;
  min_quantity: number;
  start_at: string;
  has_end_date: boolean;
  end_at: string;
  is_active: boolean;
  status: 'ACTIVE' | 'INACTIVE' | 'EXPIRED';
  created_by: string;
  createdAt?: string;
}

const toQs = (params: Record<string, string | number | undefined>) => {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
  });
  return qs.toString() ? `?${qs.toString()}` : '';
};

export const discountsApi = {
  list: (params: Record<string, string | number | undefined>) =>
    apiRequest<{
      success: boolean;
      items: DiscountRecord[];
      total: number;
      counts: { all: number; active: number; inactive: number };
      page: number;
      limit: number;
      totalPages: number;
    }>(`/discounts${toQs(params)}`),
  get: (id: number) => apiRequest<{ success: boolean; item: DiscountRecord }>(`/discounts/${id}`),
  create: (payload: Partial<DiscountRecord>) =>
    apiRequest<{ success: boolean; item: DiscountRecord }>('/discounts', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id: number, payload: Partial<DiscountRecord>) =>
    apiRequest<{ success: boolean; item: DiscountRecord }>(`/discounts/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  toggleStatus: (id: number, is_active: boolean) =>
    apiRequest<{ success: boolean; item: DiscountRecord }>(`/discounts/${id}/status`, { method: 'PATCH', body: JSON.stringify({ is_active }) }),
  remove: (id: number) => apiRequest<{ success: boolean }>(`/discounts/${id}`, { method: 'DELETE' }),
};
