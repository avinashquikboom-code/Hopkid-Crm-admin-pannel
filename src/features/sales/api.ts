import { invoiceDetailSchema, invoiceSchema, listOf } from '@/schemas';
import { http } from '@/shared/api/request';

export const salesApi = {
  listInvoices: async (query: { search?: string; branchId?: number | null }) =>
    (await http.get('/pos/invoices', listOf(invoiceSchema), { ...query, limit: 100 })).items,
  getInvoice: (id: number) => http.get(`/pos/invoices/${id}`, invoiceDetailSchema),
  receivePayment: (id: number, input: { amount: number; payment_mode: string }) =>
    http.post(`/pos/invoices/${id}/receive-payment`, input),
};
