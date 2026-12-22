import { z } from 'zod';
import { flag, id, num, text } from './base';
import { invoiceSchema, purchaseSchema } from './transactions';

/** CrmCustomer */
export const customerSchema = z.looseObject({
  id,
  name: z.string(),
  mobile: z.string(),
  email: text,
  city: text,
  membership_tier: text,
  loyalty_points: num,
  credit_balance: num,
  due_payment: num,
  total_purchase: num,
  last_visited: text,
  active: flag,
});
export type Customer = z.infer<typeof customerSchema>;

/** CrmSupplier */
export const supplierSchema = z.looseObject({
  id,
  name: z.string(),
  company_name: text,
  phone: text,
  email: text,
  gstin: text,
  city: text,
  payable_balance: num,
  total_purchased: num,
  active: flag,
});
export type Supplier = z.infer<typeof supplierSchema>;

export const customerHistorySchema = z.looseObject({
  item: customerSchema,
  invoices: z.array(invoiceSchema).nullish().transform((v) => v ?? []),
});
export type CustomerHistory = z.infer<typeof customerHistorySchema>;

export const supplierLedgerSchema = z.looseObject({
  item: supplierSchema,
  purchases: z.array(purchaseSchema).nullish().transform((v) => v ?? []),
});
export type SupplierLedger = z.infer<typeof supplierLedgerSchema>;
