import { customerHistorySchema, customerSchema, listOf, supplierLedgerSchema, supplierSchema } from '@/schemas';
import { http } from '@/shared/api/request';

const digits = (value: string) => value.replace(/\D/g, '');

export const contactsApi = {
  customerHistory: (id: number) => http.get(`/contacts/customers/${id}/history`, customerHistorySchema),
  /** The customer whose mobile number is exactly `mobile`, or null. */
  findCustomerByMobile: async (mobile: string) => {
    const { items } = await http.get('/contacts/customers', listOf(customerSchema), { search: mobile });
    return items.find((c) => digits(c.mobile) === digits(mobile)) ?? null;
  },
  listSuppliers: async () => (await http.get('/contacts/suppliers', listOf(supplierSchema))).items,
  supplierLedger: (id: number) => http.get(`/contacts/suppliers/${id}/ledger`, supplierLedgerSchema),
};
