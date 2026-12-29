import { apiRequest } from '@/shared/api/client';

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

export const auditApi = {
  meta: () =>
    apiRequest<{
      success: boolean;
      branches: { id: number; name: string; code?: string }[];
      employees: { id: number; name: string; designation?: string }[];
      users: { id: number; name: string; email: string; role: string }[];
    }>('/audit-compliance/meta'),

  plans: (params: { auditType?: string; financialYear?: string; branchId?: string; status?: string; search?: string } = {}) =>
    apiRequest<{ success: boolean; items: any[]; summary: Record<string, number> }>(`/audit-compliance/plans${qs(params)}`),

  createPlan: (payload: Record<string, any>) =>
    apiRequest<{ success: boolean; record: any }>('/audit-compliance/plans', { method: 'POST', body: JSON.stringify(payload) }),

  updatePlan: (id: number, payload: Record<string, any>) =>
    apiRequest<{ success: boolean; record: any }>(`/audit-compliance/plans/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  gstAudit: (params: { branchId?: string; from?: string; to?: string } = {}) =>
    apiRequest<{
      success: boolean;
      summary: Record<string, number>;
      slabs: any[];
      hsnSummary: any[];
      branchSummary: any[];
      discrepancyCount: number;
      discrepancies: any[];
    }>(`/audit-compliance/gst${qs(params)}`),

  purchaseSales: (params: { branchId?: string; from?: string; to?: string } = {}) =>
    apiRequest<{ success: boolean; summary: Record<string, number>; discrepancies: any[] }>(`/audit-compliance/purchase-sales${qs(params)}`),

  paymentBank: (params: { bankId?: string } = {}) =>
    apiRequest<{ success: boolean; banks: any[]; summary: Record<string, number>; entries: any[]; anomalies: any[] }>(`/audit-compliance/payment-bank${qs(params)}`),

  expenses: (params: { branchId?: string; from?: string; to?: string } = {}) =>
    apiRequest<{ success: boolean; summary: Record<string, number>; items: any[]; flags: any[] }>(`/audit-compliance/expenses${qs(params)}`),

  inventoryStock: (params: { branchId?: string; search?: string } = {}) =>
    apiRequest<{ success: boolean; branches: any[]; summary: Record<string, number>; items: any[] }>(`/audit-compliance/inventory-stock${qs(params)}`),

  saveStockCount: (payload: { branchId: number; variantId: number; physicalQty: number; remarks?: string }) =>
    apiRequest<{ success: boolean; record: any }>('/audit-compliance/inventory-stock/count', { method: 'POST', body: JSON.stringify(payload) }),

  compliance: (params: { financialYear?: string } = {}) =>
    apiRequest<{ success: boolean; items: any[]; summary: Record<string, number> }>(`/audit-compliance/compliance${qs(params)}`),

  updateCompliance: (id: number, payload: Record<string, any>) =>
    apiRequest<{ success: boolean; record: any }>(`/audit-compliance/compliance/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  findings: (params: { status?: string; severity?: string; category?: string; search?: string } = {}) =>
    apiRequest<{ success: boolean; items: any[]; summary: Record<string, number> }>(`/audit-compliance/findings${qs(params)}`),

  createFinding: (payload: Record<string, any>) =>
    apiRequest<{ success: boolean; record: any }>('/audit-compliance/findings', { method: 'POST', body: JSON.stringify(payload) }),

  updateFinding: (id: number, payload: Record<string, any>) =>
    apiRequest<{ success: boolean; record: any }>(`/audit-compliance/findings/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  documents: (params: { category?: string; accessLevel?: string; search?: string } = {}) =>
    apiRequest<{ success: boolean; items: any[] }>(`/audit-compliance/documents${qs(params)}`),

  createDocument: (payload: Record<string, any>) =>
    apiRequest<{ success: boolean; record: any }>('/audit-compliance/documents', { method: 'POST', body: JSON.stringify(payload) }),

  trail: (params: { search?: string; action?: string; page?: number; limit?: number } = {}) =>
    apiRequest<{ success: boolean; items: any[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>(`/audit-compliance/trail${qs(params)}`),

  report: (params: { branchId?: string; from?: string; to?: string; financialYear?: string } = {}) =>
    apiRequest<{ success: boolean; [k: string]: any }>(`/audit-compliance/report${qs(params)}`),
};
