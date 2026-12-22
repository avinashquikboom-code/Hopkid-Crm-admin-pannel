import React, { useEffect, useState } from 'react';
import { RiAddLine } from '@/shared/components/FaIcons';
import { formatCurrency } from '@/shared/lib/format';
import { useAuth } from '@/features/auth/AuthContext';
import { useToast } from '@/shared/context/ToastContext';
import { mastersApi } from '@/features/masters/api';
import { paymentsApi } from '@/features/payments/api';
import type { Expense, MasterRecord } from '@/schemas';

export const ExpensesPage: React.FC = () => {
  const { activeBranchId, financialYear } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<Expense[]>([]);
  const [types, setTypes] = useState<MasterRecord[]>([]);
  const [banks, setBanks] = useState<MasterRecord[]>([]);
  const [showCreate, setShowCreate] = useState(false);

  const [expenseTypeId, setExpenseTypeId] = useState(0);
  const [bankId, setBankId] = useState(0);
  const [amount, setAmount] = useState(0);
  const [vendorName, setVendorName] = useState('');
  const [notes, setNotes] = useState('');

  const load = async () => {
    setItems(await paymentsApi.listExpenses());
  };

  useEffect(() => {
    load().catch(() => {});
    Promise.all([mastersApi.list('expense-types'), mastersApi.list('banks')])
      .then(([expenseTypes, banks]) => {
        setTypes(expenseTypes);
        setBanks(banks);
        if (expenseTypes[0]) setExpenseTypeId(expenseTypes[0].id);
        if (banks[0]) setBankId(banks[0].id);
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseTypeId || amount <= 0) {
      showToast('Select expense type and valid amount', 'error');
      return;
    }
    try {
      await paymentsApi.createExpense({
        expense_type_id: expenseTypeId,
        bank_id: bankId || null,
        branch_id: activeBranchId || 1,
        financial_year: financialYear,
        amount,
        vendor_name: vendorName,
        notes,
      });
      showToast('Expense recorded');
      setShowCreate(false);
      setAmount(0);
      setVendorName('');
      setNotes('');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to record expense', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-[#242424]">Expenses</h1>
          <p className="text-xs font-semibold text-[#545454]">Track store rent, utilities, packaging, and operational costs</p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="flex items-center gap-1.5 rounded-xl bg-[#3BA38B] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#057A70]">
          <RiAddLine className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
            <tr>
              <th className="px-4 py-3 font-extrabold">Expense No</th>
              <th className="px-4 py-3 font-extrabold">Date</th>
              <th className="px-4 py-3 font-extrabold">Category</th>
              <th className="px-4 py-3 font-extrabold">Vendor</th>
              <th className="px-4 py-3 font-extrabold">Account</th>
              <th className="px-4 py-3 text-right font-extrabold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBEBEB]">
            {items.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-3 font-extrabold text-[#057A70]">{e.expense_no}</td>
                <td className="px-4 py-3">{e.expense_date}</td>
                <td className="px-4 py-3 font-bold">{e.expense_type_name}</td>
                <td className="px-4 py-3">{e.vendor_name || '—'}</td>
                <td className="px-4 py-3">{e.bank_name || e.payment_mode}</td>
                <td className="px-4 py-3 text-right font-extrabold text-[#DB1215]">{formatCurrency(e.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-md rounded-3xl border border-[#EBEBEB] bg-white p-6 space-y-3 shadow-2xl">
            <h2 className="text-lg font-extrabold">Record Expense</h2>
            <div>
              <label className="mb-1 block text-xs font-bold">Expense Type</label>
              <select value={expenseTypeId} onChange={(e) => setExpenseTypeId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Bank Account</label>
              <select value={bankId} onChange={(e) => setBankId(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold">
                {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Vendor Name</label>
              <input value={vendorName} onChange={(e) => setVendorName(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Amount (₹)</label>
              <input type="number" min={1} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">Notes</label>
              <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-xl border border-[#EBEBEB] bg-[#F8F8F8] px-3 py-2 text-xs font-semibold" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreate(false)} className="rounded-xl border border-[#EBEBEB] px-4 py-2 text-xs font-bold">Cancel</button>
              <button type="submit" className="rounded-xl bg-[#3BA38B] px-5 py-2 text-xs font-extrabold text-white">Save Expense</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
