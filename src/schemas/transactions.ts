import { z } from 'zod';
import { id, isoDate, num, text } from './base';

/** CrmInvoice */
export const invoiceSchema = z.looseObject({
  id,
  invoice_no: z.string(),
  invoice_date: text,
  customer_name: text,
  customer_mobile: text,
  salesman_name: text,
  branch_name: text,
  payment_mode: text,
  total_amount: num,
  paid_amount: num,
  due_amount: num,
  payment_status: text,
  status: text,
});
export type Invoice = z.infer<typeof invoiceSchema>;

/** Line stored in CrmInvoice.items. Older lines carry no net amount, so it is derived. */
export const invoiceLineSchema = z
  .looseObject({
    product_name: text,
    item_code: text,
    qty: num,
    mrp: num,
    unit_cost: num,
    discount_percent: num,
    additional_discount_percent: num,
    net_amount: z.number().nullish(),
  })
  .transform((l) => ({
    ...l,
    net_amount:
      l.net_amount ??
      l.qty * l.unit_cost * (1 - l.discount_percent / 100) * (1 - l.additional_discount_percent / 100),
  }));

export const invoiceDetailSchema = z.looseObject({
  invoice: invoiceSchema,
  items: z.array(invoiceLineSchema).nullish().transform((v) => v ?? []),
  branch: z.any(),
});
export type InvoiceDetail = z.infer<typeof invoiceDetailSchema>;

/** CrmPurchase */
export const purchaseSchema = z.looseObject({
  id,
  bill_no: z.string(),
  purchase_date: text,
  supplier_name: text,
  total_amount: num,
  paid_amount: num,
  due_amount: num,
  payment_status: text,
});
export type Purchase = z.infer<typeof purchaseSchema>;

export const purchaseDetailSchema = z
  .looseObject({ item: purchaseSchema, items: z.array(z.any()).nullish() })
  .transform((d) => ({ ...d, items: d.items ?? (Array.isArray(d.item.items) ? (d.item.items as any[]) : []) }));
export type PurchaseDetail = z.infer<typeof purchaseDetailSchema>;

/** Master record in the `purchase-returns` collection. */
export const purchaseReturnSchema = z
  .looseObject({ id, code: text, return_no: text, return_date: text, supplier_name: text, reason: text, total_amount: num })
  .transform((r) => ({ ...r, return_no: r.return_no ?? r.code ?? '' }));
export type PurchaseReturn = z.infer<typeof purchaseReturnSchema>;

/** CrmPayment */
export const paymentSchema = z
  .looseObject({
    id,
    payment_no: text,
    txn_no: text,
    payment_date: text,
    txn_date: text,
    party_name: text,
    account_name: text,
    payment_mode: text,
    reference_no: text,
    notes: text,
    amount: num,
  })
  .transform((p) => ({
    ...p,
    txn_no: p.txn_no ?? p.payment_no ?? '',
    txn_date: p.txn_date ?? p.payment_date ?? '',
  }));
export type Payment = z.infer<typeof paymentSchema>;

export const PAYMENT_TXN_TYPES = [
  'ADD_MONEY',
  'TAKE_MONEY_OUT',
  'ADVANCE_PAYMENT',
  'PAYMENT_RECEIVED',
  'OPENING_BALANCE',
] as const;
export type PaymentTxnType = (typeof PAYMENT_TXN_TYPES)[number];

/** CrmExpense */
export const expenseSchema = z
  .looseObject({
    id,
    expense_no: text,
    expense_date: text,
    expense_type: text,
    expense_type_name: text,
    vendor_name: text,
    bank_name: text,
    payment_mode: text,
    amount: num,
  })
  .transform((e) => ({ ...e, expense_type_name: e.expense_type_name ?? e.expense_type ?? '' }));
export type Expense = z.infer<typeof expenseSchema>;

/** CrmPosRegister */
export const registerSchema = z
  .looseObject({
    id,
    register_no: text,
    register_name: text,
    branch_id: z.number().nullish(),
    branch_name: text,
    opening_cash: num,
    cash_sales: num,
    upi_sales: num,
    card_sales: num,
    expected_cash: num,
    status: z.string(),
    createdAt: text,
  })
  .transform((r) => ({ ...r, register_no: r.register_no ?? r.register_name ?? `#${r.id}` }));
export type Register = z.infer<typeof registerSchema>;

/** Master record in the `exchanges` collection. */
export const exchangeSchema = z
  .looseObject({
    id,
    code: text,
    exchange_no: text,
    invoice_no: text,
    exchange_date: text,
    createdAt: text,
    customer_name: text,
    return_amount: num,
    new_amount: num,
    status: text,
  })
  .transform((e) => ({
    ...e,
    exchange_no: e.exchange_no ?? e.code ?? '',
    exchange_date: e.exchange_date ?? isoDate(e.createdAt),
  }));
export type Exchange = z.infer<typeof exchangeSchema>;
