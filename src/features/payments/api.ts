import { expenseSchema, listOf, paymentSchema, type PaymentTxnType } from '@/schemas';
import { http } from '@/shared/api/request';

export interface PaymentInput {
  txn_type: PaymentTxnType;
  account_id: number | null;
  party_name: string;
  payment_mode: string;
  amount: number;
  reference_no: string;
  branch_id: number;
  financial_year: string;
  notes: string;
}

export interface ExpenseInput {
  expense_type_id: number;
  bank_id: number | null;
  branch_id: number;
  financial_year: string;
  amount: number;
  vendor_name: string;
  notes: string;
}

export const paymentsApi = {
  list: async (txnType: PaymentTxnType) => (await http.get('/payments', listOf(paymentSchema), { txnType })).items,
  create: (input: PaymentInput) => http.post('/payments', input),
  listExpenses: async () => (await http.get('/expenses', listOf(expenseSchema))).items,
  createExpense: (input: ExpenseInput) => http.post('/expenses', input),
};
