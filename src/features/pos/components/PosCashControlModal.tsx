import React, { useCallback, useEffect, useState } from 'react';
import {
  RiCloseLine,
  RiRefreshLine,
  RiSaveLine,
  RiWallet3Line,
} from '@remixicon/react';
import { apiRequest } from '@/shared/api/client';
import { formatCurrency } from '@/shared/lib/format';
import { posApi } from '../api';

type CashTab = 'LIST' | 'OPENING' | 'CASH_IN' | 'CASH_OUT' | 'EXPENSES';

interface PosCashControlModalProps {
  open: boolean;
  onClose: () => void;
  activeRegister: any | null;
  branchId: number | null;
  onToast: (msg: string, type?: 'success' | 'error') => void;
}

const today = () => new Date().toISOString().slice(0, 10);

export const PosCashControlModal: React.FC<PosCashControlModalProps> = ({
  open,
  onClose,
  activeRegister,
  branchId,
  onToast,
}) => {
  const [tab, setTab] = useState<CashTab>('LIST');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterDate, setFilterDate] = useState(today());

  const [movements, setMovements] = useState<any[]>([]);
  const [expenseTypes, setExpenseTypes] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});

  // Forms
  const [openingCash, setOpeningCash] = useState('');
  const [amount, setAmount] = useState('');
  const [personName, setPersonName] = useState('');
  const [remarks, setRemarks] = useState('');
  const [expDate, setExpDate] = useState(today());
  const [expAmount, setExpAmount] = useState('');
  const [expType, setExpType] = useState('');
  const [expPaymentMode, setExpPaymentMode] = useState('CASH');
  const [expRemarks, setExpRemarks] = useState('');

  const loadData = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError(null);
    try {
      const [payRes, expRes, typeRes, regRes] = await Promise.allSettled([
        apiRequest<{ items?: any[]; data?: any[] }>(`/payments?limit=100${filterDate ? `&date=${filterDate}` : ''}`),
        apiRequest<{ items?: any[]; data?: any[] }>(`/expenses?limit=100`),
        apiRequest<{ items?: any[]; data?: any[] }>(`/masters/expense-types?limit=100`),
        activeRegister?.id ? posApi.registerSummary(activeRegister.id) : Promise.resolve(null),
      ]);
      if (payRes.status === 'fulfilled') {
        setMovements(payRes.value?.items || payRes.value?.data || []);
      }
      if (expRes.status === 'fulfilled') {
        setExpenses(expRes.value?.items || expRes.value?.data || []);
      }
      if (typeRes.status === 'fulfilled') {
        const list = typeRes.value?.items || typeRes.value?.data || [];
        setExpenseTypes(list);
        if (!expType && list.length > 0) setExpType(String(list[0].name || list[0].id));
      }
      if (regRes.status === 'fulfilled' && regRes.value) {
        setSummary(regRes.value.paymentSummary || {});
        if (regRes.value.register?.opening_cash !== undefined) {
          setOpeningCash(String(regRes.value.register.opening_cash));
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load cash control data.');
    } finally {
      setLoading(false);
    }
  }, [open, filterDate, activeRegister?.id]);

  useEffect(() => {
    if (open) void loadData();
  }, [open, loadData]);

  if (!open) return null;

  const handleCashMovement = async (type: 'CASH_IN' | 'CASH_OUT') => {
    const amt = Number(amount);
    if (!activeRegister?.id) {
      onToast('Open a register session first to record cash movements.', 'error');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Enter a valid amount greater than 0.', 'error');
      return;
    }
    setSaving(true);
    try {
      await posApi.cashControl(activeRegister.id, {
        type,
        amount: amt,
        notes: remarks.trim() || (type === 'CASH_IN' ? 'Add Money In' : 'Take Money Out'),
      });
      await apiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          type: type === 'CASH_IN' ? 'ADD_MONEY' : 'TAKE_MONEY_OUT',
          date: today(),
          amount: amt,
          person_name: type === 'CASH_OUT' ? personName.trim() || undefined : undefined,
          remarks: remarks.trim(),
          branch_id: branchId || undefined,
          register_session_id: activeRegister.id,
        }),
      }).catch(() => undefined);
      onToast(`${type === 'CASH_IN' ? 'Money added' : 'Cash withdrawn'} successfully.`);
      setAmount('');
      setPersonName('');
      setRemarks('');
      setTab('LIST');
      await loadData();
    } catch (err: any) {
      onToast(err?.message || 'Failed to save cash movement.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(openingCash);
    if (!Number.isFinite(amt) || amt < 0) {
      onToast('Enter a valid opening balance.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          type: 'OPENING_BALANCE',
          date: today(),
          amount: amt,
          remarks: remarks.trim() || 'Opening balance update',
          branch_id: branchId || undefined,
          register_session_id: activeRegister?.id || undefined,
        }),
      });
      onToast('Opening balance updated.');
      setRemarks('');
      setTab('LIST');
      await loadData();
    } catch (err: any) {
      onToast(err?.message || 'Failed to update opening balance.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      onToast('Enter a valid expense amount.', 'error');
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          expense_date: expDate,
          amount: amt,
          expense_type: expType || 'General',
          payment_mode: expPaymentMode,
          remarks: expRemarks.trim(),
          branch_id: branchId || undefined,
          register_session_id: activeRegister?.id || undefined,
        }),
      });
      onToast('Expense recorded.');
      setExpAmount('');
      setExpRemarks('');
      await loadData();
    } catch (err: any) {
      onToast(err?.message || 'Failed to save expense.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const tabs: { key: CashTab; label: string }[] = [
    { key: 'LIST', label: 'Cash List' },
    { key: 'OPENING', label: 'Edit Opening Balance' },
    { key: 'CASH_IN', label: 'Add Money In' },
    { key: 'CASH_OUT', label: 'Take Money Out' },
    { key: 'EXPENSES', label: 'Expenses' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-[88dvh] sm:max-w-5xl sm:rounded-2xl sm:border sm:border-[#E5E7EB]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3C9F89] text-white">
              <RiWallet3Line className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#242424]">Cash Control</h2>
              <p className="text-[11px] font-semibold text-[#64748B]">
                {activeRegister?.id ? `Active Register Session #${activeRegister.id}` : 'No active register session'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5E7EB] px-2.5 text-xs font-bold text-[#374151] hover:border-[#3C9F89] cursor-pointer"
            >
              <RiRefreshLine className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] cursor-pointer"
            >
              <RiCloseLine className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                tab === t.key
                  ? 'bg-[#3C9F89] text-white shadow-xs'
                  : 'text-[#545454] hover:bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 text-xs space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {error}
            </div>
          )}

          {tab === 'LIST' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#64748B]">Opening Cash</p>
                  <p className="mt-1 text-base font-extrabold text-[#242424] tabular-nums">
                    {formatCurrency(Number(activeRegister?.opening_cash || summary.openingCash || 0))}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] bg-[#EAF6F2] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#057A70]">Cash Sales</p>
                  <p className="mt-1 text-base font-extrabold text-[#057A70] tabular-nums">
                    {formatCurrency(Number(summary.cashSales || summary.cash || 0))}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3">
                  <p className="text-[10px] font-bold uppercase text-[#64748B]">Cash Refunds</p>
                  <p className="mt-1 text-base font-extrabold text-[#242424] tabular-nums">
                    {formatCurrency(Number(summary.cashRefunds || summary.salesReturnCash || 0))}
                  </p>
                </div>
                <div className="rounded-xl border border-[#3C9F89]/30 bg-white p-3">
                  <p className="text-[10px] font-bold uppercase text-[#3C9F89]">Expected Drawer</p>
                  <p className="mt-1 text-base font-extrabold text-[#3C9F89] tabular-nums">
                    {formatCurrency(Number(summary.expectedCash || summary.expectedDrawerCash || 0))}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#242424]">Cash Ledger Movements</span>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="rounded-lg border border-[#E5E7EB] px-2.5 py-1 text-xs font-semibold"
                />
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[560px] text-left">
                  <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                    <tr>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Remarks</th>
                      <th className="px-3 py-2.5">Person Name</th>
                      <th className="px-3 py-2.5">Expense Type</th>
                      <th className="px-3 py-2.5">Created By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] bg-white">
                    {loading ? (
                      <tr><td colSpan={7} className="px-3 py-6 text-center text-[#64748B]">Loading...</td></tr>
                    ) : movements.length === 0 ? (
                      <tr><td colSpan={7} className="px-3 py-6 text-center text-[#64748B]">No cash movements found.</td></tr>
                    ) : (
                      movements.map((m, idx) => (
                        <tr key={m.id ?? idx} className="hover:bg-[#F0F8F5]">
                          <td className="px-3 py-2 font-bold text-[#242424]">{m.type || m.payment_type || 'CASH'}</td>
                          <td className="px-3 py-2 whitespace-nowrap">{String(m.date || m.createdAt || '').slice(0, 10)}</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(m.amount || 0))}</td>
                          <td className="px-3 py-2 text-[#64748B]">{m.remarks || m.notes || '—'}</td>
                          <td className="px-3 py-2">{m.person_name || m.party_name || '—'}</td>
                          <td className="px-3 py-2">{m.expense_type || '—'}</td>
                          <td className="px-3 py-2">{m.created_by_name || m.created_by || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'OPENING' && (
            <form onSubmit={handleSaveOpening} className="max-w-md space-y-3">
              <div>
                <label className="mb-1 block font-bold">Opening Balance Amount (₹) *</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  required
                  value={openingCash}
                  onChange={(e) => setOpeningCash(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-bold tabular-nums outline-none focus:border-[#3C9F89]"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold">Remarks</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded-xl border border-[#E5E7EB] p-3 outline-none focus:border-[#3C9F89]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-60"
                >
                  <RiSaveLine className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Opening Balance'}
                </button>
              </div>
            </form>
          )}

          {(tab === 'CASH_IN' || tab === 'CASH_OUT') && (
            <div className="max-w-md space-y-3">
              <div>
                <label className="mb-1 block font-bold">
                  {tab === 'CASH_IN' ? 'Add Money In Amount (₹) *' : 'Take Money Out Amount (₹) *'}
                </label>
                <input
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 font-bold tabular-nums outline-none focus:border-[#3C9F89]"
                />
              </div>
              {tab === 'CASH_OUT' && (
                <div>
                  <label className="mb-1 block font-bold">Person Name</label>
                  <input
                    type="text"
                    value={personName}
                    onChange={(e) => setPersonName(e.target.value)}
                    placeholder="Receiver / person name..."
                    className="h-10 w-full rounded-xl border border-[#E5E7EB] px-3 outline-none focus:border-[#3C9F89]"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block font-bold">Remarks</label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Reason / notes..."
                  className="w-full rounded-xl border border-[#E5E7EB] p-3 outline-none focus:border-[#3C9F89]"
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleCashMovement(tab)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-60"
              >
                <RiSaveLine className="h-4 w-4" />
                {saving ? 'Saving...' : tab === 'CASH_IN' ? 'Save Money In' : 'Save Money Out'}
              </button>
            </div>
          )}

          {tab === 'EXPENSES' && (
            <div className="space-y-4">
              <form onSubmit={handleSaveExpense} className="grid grid-cols-1 gap-3 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-bold">Date *</label>
                  <input
                    type="date"
                    required
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Amount (₹) *</label>
                  <input
                    type="number"
                    min={0.01}
                    step="0.01"
                    required
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 tabular-nums"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold">Expense Type *</label>
                  <select
                    value={expType}
                    onChange={(e) => setExpType(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5"
                  >
                    {expenseTypes.length === 0 && <option value="General">General</option>}
                    {expenseTypes.map((et: any) => (
                      <option key={et.id} value={et.name || et.id}>{et.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Payment Mode</label>
                  <select
                    value={expPaymentMode}
                    onChange={(e) => setExpPaymentMode(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5"
                  >
                    <option value="CASH">Cash (Deducts Drawer)</option>
                    <option value="UPI">UPI (Non-Cash)</option>
                    <option value="BANK">Bank Transfer (Non-Cash)</option>
                    <option value="CARD">Card (Non-Cash)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-bold">Remarks</label>
                  <input
                    type="text"
                    value={expRemarks}
                    onChange={(e) => setExpRemarks(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5"
                  />
                </div>
                <div className="sm:col-span-4 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => { setExpAmount(''); setExpRemarks(''); }}
                    className="h-9 rounded-lg border border-[#E5E7EB] bg-white px-4 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="h-9 rounded-lg bg-[#3C9F89] px-5 font-extrabold text-white cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>

              <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
                <table className="w-full min-w-[520px] text-left">
                  <thead className="bg-[#EAF6F2] text-[#057A70] uppercase text-[11px] font-bold">
                    <tr>
                      <th className="px-3 py-2.5">Date</th>
                      <th className="px-3 py-2.5">Type</th>
                      <th className="px-3 py-2.5 text-right">Amount</th>
                      <th className="px-3 py-2.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] bg-white">
                    {expenses.length === 0 ? (
                      <tr><td colSpan={4} className="px-3 py-6 text-center text-[#64748B]">No expenses recorded.</td></tr>
                    ) : (
                      expenses.map((ex: any, i: number) => (
                        <tr key={ex.id ?? i} className="hover:bg-[#F0F8F5]">
                          <td className="px-3 py-2">{String(ex.expense_date || ex.date || ex.createdAt || '').slice(0, 10)}</td>
                          <td className="px-3 py-2 font-bold">{ex.expense_type || ex.category || 'General'}</td>
                          <td className="px-3 py-2 text-right font-bold tabular-nums">{formatCurrency(Number(ex.amount || 0))}</td>
                          <td className="px-3 py-2 text-[#64748B]">{ex.remarks || ex.description || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
