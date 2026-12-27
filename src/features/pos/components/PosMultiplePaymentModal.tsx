import React, { useEffect, useState } from 'react';
import { RiAddLine, RiBankCardLine, RiDeleteBin6Line, RiInformationLine } from '@remixicon/react';
import { formatCurrency } from '@/shared/lib/format';
import { POSActionModal } from './POSActionModal';

export interface SplitPaymentRow {
  id: string;
  payment_mode: 'CASH' | 'UPI' | 'CARD' | 'BANK';
  amount: string;
}

interface PosMultiplePaymentModalProps {
  open: boolean;
  onClose: () => void;
  totalPayable: number;
  initialCash?: number;
  initialUpi?: number;
  initialCard?: number;
  onApply: (payments: Array<{ payment_mode: string; amount: number }>, totals: { cash: number; upi: number; card: number }) => void;
}

const makeRowId = () => `pay_${Math.random().toString(36).slice(2, 9)}`;

export const PosMultiplePaymentModal: React.FC<PosMultiplePaymentModalProps> = ({
  open,
  onClose,
  totalPayable,
  initialCash = 0,
  initialUpi = 0,
  initialCard = 0,
  onApply,
}) => {
  const [rows, setRows] = useState<SplitPaymentRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const seed: SplitPaymentRow[] = [];
    if (initialCash > 0) seed.push({ id: makeRowId(), payment_mode: 'CASH', amount: String(initialCash) });
    if (initialUpi > 0) seed.push({ id: makeRowId(), payment_mode: 'UPI', amount: String(initialUpi) });
    if (initialCard > 0) seed.push({ id: makeRowId(), payment_mode: 'CARD', amount: String(initialCard) });
    if (seed.length === 0) {
      seed.push({ id: makeRowId(), payment_mode: 'CASH', amount: totalPayable > 0 ? String(Number(totalPayable.toFixed(2))) : '' });
    }
    setRows(seed);
  }, [open, totalPayable, initialCash, initialUpi, initialCard]);

  const entered = rows.reduce((sum, r) => sum + (Math.max(0, Number(r.amount) || 0)), 0);
  const remaining = Number((totalPayable - entered).toFixed(2));
  const exceeds = entered - totalPayable > 0.01;

  const addRow = () => {
    const nextAmt = remaining > 0 ? String(remaining) : '';
    const usedModes = new Set(rows.map((r) => r.payment_mode));
    const nextMode: SplitPaymentRow['payment_mode'] = !usedModes.has('UPI')
      ? 'UPI'
      : !usedModes.has('CARD')
        ? 'CARD'
        : !usedModes.has('CASH')
          ? 'CASH'
          : 'BANK';
    setRows((prev) => [...prev, { id: makeRowId(), payment_mode: nextMode, amount: nextAmt }]);
  };

  const updateRow = (id: string, patch: Partial<SplitPaymentRow>) => {
    setError(null);
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    setError(null);
    setRows((prev) => (prev.length <= 1 ? prev : prev.filter((r) => r.id !== id)));
  };

  const handleApply = () => {
    if (exceeds) {
      setError(`Entered amount (${formatCurrency(entered)}) exceeds Total Payable (${formatCurrency(totalPayable)}).`);
      return;
    }
    const payments = rows
      .map((r) => ({ payment_mode: r.payment_mode, amount: Number((Number(r.amount) || 0).toFixed(2)) }))
      .filter((p) => p.amount > 0);
    if (payments.length === 0) {
      setError('Enter at least one payment amount greater than ₹0.');
      return;
    }
    const cash = payments.filter((p) => p.payment_mode === 'CASH').reduce((s, p) => s + p.amount, 0);
    const upi = payments.filter((p) => p.payment_mode === 'UPI').reduce((s, p) => s + p.amount, 0);
    const card = payments.filter((p) => p.payment_mode === 'CARD').reduce((s, p) => s + p.amount, 0);
    onApply(payments, { cash, upi, card });
  };

  return (
    <POSActionModal
      open={open}
      onClose={onClose}
      title="Multiple Payment"
      subtitle="Split bill across Cash, UPI, Card, or Bank modes"
      icon={RiBankCardLine}
      error={error}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl border border-[#E5E7EB] bg-white px-5 text-xs font-bold text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={exceeds || entered <= 0}
            onClick={handleApply}
            className="h-9 rounded-xl bg-[#3C9F89] px-6 text-xs font-extrabold text-white hover:bg-[#318572] disabled:opacity-50 cursor-pointer"
          >
            Apply
          </button>
        </div>
      }
    >
      <div className="space-y-5 p-4 sm:p-5 text-xs">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
            <p className="text-[10px] font-bold uppercase text-[#64748B]">Total Payable</p>
            <p className="mt-1 text-xl font-extrabold text-[#1F2937] tabular-nums">{formatCurrency(totalPayable)}</p>
          </div>
          <div className="rounded-xl border border-[#3C9F89]/30 bg-[#EAF6F2] p-3.5">
            <p className="text-[10px] font-bold uppercase text-[#057A70]">Entered</p>
            <p className="mt-1 text-xl font-extrabold text-[#057A70] tabular-nums">{formatCurrency(entered)}</p>
          </div>
          <div
            className={`rounded-xl border p-3.5 ${
              exceeds
                ? 'border-rose-200 bg-rose-50'
                : remaining > 0
                  ? 'border-amber-200 bg-amber-50'
                  : 'border-[#3C9F89]/30 bg-white'
            }`}
          >
            <p className="text-[10px] font-bold uppercase text-[#64748B]">Remaining</p>
            <p
              className={`mt-1 text-xl font-extrabold tabular-nums ${
                exceeds ? 'text-rose-700' : remaining > 0 ? 'text-amber-800' : 'text-[#3C9F89]'
              }`}
            >
              {formatCurrency(Math.max(0, remaining))}
            </p>
          </div>
        </div>

        {/* Payment Rows Header */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#1F2937]">Payment Split Rows</h3>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#3C9F89] bg-white px-3 text-xs font-bold text-[#3C9F89] hover:bg-[#EBF7F4] cursor-pointer"
          >
            <RiAddLine className="h-4 w-4" />
            Add Row
          </button>
        </div>

        {/* Payment Rows */}
        <div className="overflow-x-auto rounded-xl border border-[#E5E7EB]">
          <table className="w-full min-w-[420px] text-left">
            <thead className="bg-[#EAF6F2] text-[11px] font-bold uppercase text-[#057A70]">
              <tr>
                <th className="w-12 px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Payment Mode</th>
                <th className="px-3 py-2.5">Amount (₹)</th>
                <th className="w-16 px-3 py-2.5 text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] bg-white">
              {rows.map((row, idx) => (
                <tr key={row.id}>
                  <td className="px-3 py-2.5 font-bold text-[#64748B]">{idx + 1}</td>
                  <td className="px-3 py-2.5">
                    <select
                      value={row.payment_mode}
                      onChange={(e) => updateRow(row.id, { payment_mode: e.target.value as SplitPaymentRow['payment_mode'] })}
                      className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white px-2.5 font-bold text-[#1F2937] outline-none focus:border-[#3C9F89]"
                    >
                      <option value="CASH">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="CARD">Card</option>
                      <option value="BANK">Bank Transfer</option>
                    </select>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-bold text-[#64748B]">₹</span>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.amount}
                        onChange={(e) => updateRow(row.id, { amount: e.target.value })}
                        placeholder="0.00"
                        className="h-9 w-full rounded-lg border border-[#E5E7EB] bg-white pl-7 pr-3 font-extrabold text-[#1F2937] tabular-nums outline-none focus:border-[#3C9F89]"
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={rows.length <= 1}
                      onClick={() => removeRow(row.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                      title="Remove row"
                    >
                      <RiDeleteBin6Line className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pay Later Info Notice */}
        <div className="flex items-start gap-2 rounded-xl border border-[#3C9F89]/25 bg-[#F0F8F5] px-3.5 py-2.5 text-xs text-[#057A70]">
          <RiInformationLine className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            If the remaining amount is greater than <strong>₹0.00</strong>, it will be recorded as <strong>Pay Later (Due)</strong> against the customer account.
          </p>
        </div>
      </div>
    </POSActionModal>
  );
};
