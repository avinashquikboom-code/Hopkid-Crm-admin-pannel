import React, { useEffect, useState } from 'react';
import { formatCurrency } from '@/shared/lib/format';
import { useToast } from '@/shared/context/ToastContext';
import { posApi } from '@/features/pos/api';
import type { Register } from '@/schemas';

export const SalesRegisterPage: React.FC = () => {
  const { showToast } = useToast();
  const [registers, setRegisters] = useState<Register[]>([]);
  const [actualCash, setActualCash] = useState<Record<number, number>>({});

  const load = async () => {
    setRegisters(await posApi.listRegisters());
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const closeRegister = async (id: number) => {
    if (actualCash[id] === undefined) {
      showToast('Enter the counted cash before closing', 'error');
      return;
    }
    try {
      await posApi.closeRegister(id, actualCash[id]);
      showToast('Sales register closed');
      load();
    } catch (err: any) {
      showToast(err?.message || 'Failed to close register', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold text-[#242424]">Sales Register</h1>
        <p className="text-xs font-semibold text-[#545454]">Track cashier shifts, cash drawer balances, and tender totals</p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#EBEBEB] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8F8F8] border-b border-[#EBEBEB]">
              <tr>
                <th className="px-4 py-3 font-extrabold">Register No</th>
                <th className="px-4 py-3 font-extrabold">Branch</th>
                <th className="px-4 py-3 font-extrabold">Opening</th>
                <th className="px-4 py-3 font-extrabold">Cash Sales</th>
                <th className="px-4 py-3 font-extrabold">UPI Sales</th>
                <th className="px-4 py-3 font-extrabold">Card Sales</th>
                <th className="px-4 py-3 font-extrabold">Expected Cash</th>
                <th className="px-4 py-3 font-extrabold">Status</th>
                <th className="px-4 py-3 text-right font-extrabold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBEBEB]">
              {registers.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-extrabold text-[#057A70]">{r.register_no}</td>
                  <td className="px-4 py-3">{r.branch_name}</td>
                  <td className="px-4 py-3">{formatCurrency(r.opening_cash)}</td>
                  <td className="px-4 py-3">{formatCurrency(r.cash_sales)}</td>
                  <td className="px-4 py-3">{formatCurrency(r.upi_sales)}</td>
                  <td className="px-4 py-3">{formatCurrency(r.card_sales)}</td>
                  <td className="px-4 py-3 font-extrabold">{formatCurrency(r.expected_cash)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${r.status === 'OPEN' ? 'bg-[#EBF7F4] text-[#057A70]' : 'bg-[#F8F8F8] text-[#545454]'}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.status === 'OPEN' && (
                      <div className="flex items-center justify-end gap-1.5">
                        <input
                          type="number"
                          placeholder="Actual cash"
                          onChange={(e) => setActualCash((prev) => ({ ...prev, [r.id]: Number(e.target.value) }))}
                          className="w-24 rounded-lg border border-[#EBEBEB] px-2 py-1 text-xs"
                        />
                        <button type="button" onClick={() => closeRegister(r.id)} className="rounded-lg bg-[#A7144C] px-2.5 py-1 text-[11px] font-bold text-white">
                          Close
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

