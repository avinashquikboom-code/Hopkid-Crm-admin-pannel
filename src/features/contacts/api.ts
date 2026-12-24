import { customerHistorySchema, customerSchema, listOf, supplierLedgerSchema, supplierSchema } from '@/schemas';
import { apiRequest } from '@/shared/api/client';
import { http } from '@/shared/api/request';

const digits = (value: string) => value.replace(/\D/g, '');

export const contactsApi = {
  customerHistory: (id: number) => http.get(`/contacts/customers/${id}/history`, customerHistorySchema),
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
  createCustomer: (input: { name: string; mobile: string; gstin?: string | null; dob?: string | null }) =>
    apiRequest<{ item: any }>('/contacts/customers', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  listSuppliers: async () => (await http.get('/contacts/suppliers', listOf(supplierSchema))).items,
  getSupplier: (id: number) => apiRequest<{ item: Record<string, any> }>(`/contacts/suppliers/${id}`),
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
