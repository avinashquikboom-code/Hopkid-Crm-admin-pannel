import { customerHistorySchema, customerSchema, listOf, supplierLedgerSchema, supplierSchema } from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';

const digits = (value: string) => value.replace(/\D/g, '');

export const contactsApi = {
  customerHistory: (id: number) => http.get(`/contacts/customers/${id}/history`, customerHistorySchema),
  customerDetails: (id: number) => apiRequest<{
    success: boolean;
    item: Record<string, any>;
    accountSummary: {
      opening_loyalty_points: number;
      current_loyalty_points: number;
      opening_credit_points: number;
      current_credit_points: number;
    };
    invoices: Array<Record<string, any>>;
    creditNotes: Array<Record<string, any>>;
    exchanges: Array<Record<string, any>>;
    loyaltyTransactions: Array<Record<string, any>>;
    creditsHistory: Array<Record<string, any>>;
    payments: Array<Record<string, any>>;
  }>(`/contacts/customers/${id}/details`),
  /** The customer whose mobile number is exactly `mobile`, or null. */
  findCustomerByMobile: async (mobile: string) => {
    const { items } = await http.get('/contacts/customers', listOf(customerSchema), { search: mobile });
    return items.find((c) => digits(c.mobile) === digits(mobile)) ?? null;
  },
  searchCustomers: async (search: string, limit = 10) => {
    const qs = new URLSearchParams({ search: search.trim(), limit: String(limit) });
    const res = await apiRequest<{ items?: any[] }>(`/contacts/customers?${qs.toString()}`);
    return Array.isArray(res?.items) ? res.items : [];
  },
  /** Exact lookup via canonical backend endpoint. Returns found/not-found; throws on network/server errors. */
  lookupCustomerByMobile: async (mobile: string): Promise<{ found: true; customer: any } | { found: false }> => {
    const clean = digits(mobile).slice(-10);
    try {
      const res = await apiRequest<{ item: any }>(`/contacts/customers/by-mobile/${encodeURIComponent(clean)}`);
      return res?.item ? { found: true, customer: res.item } : { found: false };
    } catch (err: any) {
      if (err?.status === 404) return { found: false };
      throw err;
    }
  },
  listCustomersPage: (params: { page?: number; limit?: number; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    return apiRequest<{
      items: Array<Record<string, any>>;
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/contacts/customers${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  getCustomer: (id: number) => apiRequest<{ item: Record<string, any> }>(`/contacts/customers/${id}`),
  createCustomer: (input: Record<string, any>) =>
    apiRequest<{ item: any }>('/contacts/customers', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateCustomer: (id: number, input: Record<string, any>) =>
    apiRequest<{ item: any }>(`/contacts/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  deleteCustomer: (id: number) => apiRequest<{ ok: boolean }>(`/contacts/customers/${id}`, { method: 'DELETE' }),
  listSuppliers: async () => (await http.get('/contacts/suppliers', listOf(supplierSchema))).items,
  listSuppliersPage: (params: { page?: number; limit?: number; search?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    return apiRequest<{
      items: Array<Record<string, any>>;
      total: number;
      page: number;
      limit: number;
      totalPages: number;
    }>(`/contacts/suppliers${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  getSupplier: (id: number) => apiRequest<{ item: Record<string, any> }>(`/contacts/suppliers/${id}`),
  deleteSupplier: (id: number) => apiRequest<{ ok: boolean }>(`/contacts/suppliers/${id}`, { method: 'DELETE' }),
  lookupGstin: (gstin: string) =>
    apiRequest<{
      success: boolean;
      data: {
        gstin: string;
        legalName: string;
        tradeName: string;
        businessType: string;
        registrationStatus: string;
        isActive: boolean;
        registrationDate: string;
        address: string;
        city: string;
        district: string;
        state: string;
        stateCode: string;
        pincode: string;
      };
      duplicateSupplier: { id: number; name: string; gstin: string } | null;
    }>('/suppliers/gst/lookup', { method: 'POST', body: JSON.stringify({ gstin }) }),
  createSupplier: (input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>('/contacts/suppliers', { method: 'POST', body: JSON.stringify(input) }),
  updateSupplier: (id: number, input: Record<string, any>) =>
    apiRequest<{ item: Record<string, any> }>(`/contacts/suppliers/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  supplierLedger: (id: number) => http.get(`/contacts/suppliers/${id}/ledger`, supplierLedgerSchema),
};
