import { listOf, purchaseDetailSchema, purchaseReturnSchema, purchaseSchema } from '@/schemas';
import { apiRequest, CRM_API_BASE, getToken } from '@/shared/api/client';
import { http } from '@/shared/api/request';

export interface PurchaseLineInput {
  variant_id: number;
  product_name: string;
  item_code: string;
  qty: number;
  print_qty?: number;
  unit_cost: number;
  mrp?: number;
  selling_price?: number;
  discount_percent?: number;
  tax_percent: number;
  company_barcode?: string;
  note?: string;
}

export interface PurchaseInput {
  supplier_id: number;
  branch_id: number;
  bill_no?: string;
  supplier_bill_no?: string;
  purchase_date?: string;
  financial_year: string;
  tax_type?: 'EXCLUSIVE' | 'INCLUSIVE';
  other_charges?: number;
  season_code?: string;
  document_url?: string;
  paid_amount: number;
  items: PurchaseLineInput[];
}

export interface PurchaseReturnInput {
  supplier_id: number;
  reason: string;
  items: Array<{ variant_id: number; qty: number; unit_cost: number }>;
}

export const purchaseApi = {
  list: async (query: {
    search?: string;
    branchId?: number | null;
    supplierId?: number | null;
    date?: string;
    supplierBillNo?: string;
    purchaseBillNo?: string;
  }) =>
    (await http.get('/purchases', listOf(purchaseSchema), query)).items,
  listRaw: (query: {
    search?: string;
    branchId?: number | null;
    supplierId?: number | null;
    date?: string;
    supplierBillNo?: string;
    purchaseBillNo?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{
      items: Array<Record<string, any>>;
      total: number;
      page?: number;
      limit?: number;
      totalPages?: number;
    }>(`/purchases${qs.toString() ? `?${qs}` : ''}`);
  },
  listPrevious: (query: { search?: string; branchId?: number | null; supplierId?: number | null }) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ items: Array<Record<string, any>> }>(`/purchases/import/previous-purchases${qs.toString() ? `?${qs}` : ''}`);
  },
  get: (id: number) => http.get(`/purchases/${id}`, purchaseDetailSchema),
  create: (input: PurchaseInput) => http.post('/purchases', input),
  remove: (id: number) => apiRequest<{ ok: boolean }>(`/purchases/${id}`, { method: 'DELETE' }),
  uploadDocument: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiRequest<{ url?: string; data?: { url?: string } }>('/purchases/upload-document', {
      method: 'POST',
      body: formData,
    });
    return res.data?.url || res.url || '';
  },
  exportCsv: async (query: {
    search?: string;
    branchId?: number | null;
    supplierId?: number | null;
    date?: string;
    supplierBillNo?: string;
    purchaseBillNo?: string;
  } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/purchases/export${qs.toString() ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export purchases.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-purchases-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
  listReturns: async () => (await http.get('/purchase-returns', listOf(purchaseReturnSchema))).items,
  listReturnsFiltered: (query: {
    search?: string;
    supplierId?: string | number;
    branchId?: string | number;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{
      items: Array<Record<string, any>>;
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/purchase-returns${qs.toString() ? `?${qs}` : ''}`);
  },
  getReturn: (id: number) => apiRequest<{ item: Record<string, any> }>(`/purchase-returns/${id}`),
  createReturn: (input: Record<string, any>) => http.post('/purchase-returns', input),
  updateReturn: (id: number, input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>(`/purchase-returns/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  cancelReturn: (id: number) =>
    apiRequest<{ item: Record<string, any> }>(`/purchase-returns/${id}/cancel`, { method: 'POST' }),
  getReturnFormOptions: () =>
    apiRequest<{
      success: boolean;
      expenseTypes: Array<{ id: number; name: string }>;
      taxGroups: Array<{ id: number; name: string; data?: any }>;
      accountLedgers: Array<{ id: number; name: string }>;
    }>('/purchase-returns/form-options'),
  getEligibleReturnItems: (query: { supplierId?: string | number; branchId?: string | number; search?: string; barcode?: string }) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ items: Array<Record<string, any>> }>(`/purchase-returns/eligible-items${qs.toString() ? `?${qs}` : ''}`);
  },
  uploadReturnDocument: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiRequest<{ url?: string; data?: { url?: string } }>('/purchase-returns/upload-document', {
      method: 'POST',
      body: formData,
    });
    return res.data?.url || res.url || '';
  },
  exportReturnsCsv: async (query: { search?: string; supplierId?: string | number; branchId?: string | number; startDate?: string; endDate?: string } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const token = getToken();
    const res = await fetch(`${CRM_API_BASE}/purchase-returns/export${qs.toString() ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export purchase returns.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hopkid-purchase-returns-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
