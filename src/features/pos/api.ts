import { z } from 'zod';
import { exchangeSchema, invoiceDetailSchema, invoiceSchema, listOf, registerSchema } from '@/schemas';
import { apiRequest, downloadFile } from '@/shared/api/client';
import { http, parseResponse } from '@/shared/api/request';

const contextSchema = z.looseObject({ activeRegister: registerSchema.nullish(), register: registerSchema.nullish() });
const couponSchema = z.looseObject({ coupon: z.looseObject({ code: z.string() }), discountAmount: z.number() });
const voucherCheckSchema = z.looseObject({ voucher: z.looseObject({ code: z.string() }), applicableAmount: z.number() });

export const posApi = {
  health: () => http.get('/health', z.looseObject({ success: z.boolean().optional(), status: z.string().optional() })),
  context: async (branchId: number | null) => {
    const res = await http.get('/pos/context', contextSchema, { branchId });
    return res.activeRegister ?? res.register ?? null;
  },
  salesmen: (query: URLSearchParams) => http.get(`/pos/salesmen?${query}`, z.any()),
  checkout: (input: Record<string, unknown>) => http.post('/pos/checkout', input),

  listHolds: async () => (await http.get('/pos/holds', listOf(invoiceSchema))).items,
  /** A held bill is stored as an invoice with status HOLD. */
  getHold: (id: number) => http.get(`/pos/invoices/${id}`, invoiceDetailSchema),
  deleteHold: (id: number) => http.delete(`/pos/holds/${id}`),

  listCreditNotes: async () => (await http.get('/pos/credit-notes', listOf(z.any()))).items,
  searchPosCustomers: (search: string, limit = 20) => {
    const qs = new URLSearchParams({ search: search.trim(), limit: String(limit) });
    return apiRequest<{
      success: boolean;
      items: Array<{ id: number | null; code?: string; name: string; mobile: string; email?: string; source?: string }>;
    }>(`/pos/customers/search?${qs.toString()}`);
  },
  listExchanges: async () => (await http.get('/pos/exchanges', listOf(exchangeSchema))).items,
  listEligibleExchangeBills: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ success: boolean; items: any[]; total: number; pagination: any }>(
      `/pos/exchanges/eligible-bills?${qs.toString()}`
    );
  },
  getExchangeInvoice: (invoiceId: number) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/exchanges/invoices/${invoiceId}`),
  lookupExchangeInvoices: (params: { q?: string; date?: string }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.date) qs.set('date', params.date);
    return apiRequest<{ success: boolean; items: any[] }>(`/pos/exchanges/lookup?${qs.toString()}`);
  },
  listExchangesFull: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ success: boolean; items: any[]; total: number; pagination: any }>(`/pos/exchanges?${qs.toString()}`);
  },
  getExchange: (id: number) => apiRequest<{ success: boolean; item: any }>(`/pos/exchanges/${id}`),
  createExchange: (payload: Record<string, unknown>) =>
    apiRequest<{ success: boolean; duplicate?: boolean; item: any }>('/pos/exchanges', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateExchangeRefund: (id: number, payload: { refund_status: string; refund_reference?: string }) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/exchanges/${id}/refund`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Walk-in Sale Returns (physical POS sales only — excludes Ecommerce/online orders)
  lookupWalkinReturnInvoices: (params: { q?: string; date?: string; branch_id?: number }) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.date) qs.set('date', params.date);
    if (params.branch_id) qs.set('branch_id', String(params.branch_id));
    return apiRequest<{ success: boolean; items: any[] }>(`/pos/returns/lookup?${qs.toString()}`);
  },
  listWalkinReturns: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{ success: boolean; items: any[]; total: number; pagination: any }>(`/pos/returns?${qs.toString()}`);
  },
  getWalkinReturn: (id: number) => apiRequest<{ success: boolean; item: any }>(`/pos/returns/${id}`),
  getReturnReasons: () =>
    apiRequest<{ success: boolean; items: string[] }>('/pos/returns/reasons'),
  createDirectReturn: (payload: Record<string, unknown>) =>
    apiRequest<{ success: boolean; duplicate?: boolean; item: any }>('/pos/returns/direct', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createWalkinReturn: (payload: Record<string, unknown>) =>
    apiRequest<{ success: boolean; duplicate?: boolean; item: any }>('/pos/returns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  approveWalkinReturn: (id: number, remarks?: string) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/returns/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ remarks }),
    }),
  rejectWalkinReturn: (id: number, reason: string) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/returns/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  inspectWalkinReturn: (id: number, items: Array<Record<string, unknown>>) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/returns/${id}/inspect`, {
      method: 'PATCH',
      body: JSON.stringify({ items }),
    }),
  refundWalkinReturn: (id: number, payload: { refund_method?: string; refund_reference?: string; refund_amount?: number; confirm_refunded?: boolean }) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/returns/${id}/refund`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cancelWalkinReturn: (id: number, reason?: string) =>
    apiRequest<{ success: boolean; item: any }>(`/pos/returns/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  validateCoupon: async (code: string, billAmount: number) =>
    parseResponse(couponSchema, await http.post('/pos/validate-coupon', { code, billAmount }), '/pos/validate-coupon'),
  validateVoucher: async (code: string, billAmount: number) =>
    parseResponse(voucherCheckSchema, await http.post('/pos/validate-voucher', { code, billAmount }), '/pos/validate-voucher'),

  listRegisters: async (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return (await http.get(`/pos/sales-register${suffix}`, listOf(registerSchema))).items;
  },
  consolidatedRegisterSummary: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params || {}).forEach(([k, v]) => {
      if (v !== undefined && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{
      success: boolean;
      scope: 'SINGLE_STORE' | 'ALL_STORES';
      branch_id: number | null;
      can_view_all_stores: boolean;
      totals: Record<string, number>;
    }>(`/pos/sales-register/consolidated-summary${suffix}`);
  },
  registerSummary: (id: number) =>
    apiRequest<{
      success: boolean;
      register: any;
      paymentSummary: Record<string, number>;
      banks: Array<{ id: number; name: string; account_number?: string | null; ifsc?: string | null; current_balance?: number }>;
      savedDraft?: {
        denominations?: Record<string, number>;
        counted_cash?: number;
        physical_drawer_amount?: number;
        bank_id?: number | null;
        bank_transfer_amount?: number;
        closing_note?: string | null;
      } | null;
    }>(`/pos/sales-register/${id}/summary`),
  openRegister: (input: { branch_id?: number; opening_cash: number; remarks?: string }) =>
    http.post('/pos/sales-register/open', input),
  tempCloseRegister: (id: number, input: Record<string, unknown>) =>
    http.post(`/pos/sales-register/${id}/temp-close`, input),
  closeRegister: (id: number, actual_cash: number) => http.post(`/pos/sales-register/${id}/close`, { actual_cash }),
  closeRegisterFull: (id: number, input: Record<string, unknown>) =>
    http.post(`/pos/sales-register/${id}/close`, input),
  cashControl: (id: number, input: { type: 'CASH_IN' | 'CASH_OUT'; amount: number; notes: string }) =>
    http.post(`/pos/sales-register/${id}/cash-control`, input),

  searchInvoices: <T>(query: URLSearchParams) =>
    apiRequest<{ items: T[]; total: number; totalPages: number; filters?: { createdByOptions?: string[] } }>(
      `/pos/invoices?${query}`
    ),
  invoice: <T>(id: number) => apiRequest<{ invoice: T; items: any[]; branch: any }>(`/pos/invoices/${id}`),
  printInvoice: <T>(id: number) =>
    apiRequest<{ invoice: T; items: any[]; branch: any; adjustments?: any }>(`/pos/invoices/${id}/print`),
  invoicePdf: (id: number) => downloadFile(`/pos/invoices/${id}/pdf`),
  updateInvoice: (id: number, input: unknown) => http.patch(`/pos/invoices/${id}`, input),
  cancelInvoice: (id: number, reason: string) => http.post(`/pos/invoices/${id}/cancel`, { reason }),

  listCombinedOrders: (query: Record<string, string | number | null | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') qs.set(k, String(v).trim());
    });
    return apiRequest<{
      success: boolean;
      items: any[];
      total: number;
      page: number;
      limit: number;
      totalPages: number;
      authorizedBranchId: number | null;
      summary: {
        totalOrders: number;
        posCount: number;
        onlineCount: number;
        totalAmount: number;
        paidAmount: number;
        dueAmount: number;
        pendingOnlineCount: number;
        inProgressOnlineCount: number;
        readyOnlineCount: number;
      };
    }>(`/pos/orders?${qs.toString()}`);
  },
  getOnlineOrder: (id: number) =>
    apiRequest<{ success: boolean; order: any; history: any[] }>(`/pos/online-orders/${id}`),
  loadOnlineOrder: (id: number) =>
    apiRequest<{
      success: boolean;
      eligible: boolean;
      order: any;
      history: any[];
      customer: {
        id: number | null;
        name: string;
        mobile: string;
        email?: string | null;
        loyalty_points: number;
        credit_balance: number;
      };
      paymentSummary: {
        payment_mode: string;
        payment_status: string;
        is_already_paid: boolean;
        grand_total: number;
        paid_amount: number;
        due_amount: number;
        payment_txn_id?: string | null;
      };
    }>(`/pos/online-orders/${id}/load`),
  listOnlineOrders: (query: { branchId?: number | string | null; status?: string }) =>
    http.get('/pos/online-orders', listOf(z.any()), query),
  updateOnlineOrderStatus: (id: number, input: { status: string; reason?: string; branchId?: number }) =>
    http.patch(`/pos/online-orders/${id}/status`, input),
  collectOnlineOrderPayment: (
    id: number,
    input: {
      payment_mode: 'ONLINE' | 'CASH' | 'UPI' | 'CARD';
      amount?: number;
      branchId?: number;
      idempotencyKey?: string;
      referenceNo?: string;
    }
  ) =>
    apiRequest<{
      success: boolean;
      order: any;
      paymentSummary: {
        payment_mode: string;
        payment_status: string;
        is_already_paid: boolean;
        grand_total: number;
        paid_amount: number;
        due_amount: number;
        payment_txn_id?: string | null;
      };
    }>(`/pos/online-orders/${id}/collect-payment`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
};
