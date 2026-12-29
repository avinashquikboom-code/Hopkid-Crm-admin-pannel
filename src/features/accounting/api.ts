import { apiRequest } from '@/shared/api/client';

export interface AccountingBranch {
  id: number;
  name: string;
  code?: string | null;
  city?: string | null;
  state?: string | null;
  active: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

function qs(params: Record<string, any>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).toUpperCase() !== 'ALL') {
      sp.set(k, String(v));
    }
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const accountingApi = {
  branches: () =>
    apiRequest<{ success: boolean; branches: AccountingBranch[] }>('/accounting/branches'),

  dashboard: (params: { branchId?: string; from?: string; to?: string } = {}) =>
    apiRequest<{
      success: boolean;
      kpis: Record<string, number>;
      branchBreakdown: any[];
      monthlyTrend: any[];
      recentTransactions: any[];
    }>(`/accounting/dashboard${qs(params)}`),

  sales: (params: {
    branchId?: string;
    from?: string;
    to?: string;
    search?: string;
    channel?: string;
    paymentStatus?: string;
    page?: number;
    limit?: number;
  } = {}) =>
    apiRequest<{
      success: boolean;
      summary: { count: number; totalAmount: number; taxAmount: number; paidAmount: number; dueAmount: number };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/sales${qs(params)}`),

  purchases: (params: {
    branchId?: string;
    from?: string;
    to?: string;
    search?: string;
    paymentStatus?: string;
    page?: number;
    limit?: number;
  } = {}) =>
    apiRequest<{
      success: boolean;
      summary: { count: number; totalAmount: number; paidAmount: number; dueAmount: number; taxAmount: number };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/purchases${qs(params)}`),

  payments: (params: {
    branchId?: string;
    from?: string;
    to?: string;
    search?: string;
    txnType?: string;
    mode?: string;
    page?: number;
    limit?: number;
  } = {}) =>
    apiRequest<{
      success: boolean;
      summary: { count: number; totalIn: number; totalOut: number; net: number };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/payments${qs(params)}`),

  receivables: (params: { branchId?: string; search?: string; page?: number; limit?: number } = {}) =>
    apiRequest<{
      success: boolean;
      summary: {
        count: number;
        totalReceivable: number;
        d0_30: number;
        d31_60: number;
        d61_90: number;
        d90p: number;
      };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/receivables${qs(params)}`),

  collectReceivable: (payload: {
    customerId: number;
    invoiceId?: number | null;
    amount: number;
    paymentMode: string;
    referenceNo?: string;
    notes?: string;
    branchId?: number | null;
    paymentDate?: string;
  }) =>
    apiRequest<{ success: boolean; payment: any }>('/accounting/receivables/collect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  payables: (params: { branchId?: string; search?: string; page?: number; limit?: number } = {}) =>
    apiRequest<{
      success: boolean;
      summary: { count: number; totalPayable: number };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/payables${qs(params)}`),

  paySupplier: (payload: {
    supplierId: number;
    purchaseId?: number | null;
    amount: number;
    paymentMode: string;
    referenceNo?: string;
    notes?: string;
    branchId?: number | null;
    paymentDate?: string;
  }) =>
    apiRequest<{ success: boolean; payment: any }>('/accounting/payables/pay', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  notes: (params: { noteType?: string; search?: string; from?: string; to?: string; page?: number; limit?: number } = {}) =>
    apiRequest<{
      success: boolean;
      summary: { count: number; creditTotal: number; debitTotal: number };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/notes${qs(params)}`),

  expenses: (params: {
    branchId?: string;
    from?: string;
    to?: string;
    search?: string;
    expenseType?: string;
    page?: number;
    limit?: number;
  } = {}) =>
    apiRequest<{
      success: boolean;
      summary: { count: number; totalAmount: number; byCategory: { category: string; amount: number }[] };
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/expenses${qs(params)}`),

  gst: (params: { branchId?: string; from?: string; to?: string } = {}) =>
    apiRequest<{
      success: boolean;
      summary: Record<string, number>;
      slabs: any[];
      hsnSummary: any[];
      branchSummary: any[];
    }>(`/accounting/gst${qs(params)}`),

  bankRecon: (params: { bankId?: string; status?: string } = {}) =>
    apiRequest<{
      success: boolean;
      banks: any[];
      summary: {
        totalEntries: number;
        reconciledCount: number;
        pendingCount: number;
        reconciledAmount: number;
        pendingAmount: number;
      };
      entries: any[];
    }>(`/accounting/bank-reconciliation${qs(params)}`),

  updateBankRecon: (payload: {
    paymentId: number;
    bankId?: number | null;
    status: 'RECONCILED' | 'PENDING';
    remarks?: string;
  }) =>
    apiRequest<{ success: boolean; record: any }>('/accounting/bank-reconciliation', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reports: (params: { branchId?: string; from?: string; to?: string } = {}) =>
    apiRequest<{
      success: boolean;
      profitAndLoss: Record<string, number>;
      cashFlow: Record<string, number>;
      taxLiability: Record<string, number>;
      storeProfitability: any[];
    }>(`/accounting/reports${qs(params)}`),

  auditLogs: (params: { search?: string; module?: string; page?: number; limit?: number } = {}) =>
    apiRequest<{
      success: boolean;
      items: any[];
      pagination: PaginationMeta;
    }>(`/accounting/audit-logs${qs(params)}`),
};
