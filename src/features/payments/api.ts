import { type PaymentTxnType } from '@/schemas';
import { apiRequest } from '@/shared/api/client';

export interface PaymentListResponse {
  items: Array<Record<string, any>>;
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface OutstandingInvoice {
  id: number;
  invoice_no: string;
  invoice_date: string;
  branch_id: number | null;
  branch_name: string | null;
  customer_id: number | null;
  customer_name: string;
  customer_mobile: string | null;
  total_amount: number;
  paid_amount: number;
  due_amount: number;
  payment_status: string;
}

export const paymentsApi = {
  list: async (txnType: PaymentTxnType) => {
    const res = await apiRequest<PaymentListResponse>(`/payments?txnType=${encodeURIComponent(txnType)}&limit=100`);
    return Array.isArray(res?.items) ? res.items : [];
  },
  listPage: (params: { txnType: PaymentTxnType; page?: number; limit?: number; search?: string; branchId?: number | null }) => {
    const qs = new URLSearchParams({ txnType: params.txnType });
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.branchId) qs.set('branchId', String(params.branchId));
    return apiRequest<PaymentListResponse>(`/payments?${qs.toString()}`);
  },
  create: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/payments', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: number, input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>(`/payments/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (id: number) => apiRequest<{ ok: boolean }>(`/payments/${id}`, { method: 'DELETE' }),

  outstandingInvoices: (params: { customer_id?: number | null; mobile?: string; branchId?: number | null }) => {
    const qs = new URLSearchParams();
    if (params.customer_id) qs.set('customer_id', String(params.customer_id));
    if (params.mobile?.trim()) qs.set('mobile', params.mobile.trim());
    if (params.branchId) qs.set('branchId', String(params.branchId));
    return apiRequest<{ items: OutstandingInvoice[]; total_outstanding: number }>(
      `/payments/received/outstanding-invoices?${qs.toString()}`
    );
  },
  allocateReceived: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/payments/received/allocate', {
      method: 'POST',
      body: JSON.stringify(input),
    }),

  listExpenses: async () => {
    const res = await apiRequest<PaymentListResponse>('/expenses?limit=100');
    return Array.isArray(res?.items) ? res.items : [];
  },
  listExpensesPage: (params: { page?: number; limit?: number; search?: string; branchId?: number | null } = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.branchId) qs.set('branchId', String(params.branchId));
    return apiRequest<PaymentListResponse>(`/expenses${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  createExpense: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/expenses', { method: 'POST', body: JSON.stringify(input) }),
  updateExpense: (id: number, input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>(`/expenses/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  removeExpense: (id: number) => apiRequest<{ ok: boolean }>(`/expenses/${id}`, { method: 'DELETE' }),
};
